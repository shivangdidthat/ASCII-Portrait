#!/usr/bin/env node
/**
 * Living ASCII Portrait — Image to Portrait Data Converter
 * Author: Shivang Chaubey (https://github.com/shivangdidthat)
 * Usage: node tools/convert_image.js <input-image-path> [output-js-path]
 * Example: node tools/convert_image.js ~/Downloads/my_portrait.jpg
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const inputPath = process.argv[2];
const outputPath = process.argv[3] || path.join(__dirname, '..', 'portrait-data.js');

if (!inputPath) {
  console.log('Living ASCII Portrait - Image Converter');
  console.log('Usage: node tools/convert_image.js <path-to-image> [output-portrait-data.js]');
  process.exit(1);
}

if (!fs.existsSync(inputPath)) {
  console.error(`Error: File not found: ${inputPath}`);
  process.exit(1);
}

const resolvedInput = path.resolve(inputPath);
console.log(`Processing: ${resolvedInput}`);

// ASCII parameters matching Living ASCII Portrait
const COLS = 220;
const ROWS = 92;
const SRC_W = 1024;
const SRC_H = 576;
const CW = SRC_W / COLS;
const CH = SRC_H / ROWS;
const RAMP = " .,:;-~=+*!?#%@08&$";
const RAMP_LEN = RAMP.length;

// Region IDs matching wallpaper.js
const R_HAIR = 1;
const R_FACE = 2;
const R_EYE_L = 3;
const R_EYE_R = 4;
const R_BINDI = 5;
const R_HAND = 6;
const R_BODY = 7;

// Temporary BMP file using macOS built-in `sips`
const tmpBmp = path.join('/tmp', `ascii_convert_${Date.now()}.bmp`);

try {
  // Convert input image to BMP format using sips
  execSync(`sips -s format bmp "${resolvedInput}" --out "${tmpBmp}"`, { stdio: 'pipe' });

  const buf = fs.readFileSync(tmpBmp);
  if (buf.toString('ascii', 0, 2) !== 'BM') {
    throw new Error('BMP conversion failed: invalid magic header');
  }

  const pixelOffset = buf.readUInt32LE(10);
  const imgW = buf.readInt32LE(18);
  const rawH = buf.readInt32LE(22);
  const bpp = buf.readUInt16LE(28);
  const imgH = Math.abs(rawH);
  const isTopDown = rawH < 0;
  const rowStride = Math.floor((bpp * imgW + 31) / 32) * 4;
  const bytesPerPixel = Math.floor(bpp / 8);

  console.log(`Image decoded: ${imgW}x${imgH}, ${bpp}-bit`);

  function getPixelLuminance(x, y) {
    const cx = Math.max(0, Math.min(imgW - 1, Math.floor(x)));
    const cy = Math.max(0, Math.min(imgH - 1, Math.floor(y)));
    const rowStart = pixelOffset + (isTopDown ? cy : (imgH - 1 - cy)) * rowStride;
    const px = rowStart + cx * bytesPerPixel;
    const b = buf[px];
    const g = buf[px + 1];
    const r = buf[px + 2];
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  // Calculate aspect-ratio framing: scale to fit within 1024x576 or fill centered
  const scale = Math.min(SRC_W / imgW, SRC_H / imgH);
  const targetW = imgW * scale;
  const targetH = imgH * scale;
  const offsetX = (SRC_W - targetW) / 2;
  const offsetY = (SRC_H - targetH) / 2;

  // First pass: sample luminance grid & detect content bounding box
  const lumGrid = new Float32Array(COLS * ROWS);
  let minCol = COLS, maxCol = 0;
  let minRow = ROWS, maxRow = 0;
  let totalLum = 0;
  let weightedX = 0;
  let weightedY = 0;

  for (let r = 0; r < ROWS; r++) {
    const cy = (r + 0.5) * CH;
    for (let c = 0; c < COLS; c++) {
      const cx = (c + 0.5) * CW;

      // Map canvas (cx, cy) back to image coordinate (ix, iy)
      const ix = (cx - offsetX) / scale;
      const iy = (cy - offsetY) / scale;

      let lum = 0;
      if (ix >= 0 && ix < imgW && iy >= 0 && iy < imgH) {
        // Multi-sample 3x3 for anti-aliased smoothness
        let sum = 0;
        const subStepX = (CW / scale) / 3;
        const subStepY = (CH / scale) / 3;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            sum += getPixelLuminance(ix + dx * subStepX, iy + dy * subStepY);
          }
        }
        lum = sum / 9.0;
      }

      lumGrid[r * COLS + c] = lum;

      if (lum > 14) {
        if (c < minCol) minCol = c;
        if (c > maxCol) maxCol = c;
        if (r < minRow) minRow = r;
        if (r > maxRow) maxRow = r;

        // Weight towards upper half for face center estimation
        const weight = lum * (r < ROWS * 0.65 ? 1.5 : 0.5);
        totalLum += weight;
        weightedX += cx * weight;
        weightedY += cy * weight;
      }
    }
  }

  // Estimate face center (normalized 0..1)
  const faceCx = totalLum > 0 ? (weightedX / totalLum) / SRC_W : 0.5;
  const faceCy = totalLum > 0 ? (weightedY / totalLum) / SRC_H : 0.38;
  const contentLeft = Math.max(0, minCol * CW - 10);
  const contentRight = Math.min(SRC_W, (maxCol + 1) * CW + 10);

  console.log(`Content span: x: ${Math.round(contentLeft)}..${Math.round(contentRight)}, Face center: [${faceCx.toFixed(3)}, ${faceCy.toFixed(3)}]`);

  const cells = [];
  const facePixelX = faceCx * SRC_W;
  const facePixelY = faceCy * SRC_H;
  const faceRx = 110;
  const faceRy = 140;

  for (let r = 0; r < ROWS; r++) {
    const cy = (r + 0.5) * CH;
    for (let c = 0; c < COLS; c++) {
      const cx = (c + 0.5) * CW;
      const rawL = lumGrid[r * COLS + c];

      if (rawL < 12.0) continue; // Skip dark background

      // Region assignment based on portrait anatomy
      const dxFace = (cx - facePixelX) / faceRx;
      const dyFace = (cy - facePixelY) / faceRy;
      const faceDistSq = dxFace * dxFace + dyFace * dyFace;

      let region = R_FACE;
      let hw = 0.0;
      let hs = 0;
      let hz = 0;
      let isEdge = 0;

      if (faceDistSq <= 1.0) {
        region = R_FACE;
      } else if (cy > facePixelY + faceRy * 0.9) {
        region = R_BODY;
      } else {
        region = R_HAIR;
        // Hair physics: weight grows with distance from face center
        const distFace = Math.hypot(cx - facePixelX, cy - facePixelY);
        hw = Math.min(1.0, Math.max(0.12, (distFace - 70) / 180));
        hs = Math.abs(Math.floor((cx - 200) / 30)) % 16;
        hz = cx < facePixelX ? 1 : 2;

        // Check if edge
        const leftL = c > 0 ? lumGrid[r * COLS + (c - 1)] : 0;
        const rightL = c < COLS - 1 ? lumGrid[r * COLS + (c + 1)] : 0;
        if (leftL < 8 || rightL < 8) isEdge = 1;
      }

      // Density index in ASCII ramp
      const v = Math.min(255, Math.max(0, (rawL - 6.0) * 1.32));
      const charIdx = Math.min(RAMP_LEN - 1, Math.max(1, Math.floor((v / 255.0) ** 0.88 * (RAMP_LEN - 1))));
      const lum = Math.min(255, Math.max(50, Math.round(50 + v * 0.82)));

      cells.push([
        c,
        r,
        charIdx,
        lum,
        region,
        Math.round(hw * 100),
        hs,
        hz,
        isEdge,
        0
      ]);
    }
  }

  console.log(`Generated ${cells.length} living ASCII cells.`);

  const portraitData = {
    cols: COLS,
    rows: ROWS,
    srcW: SRC_W,
    srcH: SRC_H,
    ramp: RAMP,
    faceCenter: [Number(faceCx.toFixed(4)), Number(faceCy.toFixed(4))],
    contentBounds: [Math.round(contentLeft), Math.round(contentRight)],
    eyes: {
      left: { cx: Number((faceCx - 0.045).toFixed(4)), cy: Number((faceCy - 0.02).toFixed(4)), rx: 0.028, ry: 0.022 },
      right: { cx: Number((faceCx + 0.045).toFixed(4)), cy: Number((faceCy - 0.02).toFixed(4)), rx: 0.028, ry: 0.022 }
    },
    cells: cells
  };

  const outputContent = `// Auto-generated Living ASCII Portrait Data\n// Generated: ${new Date().toISOString()}\nwindow.PORTRAIT_DATA = ${JSON.stringify(portraitData)};\n`;

  fs.writeFileSync(outputPath, outputContent, 'utf8');
  console.log(`Successfully saved to: ${outputPath}`);

} finally {
  if (fs.existsSync(tmpBmp)) {
    try { fs.unlinkSync(tmpBmp); } catch (_) { }
  }
}
