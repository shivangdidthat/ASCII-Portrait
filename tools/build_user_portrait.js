/**
 * Living ASCII Portrait — High-Fidelity Portrait Data Generator
 * Author: Shivang Chaubey (https://github.com/shivangdidthat)
 * Preserves exact facial proportions, shading, and features using box-averaging + Gaussian smoothing.
 */

const fs = require('fs');
const path = require('path');

const bmpPath = path.join(__dirname, '..', 'uploaded_portrait.bmp');
const outPath = path.join(__dirname, '..', 'portrait-data.js');

const buf = fs.readFileSync(bmpPath);
const pixelOffset = buf.readUInt32LE(10);
const imgW = buf.readInt32LE(18);
const rawH = buf.readInt32LE(22);
const bpp = buf.readUInt16LE(28);
const imgH = Math.abs(rawH);
const isTopDown = rawH < 0;
const rowStride = Math.floor((bpp * imgW + 31) / 32) * 4;
const bytesPerPixel = Math.floor(bpp / 8);

// Precompute grayscale luminance buffer
const grayRaw = new Float32Array(imgW * imgH);
for (let y = 0; y < imgH; y++) {
  const rowStart = pixelOffset + (isTopDown ? y : (imgH - 1 - y)) * rowStride;
  for (let x = 0; x < imgW; x++) {
    const px = rowStart + x * bytesPerPixel;
    const b = buf[px];
    const g = buf[px + 1];
    const r = buf[px + 2];
    grayRaw[y * imgW + x] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
}

// Separable 5-tap Gaussian blur (radius ~ 1.6) to eliminate aliasing while preserving fine detail
const graySmooth = new Float32Array(imgW * imgH);
const tempBlur = new Float32Array(imgW * imgH);
const k = [0.06136, 0.24477, 0.38774, 0.24477, 0.06136];

for (let y = 0; y < imgH; y++) {
  const rowOff = y * imgW;
  for (let x = 0; x < imgW; x++) {
    let s = 0;
    for (let d = -2; d <= 2; d++) {
      const xx = Math.max(0, Math.min(imgW - 1, x + d));
      s += grayRaw[rowOff + xx] * k[d + 2];
    }
    tempBlur[rowOff + x] = s;
  }
}
for (let y = 0; y < imgH; y++) {
  for (let x = 0; x < imgW; x++) {
    let s = 0;
    for (let d = -2; d <= 2; d++) {
      const yy = Math.max(0, Math.min(imgH - 1, y + d));
      s += tempBlur[yy * imgW + x] * k[d + 2];
    }
    graySmooth[y * imgW + x] = s;
  }
}

// ASCII grid matching wallpaper.js
const COLS = 220;
const ROWS = 92;
const SRC_W = 1024;
const SRC_H = 576;
const CW = SRC_W / COLS;
const CH = SRC_H / ROWS;

const RAMP = " .,:;-~=+*!?#%@08&$";
const RAMP_LEN = RAMP.length;

// Region IDs
const R_HAIR  = 1;
const R_FACE  = 2;
const R_EYE_L = 3;
const R_EYE_R = 4;
const R_HAND  = 6;
const R_BODY  = 7;

// 1024x575 fits 1:1 into 1024x576
const scale = 1.0;
const offsetX = 0;

// Exact facial landmarks in 1024x575 coordinates
const EYE_L_IMG = { cx: 505.0, cy: 148.0, rx: 48.0, ry: 22.0, tilt: 0.22 };
const EYE_R_IMG = { cx: 695.0, cy: 222.0, rx: 46.0, ry: 22.0, tilt: 0.22 };
const FACE_IMG  = { cx: 565.0, cy: 245.0, rx: 225.0, ry: 240.0, tilt: 0.22 };

function eyeLocalCoords(ix, iy, eye) {
  const dx = ix - eye.cx;
  const dy = iy - eye.cy;
  const ct = Math.cos(eye.tilt), st = Math.sin(eye.tilt);
  const rx_p = dx * ct + dy * st;
  const ry_p = -dx * st + dy * ct;
  const u = rx_p / eye.rx;
  const v = ry_p / eye.ry;
  if (Math.abs(u) >= 1.0) return null;
  const max_v = Math.pow(1.0 - u * u, 0.70);
  if (Math.abs(v) <= max_v) {
    return { u, v: v / (max_v + 1e-6) };
  }
  return null;
}

// Smooth feathered mask to remove the top-left room/wall/door (x < 320, y < 410) while keeping hair, hand, and daisy top
function subjectMask(ix, iy) {
  // Top-left background wall & dark door: fades out smoothly near hair & hand
  if (ix < 340 && iy < 445) {
    // Boundary slopes from x=350 at y=0 down to x=240 at y=260 (hair edge), then to x=150 at y=445 (hand/shoulder)
    const hairEdgeX = iy < 260
      ? 355 - (iy / 260) * 115
      : 240 - ((iy - 260) / 185) * 165;
    if (ix < hairEdgeX) {
      const dist = hairEdgeX - ix;
      return Math.max(0.0, 1.0 - dist / 45.0);
    }
  }
  return 1.0;
}

// Box-sample luminance over cell area
function sampleCell(c, r) {
  const ix0 = Math.max(0, Math.floor(c * CW));
  const ix1 = Math.min(imgW - 1, Math.ceil((c + 1) * CW));
  const iy0 = Math.max(0, Math.floor(r * CH));
  const iy1 = Math.min(imgH - 1, Math.ceil((r + 1) * CH));

  if (ix1 <= ix0 || iy1 <= iy0) return null;

  let sumRaw = 0, sumSm = 0, count = 0;
  const vals = [];
  for (let y = iy0; y <= iy1; y++) {
    const rowOff = y * imgW;
    for (let x = ix0; x <= ix1; x++) {
      const vr = grayRaw[rowOff + x];
      const vs = graySmooth[rowOff + x];
      sumRaw += vr;
      sumSm += vs;
      vals.push(vr);
      count++;
    }
  }
  vals.sort((a, b) => a - b);
  const p85 = vals[Math.min(vals.length - 1, Math.floor(vals.length * 0.85))];
  return 0.45 * (sumSm / count) + 0.40 * (sumRaw / count) + 0.15 * p85;
}

const eyesNorm = {
  left: {
    cx: Number((EYE_L_IMG.cx / SRC_W).toFixed(4)),
    cy: Number((EYE_L_IMG.cy / SRC_H).toFixed(4)),
    rx: Number((EYE_L_IMG.rx / SRC_W).toFixed(4)),
    ry: Number((EYE_L_IMG.ry / SRC_H).toFixed(4))
  },
  right: {
    cx: Number((EYE_R_IMG.cx / SRC_W).toFixed(4)),
    cy: Number((EYE_R_IMG.cy / SRC_H).toFixed(4)),
    rx: Number((EYE_R_IMG.rx / SRC_W).toFixed(4)),
    ry: Number((EYE_R_IMG.ry / SRC_H).toFixed(4))
  }
};

const faceCenterNorm = [
  Number((FACE_IMG.cx / SRC_W).toFixed(4)),
  Number((FACE_IMG.cy / SRC_H).toFixed(4))
];

const cells = [];

for (let r = 0; r < ROWS; r++) {
  const cy = (r + 0.5) * CH;
  const iy = cy;

  for (let c = 0; c < COLS; c++) {
    const cx = (c + 0.5) * CW;
    const ix = cx;

    if (ix < 0 || ix >= imgW || iy < 0 || iy >= imgH) continue;

    const mask = subjectMask(ix, iy);
    if (mask <= 0.05) continue;

    const rawLum = sampleCell(c, r);
    if (rawLum === null) continue;

    const el = eyeLocalCoords(ix, iy, EYE_L_IMG);
    const er = eyeLocalCoords(ix, iy, EYE_R_IMG);

    // Tilted face ellipse
    const dxF = ix - FACE_IMG.cx;
    const dyF = iy - FACE_IMG.cy;
    const ctF = Math.cos(FACE_IMG.tilt), stF = Math.sin(FACE_IMG.tilt);
    const rxF_p = (dxF * ctF + dyF * stF) / FACE_IMG.rx;
    const ryF_p = (-dxF * stF + dyF * ctF) / FACE_IMG.ry;
    const inFace = (rxF_p * rxF_p + ryF_p * ryF_p) <= 1.0;

    // Hand resting on cheek (viewer's left, x: 240..490, y: 270..560)
    const inHand = (ix >= 235 && ix <= 495 && iy >= 265 && iy <= 555 && !inFace);

    let region = R_FACE;
    let extra = { u: 0, v: 0 };
    let hw = 0.0;
    let hs = 0;
    let hz = 0;
    let isEdge = 0;

    if (el !== null) {
      region = R_EYE_L;
      extra = el;
    } else if (er !== null) {
      region = R_EYE_R;
      extra = er;
    } else if (inHand) {
      region = R_HAND;
    } else if (iy > 420 && !inFace) {
      region = R_BODY;
    } else if (inFace) {
      region = R_FACE;
    } else {
      region = R_HAIR;
      const dFace = Math.hypot(dxF, dyF);
      hw = Math.min(1.0, Math.max(0.08, (dFace - 180) / 180));
      hs = Math.abs(Math.floor((ix - 200) / 30)) % 16;
      hz = ix < 565 ? 1 : 2;
      if (mask < 0.45) isEdge = 1;
    }

    // Faithful tone mapping preserving real facial features
    let v = 0;
    if (region === R_EYE_L || region === R_EYE_R) {
      v = Math.min(255, Math.max(0, (rawLum - 18) * 1.38));
    } else if (region === R_FACE || region === R_HAND) {
      const norm = Math.max(0, Math.min(1, (rawLum - 35) / 185));
      v = Math.pow(norm, 0.90) * 248;
    } else if (region === R_HAIR) {
      // Hair on right and left: subtle dark-to-silver strand texture
      v = Math.min(130, Math.max(16, (rawLum - 15) * 1.25));
    } else {
      // Daisy floral top
      const norm = Math.max(0, Math.min(1, (rawLum - 18) / 195));
      v = Math.pow(norm, 0.92) * 245;
    }

    v *= mask;
    if (v < 11 && region !== R_EYE_L && region !== R_EYE_R) continue;

    const charIdx = v < 10 ? 0 : Math.min(RAMP_LEN - 1, Math.max(1, Math.floor((v / 255.0) ** 0.90 * (RAMP_LEN - 1))));
    const cellLum = v < 10 ? 0 : Math.min(255, Math.round(45 + v * 0.82));

    const uOrEdge = (region === R_EYE_L || region === R_EYE_R)
      ? Math.round(extra.u * 100)
      : isEdge;
    const vOrZero = (region === R_EYE_L || region === R_EYE_R)
      ? Math.round(extra.v * 100)
      : 0;

    cells.push([
      c,
      r,
      charIdx,
      cellLum,
      region,
      Math.round(hw * 100),
      hs,
      hz,
      uOrEdge,
      vOrZero
    ]);
  }
}

console.log(`Generated ${cells.length} high-fidelity cells.`);

const portraitData = {
  cols: COLS,
  rows: ROWS,
  srcW: SRC_W,
  srcH: SRC_H,
  ramp: RAMP,
  faceCenter: faceCenterNorm,
  contentBounds: [0, SRC_W],
  eyes: eyesNorm,
  cells: cells
};

const fileContent = `// High-fidelity Living ASCII Portrait Data\n// Generated: ${new Date().toISOString()}\nwindow.PORTRAIT_DATA = ${JSON.stringify(portraitData)};\n`;
fs.writeFileSync(outPath, fileContent, 'utf8');
console.log(`Saved to ${outPath} (${(fileContent.length / 1024).toFixed(1)} KB).`);
