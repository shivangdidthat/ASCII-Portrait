/**
 * Living ASCII Portrait — Interactive Image Uploader
 * Author: Shivang Chaubey (https://github.com/shivangdidthat)
 * License: MIT
 */
(() => {
  'use strict';

  // Constants matching wallpaper.js
  const COLS = 220;
  const ROWS = 92;
  const SRC_W = 1024;
  const SRC_H = 576;
  const CW = SRC_W / COLS;
  const CH = SRC_H / ROWS;
  const RAMP = " .,:;-~=+*!?#%@08&$";
  const RAMP_LEN = RAMP.length;

  const R_HAIR = 1;
  const R_FACE = 2;
  const R_BODY = 7;

  let currentImage = null;
  let faceCenter = [0.5, 0.38];
  let generatedData = null;

  // Create UI DOM
  function createUploaderUI() {
    // 1. Floating trigger button
    const triggerBtn = document.createElement('button');
    triggerBtn.id = 'ascii-upload-trigger';
    triggerBtn.className = 'ascii-btn-glow';
    triggerBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="17 8 12 3 7 8"></polyline>
        <line x1="12" y1="3" x2="12" y2="15"></line>
      </svg>
      <span>Upload Image</span>
    `;
    document.body.appendChild(triggerBtn);

    // 2. Full-page drag-over overlay
    const dropOverlay = document.createElement('div');
    dropOverlay.id = 'ascii-drop-overlay';
    dropOverlay.innerHTML = `
      <div class="drop-box">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
          <circle cx="8.5" cy="8.5" r="1.5"></circle>
          <polyline points="21 15 16 10 5 21"></polyline>
        </svg>
        <p>Drop your portrait image here</p>
      </div>
    `;
    document.body.appendChild(dropOverlay);

    // 3. Modal Dialog
    const modal = document.createElement('div');
    modal.id = 'ascii-upload-modal';
    modal.innerHTML = `
      <div class="ascii-modal-content">
        <div class="ascii-modal-header">
          <h3>Custom ASCII Portrait</h3>
          <button id="ascii-modal-close" class="ascii-icon-btn" title="Close">&times;</button>
        </div>

        <div class="ascii-modal-body">
          <div class="ascii-preview-wrap">
            <canvas id="ascii-preview-canvas" width="440" height="230"></canvas>
            <div id="ascii-face-reticle" title="Drag or click to adjust face zoom focal point">
              <span class="reticle-label">Face Focus</span>
            </div>
            <div id="ascii-preview-hint">Click / drag reticle to set face center for zoom</div>
          </div>

          <div class="ascii-controls-grid">
            <div class="control-row">
              <label for="ascii-file-input" class="ascii-file-label">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="17 8 12 3 7 8"></polyline>
                  <line x1="12" y1="3" x2="12" y2="15"></line>
                </svg>
                Choose Photo
              </label>
              <input type="file" id="ascii-file-input" accept="image/*" />
              <span id="ascii-file-name">No file selected</span>
            </div>

            <div class="control-row">
              <label>Contrast: <span id="val-contrast">1.1</span></label>
              <input type="range" id="ascii-contrast" min="0.5" max="2.2" step="0.05" value="1.1" />
            </div>

            <div class="control-row">
              <label>Brightness: <span id="val-brightness">0</span></label>
              <input type="range" id="ascii-brightness" min="-60" max="60" step="2" value="0" />
            </div>

            <div class="control-row">
              <label>Dark Cutoff: <span id="val-cutoff">14</span></label>
              <input type="range" id="ascii-cutoff" min="0" max="50" step="1" value="14" />
            </div>

            <div class="control-row inline-opts">
              <label class="checkbox-label">
                <input type="checkbox" id="ascii-invert" /> Invert Colors
              </label>
            </div>
          </div>
        </div>

        <div class="ascii-modal-footer">
          <button id="ascii-btn-apply" class="ascii-primary-btn" disabled>Apply & Play Animation</button>
          <button id="ascii-btn-download" class="ascii-secondary-btn" disabled title="Download portrait-data.js to replace the permanent file">Save portrait-data.js</button>
          <button id="ascii-btn-reset" class="ascii-link-btn">Reset to Default</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    // Bind event handlers
    const fileInput = document.getElementById('ascii-file-input');
    const fileNameSpan = document.getElementById('ascii-file-name');
    const previewCanvas = document.getElementById('ascii-preview-canvas');
    const reticle = document.getElementById('ascii-face-reticle');
    const applyBtn = document.getElementById('ascii-btn-apply');
    const downloadBtn = document.getElementById('ascii-btn-download');
    const resetBtn = document.getElementById('ascii-btn-reset');
    const closeBtn = document.getElementById('ascii-modal-close');

    const contrastInput = document.getElementById('ascii-contrast');
    const brightnessInput = document.getElementById('ascii-brightness');
    const cutoffInput = document.getElementById('ascii-cutoff');
    const invertInput = document.getElementById('ascii-invert');

    const valContrast = document.getElementById('val-contrast');
    const valBrightness = document.getElementById('val-brightness');
    const valCutoff = document.getElementById('val-cutoff');

    contrastInput.addEventListener('input', () => { valContrast.textContent = contrastInput.value; processImage(); });
    brightnessInput.addEventListener('input', () => { valBrightness.textContent = brightnessInput.value; processImage(); });
    cutoffInput.addEventListener('input', () => { valCutoff.textContent = cutoffInput.value; processImage(); });
    invertInput.addEventListener('change', () => { processImage(); });

    // Open/Close modal
    triggerBtn.addEventListener('click', () => {
      modal.classList.add('visible');
    });

    closeBtn.addEventListener('click', () => {
      modal.classList.remove('visible');
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') modal.classList.remove('visible');
    });

    // Drag and drop onto window
    let dragCounter = 0;
    window.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragCounter++;
      dropOverlay.classList.add('active');
    });
    window.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragCounter--;
      if (dragCounter <= 0) {
        dragCounter = 0;
        dropOverlay.classList.remove('active');
      }
    });
    window.addEventListener('dragover', (e) => e.preventDefault());
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      dragCounter = 0;
      dropOverlay.classList.remove('active');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        loadFile(e.dataTransfer.files[0]);
        modal.classList.add('visible');
      }
    });

    // File input change
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        loadFile(e.target.files[0]);
      }
    });

    function loadFile(file) {
      if (!file.type.startsWith('image/')) {
        alert('Please select a valid image file (JPG, PNG, WEBP, etc.)');
        return;
      }
      fileNameSpan.textContent = file.name;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const img = new Image();
        img.onload = () => {
          currentImage = img;
          autoEstimateFaceCenter();
          processImage();
          applyBtn.disabled = false;
          downloadBtn.disabled = false;
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    }

    // Reticle positioning for face zoom focal point
    let isDraggingReticle = false;
    function updateReticlePos() {
      const cw = previewCanvas.clientWidth;
      const ch = previewCanvas.clientHeight;
      const rx = faceCenter[0] * cw;
      const ry = faceCenter[1] * ch;
      reticle.style.left = `${rx}px`;
      reticle.style.top = `${ry}px`;
    }

    function setFaceFromEvent(e) {
      const rect = previewCanvas.getBoundingClientRect();
      const x = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
      const y = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
      faceCenter = [x / rect.width, y / rect.height];
      updateReticlePos();
      processImage();
    }

    previewCanvas.parentElement.addEventListener('mousedown', (e) => {
      isDraggingReticle = true;
      setFaceFromEvent(e);
    });

    window.addEventListener('mousemove', (e) => {
      if (isDraggingReticle) {
        setFaceFromEvent(e);
      }
    });

    window.addEventListener('mouseup', () => {
      isDraggingReticle = false;
    });

    function autoEstimateFaceCenter() {
      if (!currentImage) return;
      // Default to upper-center of portrait
      faceCenter = [0.5, 0.38];
      updateReticlePos();
    }

    // Process image into living ASCII portrait dataset
    function processImage() {
      if (!currentImage) return;

      const pctx = previewCanvas.getContext('2d');
      const pw = previewCanvas.width;
      const ph = previewCanvas.height;

      // Offscreen canvas matching 1024x576 source space
      const offCanvas = document.createElement('canvas');
      offCanvas.width = SRC_W;
      offCanvas.height = SRC_H;
      const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });

      // Black background
      offCtx.fillStyle = '#000000';
      offCtx.fillRect(0, 0, SRC_W, SRC_H);

      // Fit image aspect ratio inside 1024x576
      const scale = Math.min(SRC_W / currentImage.naturalWidth, SRC_H / currentImage.naturalHeight);
      const tw = currentImage.naturalWidth * scale;
      const th = currentImage.naturalHeight * scale;
      const tx = (SRC_W - tw) / 2;
      const ty = (SRC_H - th) / 2;

      offCtx.drawImage(currentImage, tx, ty, tw, th);
      const imgData = offCtx.getImageData(0, 0, SRC_W, SRC_H);
      const pixels = imgData.data;

      const contrast = parseFloat(contrastInput.value);
      const brightness = parseFloat(brightnessInput.value);
      const cutoff = parseFloat(cutoffInput.value);
      const invert = invertInput.checked;

      // Preview drawing
      pctx.fillStyle = '#0a0a0f';
      pctx.fillRect(0, 0, pw, ph);

      let minCol = COLS, maxCol = 0;
      let minRow = ROWS, maxRow = 0;
      const cells = [];

      const facePxX = faceCenter[0] * SRC_W;
      const facePxY = faceCenter[1] * SRC_H;
      const faceRx = 115;
      const faceRy = 145;

      for (let r = 0; r < ROWS; r++) {
        const cy = Math.floor((r + 0.5) * CH);
        for (let c = 0; c < COLS; c++) {
          const cx = Math.floor((c + 0.5) * CW);

          const idx4 = (cy * SRC_W + cx) * 4;
          let red = pixels[idx4];
          let green = pixels[idx4 + 1];
          let blue = pixels[idx4 + 2];

          let lum = 0.299 * red + 0.587 * green + 0.114 * blue;
          if (invert) lum = 255 - lum;

          // Apply contrast & brightness
          lum = (lum - 128) * contrast + 128 + brightness;
          lum = Math.max(0, Math.min(255, lum));

          if (lum < cutoff) continue;

          if (c < minCol) minCol = c;
          if (c > maxCol) maxCol = c;
          if (r < minRow) minRow = r;
          if (r > maxRow) maxRow = r;

          // Region assignment
          const dxFace = (cx - facePxX) / faceRx;
          const dyFace = (cy - facePxY) / faceRy;
          const faceDistSq = dxFace * dxFace + dyFace * dyFace;

          let reg = R_FACE;
          let hw = 0.0;
          let hs = 0;
          let hz = 0;
          let isEdge = 0;

          if (faceDistSq <= 1.0) {
            reg = R_FACE;
          } else if (cy > facePxY + faceRy * 0.9) {
            reg = R_BODY;
          } else {
            reg = R_HAIR;
            const distFromFace = Math.hypot(cx - facePxX, cy - facePxY);
            hw = Math.min(1.0, Math.max(0.12, (distFromFace - 70) / 180));
            hs = Math.abs(Math.floor((cx - 200) / 30)) % 16;
            hz = cx < facePxX ? 1 : 2;
          }

          const v = Math.min(255, Math.max(0, (lum - 6.0) * 1.32));
          const charIdx = Math.min(RAMP_LEN - 1, Math.max(1, Math.floor((v / 255.0) ** 0.88 * (RAMP_LEN - 1))));
          const cellLum = Math.min(255, Math.max(50, Math.round(50 + v * 0.82)));

          cells.push([
            c,
            r,
            charIdx,
            cellLum,
            reg,
            Math.round(hw * 100),
            hs,
            hz,
            isEdge,
            0
          ]);
        }
      }

      // Render miniature ASCII representation onto preview canvas
      pctx.fillStyle = '#ffffff';
      pctx.font = '6px monospace';
      const cellPw = pw / COLS;
      const cellPh = ph / ROWS;
      for (let i = 0; i < cells.length; i += 2) {
        const cl = cells[i];
        const px = cl[0] * cellPw;
        const py = cl[1] * cellPh + 4;
        pctx.globalAlpha = cl[3] / 255;
        pctx.fillText(RAMP[cl[2]], px, py);
      }
      pctx.globalAlpha = 1.0;

      const contentLeft = Math.max(0, minCol * CW - 10);
      const contentRight = Math.min(SRC_W, (maxCol + 1) * CW + 10);

      generatedData = {
        cols: COLS,
        rows: ROWS,
        srcW: SRC_W,
        srcH: SRC_H,
        ramp: RAMP,
        faceCenter: [Number(faceCenter[0].toFixed(4)), Number(faceCenter[1].toFixed(4))],
        contentBounds: [Math.round(contentLeft), Math.round(contentRight)],
        eyes: {
          left: { cx: Number((faceCenter[0] - 0.045).toFixed(4)), cy: Number((faceCenter[1] - 0.02).toFixed(4)), rx: 0.028, ry: 0.022 },
          right: { cx: Number((faceCenter[0] + 0.045).toFixed(4)), cy: Number((faceCenter[1] - 0.02).toFixed(4)), rx: 0.028, ry: 0.022 }
        },
        cells: cells
      };
    }

    // Apply & Play
    applyBtn.addEventListener('click', () => {
      if (!generatedData) return;
      window.PORTRAIT_DATA = generatedData;
      if (typeof window.initWallpaper === 'function') {
        window.initWallpaper(generatedData);
      }
      modal.classList.remove('visible');
      showToast('Living ASCII Portrait updated!');
    });

    // Download portrait-data.js
    downloadBtn.addEventListener('click', () => {
      if (!generatedData) return;
      const jsContent = `// Auto-generated Living ASCII Portrait Data\n// Generated: ${new Date().toISOString()}\nwindow.PORTRAIT_DATA = ${JSON.stringify(generatedData)};\n`;
      const blob = new Blob([jsContent], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'portrait-data.js';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Downloaded portrait-data.js! Replace the file in your folder.');
    });

    // Reset to default
    resetBtn.addEventListener('click', () => {
      location.reload();
    });

    function showToast(msg) {
      let toast = document.getElementById('ascii-toast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'ascii-toast';
        document.body.appendChild(toast);
      }
      toast.textContent = msg;
      toast.classList.add('visible');
      setTimeout(() => toast.classList.remove('visible'), 4000);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createUploaderUI);
  } else {
    createUploaderUI();
  }
})();
