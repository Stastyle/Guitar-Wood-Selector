/* Guitar Wood Preview — main application logic.
   Client-side only; images never leave the browser.

   Concept:
   - The guitar body is a real silhouette, extracted from the user's photo
     (flood-fill background removal + a neck cut-off line).
   - The user marks one or two rectangles on a wood photo. Each becomes a
     "piece" composited into the body. In 2-piece mode the body is split at a
     draggable centre seam; each piece can be panned, rotated, zoomed and
     flipped independently (flip one horizontally for a bookmatch).
   - An optional real-world scale mode sizes the grain to the physical body. */

'use strict';

/* ================= state ================= */

const state = {
  woodOriginal: null,
  woodQuarterTurns: 0,
  wood: null,                 // oriented working canvas

  pieceCount: 1,
  active: 0,
  // pieces[i] = { rect:{cx,cy,w,h,angle}, place:{rot,scale,dx,dy,flipH,flipV}, cache }
  pieces: [],
  seam: 0.5,

  guitar: null,               // {canvas,w,h,bbox:{x,y,w,h}}
  bodyWidthMm: 330,
  boardWidthMm: 180,
  matchScale: false,

  finish: 'natural',
  gloss: 30,
  bg: '#262b33',
};

const FINISHES = {
  natural:  { label: 'Natural',       tint: null,                     burst: null },
  amber:    { label: 'Amber',         tint: 'rgba(255,170,60,0.28)',  burst: null },
  honey:    { label: 'Honey',         tint: 'rgba(224,142,40,0.40)',  burst: null },
  tobacco:  { label: 'Tobacco burst', tint: 'rgba(200,124,44,0.22)',  burst: '45,26,12' },
  cherry:   { label: 'Cherry burst',  tint: 'rgba(196,64,44,0.26)',   burst: '58,8,8' },
  red:      { label: 'Trans red',     tint: 'rgba(188,30,30,0.45)',   burst: null },
  blue:     { label: 'Trans blue',    tint: 'rgba(32,72,190,0.42)',   burst: null },
  black:    { label: 'Trans black',   tint: 'rgba(14,14,20,0.5)',     burst: '8,8,10' },
};

const PREVIEW_W = 1000, PREVIEW_H = 1400;
const els = {};
const $ = (id) => document.getElementById(id);

/* ================= boot ================= */

window.addEventListener('DOMContentLoaded', () => {
  ['woodCanvas', 'previewCanvas', 'woodFile', 'guitarFile', 'gloss', 'emptyHint',
   'pieceRot', 'pieceScale', 'seam', 'seamControls', 'activePiece', 'guitarThumbWrap',
   'guitarThumb', 'guitarDims', 'bodyWidth', 'boardWidth', 'matchScale', 'scaleReadout',
   'maskModal', 'maskCanvas', 'tolerance', 'snapshots', 'compareSection', 'compareCount',
   'abModal', 'abBig', 'abLabel', 'abStrip']
    .forEach((id) => { els[id] = $(id); });

  els.previewCanvas.width = PREVIEW_W;
  els.previewCanvas.height = PREVIEW_H;

  bindControls();
  bindWoodCanvas();
  bindPreview();
  bindAB();

  loadDemoWood();
  syncPieceButtons();
  renderPreview();
});

/* ================= wood loading ================= */

function loadDemoWood() {
  // load the bundled sample board; fall back to procedural wood if unavailable
  const img = new Image();
  img.onload = () => {
    state.woodOriginal = null;
    state.woodQuarterTurns = 0;
    const c = document.createElement('canvas');
    c.width = img.naturalWidth; c.height = img.naturalHeight;
    c.getContext('2d').drawImage(img, 0, 0);
    state.wood = c;
    initPieces();
    drawWoodCanvas();
    renderPreview();
  };
  img.onerror = () => {
    state.woodOriginal = null;
    state.woodQuarterTurns = 0;
    state.wood = makeDemoWood(1600, 900);
    initPieces();
    drawWoodCanvas();
    renderPreview();
  };
  img.src = 'assets/sample-wood.jpg';
}

function setWoodImage(img) {
  state.woodOriginal = img;
  state.woodQuarterTurns = 0;
  rebuildOrientedWood();
  initPieces();
  drawWoodCanvas();
  renderPreview();
}

function rebuildOrientedWood() {
  const img = state.woodOriginal;
  if (!img) return;
  const q = ((state.woodQuarterTurns % 4) + 4) % 4;
  const swap = q === 1 || q === 3;
  const maxSide = 2200;
  let w = img.naturalWidth, h = img.naturalHeight;
  const k = Math.min(1, maxSide / Math.max(w, h));
  w = Math.round(w * k); h = Math.round(h * k);
  const c = document.createElement('canvas');
  c.width = swap ? h : w;
  c.height = swap ? w : h;
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((Math.PI / 2) * q);
  ctx.drawImage(img, -w / 2, -h / 2, w, h);
  state.wood = c;
}

function initPieces() {
  const w = state.wood.width, h = state.wood.height;
  // Grain usually runs along the plank's long axis. Guitar tops read best with
  // the grain running vertically, so default-rotate a landscape board 90°.
  const defRot = w >= h ? Math.PI / 2 : 0;
  const mk = (fx) => ({
    rect: { cx: w * (0.5 + fx * 0.22), cy: h / 2, w: w * 0.34, h: h * 0.6, angle: 0 },
    place: { rot: defRot, scale: 1, dx: 0, dy: 0, flipH: false, flipV: false },
    defRot,
    cache: null,
  });
  state.pieces = [mk(-1), mk(1)];
  state.active = 0;
  syncPieceSliders();
}

function activePieces() { return state.pieces.slice(0, state.pieceCount); }
function invalidate(i) { if (state.pieces[i]) state.pieces[i].cache = null; }

/* ---------- procedural demo wood ---------- */

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeDemoWood(w, h) {
  const rnd = mulberry32(20260808);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#d9bb8c'); base.addColorStop(0.5, '#d3b07a'); base.addColorStop(1, '#c9a670');
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let y = -10; y < h + 10; y += 3 + rnd() * 5) {
    const amp = 2 + rnd() * 7, per = 180 + rnd() * 420, phase = rnd() * Math.PI * 2;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 14) {
      const yy = y + Math.sin(x / per + phase) * amp + Math.sin(x / 47 + phase * 2) * 1.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = `rgba(124,90,48,${0.05 + rnd() * 0.16})`;
    ctx.lineWidth = 0.8 + rnd() * 1.8; ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const bx = w * (0.08 + rnd() * 0.8), by = h * (0.3 + rnd() * 0.4);
    const bw = 30 + rnd() * 220, bh = 8 + rnd() * 42;
    ctx.save(); ctx.translate(bx, by); ctx.rotate((rnd() - 0.5) * 0.25);
    ctx.beginPath();
    for (let s = 0; s <= 14; s++) {
      const a = (s / 14) * Math.PI * 2;
      const rx = (bw / 2) * (0.75 + 0.35 * Math.sin(a * 3 + rnd() * 6));
      const ry = (bh / 2) * (0.7 + 0.4 * Math.cos(a * 2 + rnd() * 6));
      const px = Math.cos(a) * rx, py = Math.sin(a) * ry;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(58,36,20,${0.25 + rnd() * 0.45})`;
    ctx.filter = 'blur(1.5px)'; ctx.fill(); ctx.restore();
  }
  return c;
}

/* ================= wood canvas + selection boxes ================= */

const woodView = { k: 1 };

function drawWoodCanvas() {
  const cv = els.woodCanvas, wood = state.wood;
  const k = Math.min(320 / wood.width, 380 / wood.height);
  woodView.k = k;
  cv.width = Math.round(wood.width * k);
  cv.height = Math.round(wood.height * k);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(wood, 0, 0, cv.width, cv.height);

  // dim outside all active selections
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,16,0.5)';
  ctx.beginPath();
  ctx.rect(0, 0, cv.width, cv.height);
  activePieces().forEach((p) => selPath(ctx, p.rect, k));
  ctx.fill('evenodd');
  ctx.restore();

  const colors = ['#4a90d9', '#d8a34e'];
  activePieces().forEach((p, i) => {
    const s = p.rect;
    ctx.save();
    ctx.translate(s.cx * k, s.cy * k);
    ctx.rotate(s.angle);
    const hw = (s.w * k) / 2, hh = (s.h * k) / 2;
    ctx.strokeStyle = colors[i];
    ctx.lineWidth = i === state.active && state.pieceCount > 1 ? 3 : 2;
    ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
    ctx.fillStyle = colors[i];
    for (const [hx, hy] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) ctx.fillRect(hx - 5, hy - 5, 10, 10);
    ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(0, -hh - 22); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -hh - 28, 7, 0, Math.PI * 2); ctx.fill();
    if (state.pieceCount > 1) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), 0, 0);
    }
    ctx.restore();
  });
}

function selPath(ctx, s, k) {
  const hw = (s.w * k) / 2, hh = (s.h * k) / 2;
  const cx = s.cx * k, cy = s.cy * k;
  const cos = Math.cos(s.angle), sin = Math.sin(s.angle);
  const pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]
    .map(([x, y]) => [cx + x * cos - y * sin, cy + x * sin + y * cos]);
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}

function bindWoodCanvas() {
  const cv = els.woodCanvas;
  let mode = null, pi = 0, start = null, startSel = null, corner = 0;

  const toLocal = (e) => {
    const r = cv.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (cv.width / r.width) / woodView.k,
      y: (e.clientY - r.top) * (cv.height / r.height) / woodView.k,
    };
  };
  const toSel = (p, s) => {
    const dx = p.x - s.cx, dy = p.y - s.cy;
    const cos = Math.cos(-s.angle), sin = Math.sin(-s.angle);
    return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
  };

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const p = toLocal(e);
    const grab = 15 / woodView.k;
    // check active piece first, then others (topmost priority)
    const order = [state.active, ...activePieces().map((_, i) => i).filter((i) => i !== state.active)];
    for (const idx of order) {
      const s = state.pieces[idx].rect;
      const l = toSel(p, s);
      const hw = s.w / 2, hh = s.h / 2;
      if (Math.hypot(l.x, l.y + hh + 28 / woodView.k) < grab) { mode = 'rotate'; pi = idx; }
      else {
        const c = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].findIndex(([x, y]) => Math.hypot(l.x - x, l.y - y) < grab);
        if (c >= 0) { mode = 'resize'; corner = c; pi = idx; }
        else if (Math.abs(l.x) < hw && Math.abs(l.y) < hh) { mode = 'move'; pi = idx; }
      }
      if (mode) break;
    }
    if (mode == null) return;
    setActive(pi);
    start = p; startSel = { ...state.pieces[pi].rect };
  });

  cv.addEventListener('pointermove', (e) => {
    if (!mode) return;
    const p = toLocal(e), s = state.pieces[pi].rect;
    if (mode === 'move') {
      s.cx = clamp(startSel.cx + (p.x - start.x), 0, state.wood.width);
      s.cy = clamp(startSel.cy + (p.y - start.y), 0, state.wood.height);
    } else if (mode === 'rotate') {
      const a0 = Math.atan2(start.y - startSel.cy, start.x - startSel.cx);
      const a1 = Math.atan2(p.y - startSel.cy, p.x - startSel.cx);
      s.angle = startSel.angle + (a1 - a0);
    } else if (mode === 'resize') {
      const cos = Math.cos(startSel.angle), sin = Math.sin(startSel.angle);
      const sg = [[-1, -1], [1, -1], [1, 1], [-1, 1]][corner];
      const ox = startSel.cx - sg[0] * (startSel.w / 2) * cos + sg[1] * (startSel.h / 2) * sin;
      const oy = startSel.cy - sg[0] * (startSel.w / 2) * sin - sg[1] * (startSel.h / 2) * cos;
      const dx = p.x - ox, dy = p.y - oy;
      const lx = dx * cos + dy * sin, ly = -dx * sin + dy * cos;
      s.w = Math.max(24, Math.abs(lx)); s.h = Math.max(24, Math.abs(ly));
      s.cx = ox + (lx / 2) * cos - (ly / 2) * sin;
      s.cy = oy + (lx / 2) * sin + (ly / 2) * cos;
    }
    invalidate(pi);
    drawWoodCanvas();
    renderThrottled();
  });

  const up = () => { mode = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
}

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

/* ---------- crop a rotated selection into its own canvas ---------- */
function pieceSelection(i) {
  const p = state.pieces[i];
  if (p.cache) return p.cache;
  const { cx, cy, w, h, angle } = p.rect;
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h));
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(-angle);
  ctx.drawImage(state.wood, -cx, -cy);
  p.cache = c;
  return c;
}

/* ================= guitar shape extraction ================= */

let maskWork = null; // {src,w,h,mask,cutY}

function openMaskModal(img) {
  const maxSide = 620;
  const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(2, Math.round(img.naturalWidth * k));
  const h = Math.max(2, Math.round(img.naturalHeight * k));
  const src = document.createElement('canvas');
  src.width = w; src.height = h;
  src.getContext('2d').drawImage(img, 0, 0, w, h);
  maskWork = { src, w, h, cutY: 0 };
  els.maskModal.style.display = 'flex';
  runExtraction();
  bindMaskCut();
}

function runExtraction() {
  if (!maskWork) return;
  const { src, w, h } = maskWork;
  const tol = Number(els.tolerance.value);
  const data = src.getContext('2d').getImageData(0, 0, w, h).data;

  let br = 0, bg = 0, bb = 0, n = 0;
  const add = (i) => { br += data[i]; bg += data[i + 1]; bb += data[i + 2]; n++; };
  for (let x = 0; x < w; x++) { add(x * 4); add(((h - 1) * w + x) * 4); }
  for (let y = 0; y < h; y++) { add(y * w * 4); add((y * w + w - 1) * 4); }
  br /= n; bg /= n; bb /= n;
  const isBg = (i) => {
    const dr = data[i] - br, dg = data[i + 1] - bg, db = data[i + 2] - bb;
    return dr * dr + dg * dg + db * db < tol * tol;
  };

  const bgMask = new Uint8Array(w * h);
  const q = new Int32Array(w * h);
  let qh = 0, qt = 0;
  const push = (p) => { if (!bgMask[p] && isBg(p * 4)) { bgMask[p] = 1; q[qt++] = p; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (qh < qt) {
    const p = q[qh++], x = p % w, y = (p / w) | 0;
    if (x > 0) push(p - 1); if (x < w - 1) push(p + 1);
    if (y > 0) push(p - w); if (y < h - 1) push(p + w);
  }

  const comp = new Int32Array(w * h).fill(-1);
  let best = -1, bestSize = 0, cid = 0;
  for (let p0 = 0; p0 < w * h; p0++) {
    if (bgMask[p0] || comp[p0] >= 0) continue;
    let size = 0; qh = 0; qt = 0; q[qt++] = p0; comp[p0] = cid;
    while (qh < qt) {
      const p = q[qh++]; size++;
      const x = p % w, y = (p / w) | 0;
      for (const r of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1])
        if (r >= 0 && !bgMask[r] && comp[r] < 0) { comp[r] = cid; q[qt++] = r; }
    }
    if (size > bestSize) { bestSize = size; best = cid; }
    cid++;
  }

  const mask = document.createElement('canvas');
  mask.width = w; mask.height = h;
  const mctx = mask.getContext('2d');
  const md = mctx.createImageData(w, h);
  for (let p = 0; p < w * h; p++) {
    if (!bgMask[p] && comp[p] === best) {
      md.data[p * 4] = 255; md.data[p * 4 + 1] = 255; md.data[p * 4 + 2] = 255; md.data[p * 4 + 3] = 255;
    }
  }
  mctx.putImageData(md, 0, 0);
  maskWork.mask = mask;
  drawMaskPreview();
}

function drawMaskPreview() {
  const { src, mask, w, h, cutY } = maskWork;
  const cv = els.maskCanvas;
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.globalAlpha = 0.4; ctx.drawImage(src, 0, 0); ctx.globalAlpha = 1;

  const tint = document.createElement('canvas');
  tint.width = w; tint.height = h;
  const tctx = tint.getContext('2d');
  tctx.drawImage(mask, 0, 0);
  tctx.globalCompositeOperation = 'source-in';
  tctx.fillStyle = 'rgba(94,194,106,0.85)';
  tctx.fillRect(0, 0, w, h);
  ctx.drawImage(tint, 0, 0);

  if (cutY > 0) {
    // neck zone: kept as-is from the photo (only body below gets wood)
    ctx.fillStyle = 'rgba(74,144,217,0.22)';
    ctx.fillRect(0, 0, w, cutY);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('neck — kept as photo', w / 2, Math.max(16, cutY - 8));
  }
  ctx.strokeStyle = '#ff6b6b';
  ctx.lineWidth = 3; ctx.setLineDash([9, 7]);
  ctx.beginPath(); ctx.moveTo(0, cutY); ctx.lineTo(w, cutY); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#ff6b6b';
  ctx.beginPath(); ctx.arc(w / 2, cutY, 9, 0, Math.PI * 2); ctx.fill();
}

function bindMaskCut() {
  const cv = els.maskCanvas;
  let drag = false;
  const toY = (e) => {
    const r = cv.getBoundingClientRect();
    return clamp((e.clientY - r.top) * (cv.height / r.height), 0, maskWork.h);
  };
  cv.onpointerdown = (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); drag = true; maskWork.cutY = toY(e); drawMaskPreview(); };
  cv.onpointermove = (e) => { if (!drag) return; maskWork.cutY = toY(e); drawMaskPreview(); };
  cv.onpointerup = () => { drag = false; };
}

function tightBBox(ctx, w, h, minY) {
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = minY || 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 20) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
  if (x1 < x0) return null;
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

function acceptMask() {
  if (!maskWork || !maskWork.mask) return;
  const { mask, src, w, h, cutY } = maskWork;
  const mctx = mask.getContext('2d');
  const d = mctx.getImageData(0, 0, w, h).data;

  // crop to the full guitar (body + neck — the neck is kept, not dropped)
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 0) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
  if (x1 <= x0 || y1 <= y0) { closeMaskModal(); return; }
  const pad = 6;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;

  // feathered mask crop
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const cctx = c.getContext('2d');
  cctx.filter = 'blur(0.6px)';
  cctx.drawImage(mask, -x0, -y0);

  // original photo, cropped to the same region (used for the neck)
  const sc = document.createElement('canvas');
  sc.width = cw; sc.height = ch;
  sc.getContext('2d').drawImage(src, -x0, -y0);

  const cutYc = Math.max(0, cutY - y0);
  const bbox = tightBBox(c.getContext('2d'), cw, ch, 0);
  const bodyBBox = (cutYc > 0 ? tightBBox(c.getContext('2d'), cw, ch, cutYc) : null) || bbox;

  state.guitar = { canvas: c, src: sc, w: cw, h: ch, bbox, bodyBBox, cutY: cutYc };
  showGuitarThumb();
  updateScaleReadout();
  closeMaskModal();
  renderPreview();
}

function closeMaskModal() { els.maskModal.style.display = 'none'; }

function showGuitarThumb() {
  els.guitarThumbWrap.style.display = 'block';
  const g = state.guitar, t = els.guitarThumb;
  const k = Math.min(200 / g.w, 150 / g.h);
  t.width = Math.round(g.w * k); t.height = Math.round(g.h * k);
  const ctx = t.getContext('2d');
  ctx.clearRect(0, 0, t.width, t.height);
  // show the actual guitar (photo where available) clipped to its silhouette
  ctx.drawImage(g.src || g.canvas, 0, 0, t.width, t.height);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.drawImage(g.canvas, 0, 0, t.width, t.height);
  ctx.globalCompositeOperation = 'source-over';
  updateScaleReadout();
}

/* ---------- default sample body silhouette ---------- */
function makeSampleGuitar() {
  const w = 660, h = 880;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const P = `M 240 40
    C 300 55 330 110 340 165 C 348 205 372 226 410 230 C 452 233 494 210 505 168
    C 516 120 548 74 602 90 C 648 104 654 168 630 220 C 612 258 612 300 640 342
    C 690 415 706 520 672 612 C 632 720 520 780 400 780 C 280 780 168 720 128 612
    C 94 520 110 415 160 342 C 188 300 188 258 170 220 C 146 168 152 104 198 90
    C 236 78 250 40 240 40 Z`;
  ctx.fillStyle = '#fff';
  ctx.fill(new Path2D(P));
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
    if (d[(y * w + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const bbox = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  state.guitar = { canvas: c, src: null, w, h, bbox, bodyBBox: bbox, cutY: 0 };
  showGuitarThumb();
  renderPreview();
}

/* ================= scale ================= */

function guitarMmPerPx() {
  if (!state.guitar) return null;
  return state.bodyWidthMm / (state.guitar.bodyBBox || state.guitar.bbox).w;
}
function woodMmPerPx() {
  return state.boardWidthMm / state.wood.width;
}
function updateScaleReadout() {
  const g = state.guitar;
  if (!g) { els.scaleReadout.textContent = 'Extract a guitar first, then set both measurements to enable real scale.'; return; }
  const bb = g.bodyBBox || g.bbox;
  const gpp = guitarMmPerPx();
  const bodyMmW = (bb.w * gpp / 10).toFixed(1);
  const bodyMmH = (bb.h * gpp / 10).toFixed(1);
  const grain = state.matchScale ? ' · grain locked to life-size' : '';
  const txt = `Body ≈ ${bodyMmW} × ${bodyMmH} cm${grain}.`;
  els.scaleReadout.textContent = txt;
  if (els.guitarDims) els.guitarDims.textContent = `Body ≈ ${bodyMmW} × ${bodyMmH} cm`;
}

/* ================= preview rendering ================= */

let queued = false;
function renderThrottled() {
  if (queued) return; queued = true;
  requestAnimationFrame(() => { queued = false; renderPreview(); });
}

const view = { k: 1, dx: 0, dy: 0 };

function renderPreview() {
  const cv = els.previewCanvas, ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  const bg = ctx.createLinearGradient(0, 0, 0, cv.height);
  bg.addColorStop(0, shade(state.bg, 1.25)); bg.addColorStop(1, shade(state.bg, 0.75));
  ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height);

  if (!state.guitar) { els.emptyHint.style.display = 'grid'; return; }
  els.emptyHint.style.display = 'none';

  const g = state.guitar;
  const k = Math.min(PREVIEW_W * 0.92 / g.w, PREVIEW_H * 0.92 / g.h);
  view.k = k;
  view.dx = (PREVIEW_W - g.w * k) / 2;
  view.dy = (PREVIEW_H - g.h * k) / 2;

  // composite in guitar-mask space
  const comp = document.createElement('canvas');
  comp.width = g.w; comp.height = g.h;
  const cctx = comp.getContext('2d');

  const bb = g.bodyBBox || g.bbox;

  // bare-body substrate so the silhouette stays visible where the board
  // doesn't reach (zoomed out, or real scale with a board smaller than the body)
  cctx.fillStyle = '#645a4c';
  cctx.fillRect(0, 0, g.w, g.h);

  const pieces = activePieces();
  const seamX = state.pieceCount > 1 ? bb.x + state.seam * bb.w : g.w;
  pieces.forEach((p, i) => {
    clampPiece(i);
    cctx.save();
    if (state.pieceCount > 1) {
      cctx.beginPath();
      if (i === 0) cctx.rect(0, 0, seamX, g.h);
      else cctx.rect(seamX, 0, g.w - seamX, g.h);
      cctx.clip();
    }
    drawPiece(cctx, i);
    cctx.restore();
  });

  applyFinish(cctx, bb);

  // keep the neck exactly as photographed (only the body gets wood)
  if (g.src && g.cutY > 0) {
    cctx.save();
    cctx.beginPath(); cctx.rect(0, 0, g.w, g.cutY); cctx.clip();
    cctx.drawImage(g.src, 0, 0);
    cctx.restore();
  }

  cctx.globalCompositeOperation = 'destination-in';
  cctx.drawImage(g.canvas, 0, 0);

  // draw to preview with drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 14;
  ctx.drawImage(comp, view.dx, view.dy, g.w * k, g.h * k);
  ctx.restore();

  // seam handle
  if (state.pieceCount > 1) {
    const sx = view.dx + seamX * k;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.setLineDash([8, 8]); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, view.dy); ctx.lineTo(sx, view.dy + g.h * k); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.arc(sx, view.dy + g.h * k / 2, 9, 0, Math.PI * 2); ctx.fill();
  }
}

// Geometry shared by the renderer, the pan clamp and the zoom handler.
// `scale` is guitar-px per wood-px; a value where the (rotated) selection just
// covers the region is the "fit". maxDx/maxDy is the slack the current zoom
// leaves for panning — 0 when the piece exactly fits, so you can only pan when
// zoom gives room, and never past the edges of the marked box.
function pieceMetrics(i) {
  const g = state.guitar;
  const bb = g.bodyBBox || g.bbox;
  const p = state.pieces[i];
  const sel = pieceSelection(i);

  let regionCx, regionW;
  if (state.pieceCount > 1) {
    const seamX = bb.x + state.seam * bb.w;
    if (i === 0) { regionCx = (bb.x + seamX) / 2; regionW = seamX - bb.x; }
    else { regionCx = (seamX + bb.x + bb.w) / 2; regionW = bb.x + bb.w - seamX; }
  } else { regionCx = bb.x + bb.w / 2; regionW = bb.w; }
  const regionCy = bb.y + bb.h / 2, regionH = bb.h;

  const c = Math.abs(Math.cos(p.place.rot)), s = Math.abs(Math.sin(p.place.rot));
  const aabbW = sel.width * c + sel.height * s;   // footprint of the unscaled, rotated box
  const aabbH = sel.width * s + sel.height * c;

  const fit = Math.max(regionW / aabbW, regionH / aabbH);
  const base = (state.matchScale && state.guitar) ? woodMmPerPx() / guitarMmPerPx() : fit;
  const scale = base * p.place.scale;

  const rotW = aabbW * scale, rotH = aabbH * scale;
  const maxDx = Math.abs(rotW - regionW) / 2;
  const maxDy = Math.abs(rotH - regionH) / 2;
  return { sel, regionCx, regionCy, scale, maxDx, maxDy };
}

function clampPiece(i) {
  if (!state.guitar) return;
  const m = pieceMetrics(i), pl = state.pieces[i].place;
  pl.dx = clamp(pl.dx, -m.maxDx, m.maxDx);
  pl.dy = clamp(pl.dy, -m.maxDy, m.maxDy);
}

function drawPiece(ctx, i) {
  const p = state.pieces[i];
  const m = pieceMetrics(i);
  const dw = m.sel.width * m.scale, dh = m.sel.height * m.scale;
  ctx.save();
  ctx.translate(m.regionCx + p.place.dx, m.regionCy + p.place.dy);
  ctx.rotate(p.place.rot);
  ctx.scale(p.place.flipH ? -1 : 1, p.place.flipV ? -1 : 1);
  ctx.drawImage(m.sel, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}

function applyFinish(ctx, bb) {
  const f = FINISHES[state.finish];
  const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2;
  // source-atop keeps the finish on the wood only — never on gaps the board
  // doesn't cover (e.g. at real-world scale with a small board)
  if (f.tint) {
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = f.tint; ctx.fillRect(bb.x - 80, bb.y - 80, bb.w + 160, bb.h + 160);
    ctx.restore();
  }
  if (f.burst) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    ctx.translate(cx, cy); ctx.scale(1, bb.h / bb.w);
    const g = ctx.createRadialGradient(0, 0, bb.w * 0.24, 0, 0, bb.w * 0.62);
    g.addColorStop(0, `rgba(${f.burst},0)`);
    g.addColorStop(0.45, `rgba(${f.burst},0.10)`);
    g.addColorStop(0.72, `rgba(${f.burst},0.55)`);
    g.addColorStop(0.9, `rgba(${f.burst},0.85)`);
    g.addColorStop(1, `rgba(${f.burst},0.97)`);
    ctx.fillStyle = g; ctx.fillRect(-bb.w, -bb.h * 1.4, bb.w * 2, bb.h * 2.8);
    ctx.restore();
  }
  const gl = state.gloss / 100;
  if (gl > 0.01) {
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    const g = ctx.createLinearGradient(bb.x, bb.y, bb.x + bb.w, bb.y + bb.h * 0.9);
    g.addColorStop(0, `rgba(255,255,255,${0.22 * gl})`);
    g.addColorStop(0.28, `rgba(255,255,255,${0.05 * gl})`);
    g.addColorStop(0.45, `rgba(255,255,255,${0.30 * gl})`);
    g.addColorStop(0.55, `rgba(255,255,255,${0.06 * gl})`);
    g.addColorStop(1, `rgba(255,255,255,${0.14 * gl})`);
    ctx.fillStyle = g; ctx.fillRect(bb.x - 80, bb.y - 80, bb.w + 160, bb.h + 160);
    ctx.restore();
  }
}

/* ================= preview interaction ================= */

function bindPreview() {
  const cv = els.previewCanvas;
  let mode = null, start = null, pieceStart = null;
  const toMask = (e) => {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * (cv.width / r.width);
    const y = (e.clientY - r.top) * (cv.height / r.height);
    return { x: (x - view.dx) / view.k, y: (y - view.dy) / view.k };
  };
  cv.addEventListener('pointerdown', (e) => {
    if (!state.guitar) return;
    e.preventDefault(); cv.setPointerCapture(e.pointerId);
    const m = toMask(e), g = state.guitar, bb = g.bodyBBox || g.bbox;
    if (state.pieceCount > 1) {
      const seamX = bb.x + state.seam * bb.w;
      if (Math.abs(m.x - seamX) < 16 / view.k) { mode = 'seam'; start = m; return; }
      setActive(m.x < seamX ? 0 : 1);
    }
    mode = 'pan'; start = m;
    pieceStart = { ...state.pieces[state.active].place };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!mode) return;
    const m = toMask(e), g = state.guitar, bb = g.bodyBBox || g.bbox;
    if (mode === 'seam') {
      state.seam = clamp((m.x - bb.x) / bb.w, 0.15, 0.85);
      els.seam.value = state.seam;
    } else {
      const p = state.pieces[state.active].place;
      const mm = pieceMetrics(state.active);
      p.dx = clamp(pieceStart.dx + (m.x - start.x), -mm.maxDx, mm.maxDx);
      p.dy = clamp(pieceStart.dy + (m.y - start.y), -mm.maxDy, mm.maxDy);
    }
    renderThrottled();
  });
  const up = () => { mode = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => {
    if (!state.guitar) return;
    e.preventDefault();
    const p = state.pieces[state.active].place;
    p.scale = clamp(p.scale * (e.deltaY < 0 ? 1.07 : 0.93), 0.1, 4);
    els.pieceScale.value = p.scale;
    clampPiece(state.active);
    renderThrottled();
  }, { passive: false });
}

/* ================= UI bindings ================= */

function bindControls() {
  $('btnUpload').addEventListener('click', () => els.woodFile.click());
  $('btnDemo').addEventListener('click', loadDemoWood);
  els.woodFile.addEventListener('change', (e) => fileToImage(e.target.files[0], setWoodImage));
  $('btnRotL').addEventListener('click', () => rotatePhoto(-1));
  $('btnRotR').addEventListener('click', () => rotatePhoto(1));

  document.querySelectorAll('[data-pieces]').forEach((b) =>
    b.addEventListener('click', () => {
      state.pieceCount = Number(b.dataset.pieces);
      if (state.active >= state.pieceCount) state.active = 0;
      syncPieceButtons();
      syncPieceSliders();
      drawWoodCanvas();
      renderPreview();
    }));

  document.querySelectorAll('[data-active]').forEach((b) =>
    b.addEventListener('click', () => setActive(Number(b.dataset.active))));

  // guitar
  const pick = () => els.guitarFile.click();
  $('btnGuitarPhoto').addEventListener('click', pick);
  $('btnGuitarPhotoEmpty').addEventListener('click', pick);
  els.guitarFile.addEventListener('change', (e) => fileToImage(e.target.files[0], openMaskModal));
  $('btnDemoGuitar').addEventListener('click', makeSampleGuitar);
  $('btnDemoGuitar2').addEventListener('click', makeSampleGuitar);

  // arrange
  els.pieceRot.addEventListener('input', () => { state.pieces[state.active].place.rot = Number(els.pieceRot.value) * Math.PI / 180; clampPiece(state.active); renderThrottled(); });
  els.pieceScale.addEventListener('input', () => { state.pieces[state.active].place.scale = Number(els.pieceScale.value); clampPiece(state.active); renderThrottled(); });
  $('btnFlipH').addEventListener('click', () => { const p = state.pieces[state.active].place; p.flipH = !p.flipH; renderPreview(); });
  $('btnFlipV').addEventListener('click', () => { const p = state.pieces[state.active].place; p.flipV = !p.flipV; renderPreview(); });
  $('btnResetPiece').addEventListener('click', () => {
    const pc = state.pieces[state.active];
    pc.place = { rot: pc.defRot || 0, scale: 1, dx: 0, dy: 0, flipH: false, flipV: false };
    syncPieceSliders(); renderPreview();
  });
  els.seam.addEventListener('input', () => { state.seam = Number(els.seam.value); renderThrottled(); });
  $('btnBookmatch').addEventListener('click', bookmatch);

  // scale
  els.bodyWidth.addEventListener('input', () => { state.bodyWidthMm = Number(els.bodyWidth.value) || 330; updateScaleReadout(); if (state.matchScale) renderPreview(); });
  els.boardWidth.addEventListener('input', () => { state.boardWidthMm = Number(els.boardWidth.value) || 180; updateScaleReadout(); if (state.matchScale) renderPreview(); });
  els.matchScale.addEventListener('change', (e) => {
    state.matchScale = e.target.checked;
    if (state.matchScale) {
      // show true life-size straight away
      state.pieces.forEach((p) => { p.place.scale = 1; p.place.dx = 0; p.place.dy = 0; });
      syncPieceSliders();
    }
    updateScaleReadout();
    renderPreview();
  });

  // finish
  const chips = $('finishChips');
  for (const [key, f] of Object.entries(FINISHES)) {
    const b = document.createElement('button');
    b.className = 'chip' + (key === state.finish ? ' active' : '');
    b.textContent = f.label;
    b.addEventListener('click', () => {
      state.finish = key;
      chips.querySelectorAll('.chip').forEach((x) => x.classList.toggle('active', x === b));
      renderPreview();
    });
    chips.appendChild(b);
  }
  els.gloss.addEventListener('input', () => { state.gloss = Number(els.gloss.value); renderThrottled(); });
  document.querySelectorAll('[data-bg]').forEach((b) =>
    b.addEventListener('click', () => {
      state.bg = b.dataset.bg;
      document.querySelectorAll('[data-bg]').forEach((x) => x.classList.toggle('active', x === b));
      renderPreview();
    }));

  // output
  $('btnSnapshot').addEventListener('click', addSnapshot);
  $('btnDownload').addEventListener('click', downloadPNG);
  $('btnOpenAB').addEventListener('click', openAB);

  // mask modal
  $('btnTolRerun').addEventListener('click', runExtraction);
  els.tolerance.addEventListener('change', runExtraction);
  $('btnMaskUse').addEventListener('click', acceptMask);
  $('btnMaskCancel').addEventListener('click', closeMaskModal);
}

function rotatePhoto(dir) {
  if (state.woodOriginal) { state.woodQuarterTurns += dir; rebuildOrientedWood(); }
  else {
    const old = state.wood;
    const c = document.createElement('canvas');
    c.width = old.height; c.height = old.width;
    const ctx = c.getContext('2d');
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((Math.PI / 2) * dir);
    ctx.drawImage(old, -old.width / 2, -old.height / 2);
    state.wood = c;
  }
  initPieces();
  drawWoodCanvas();
  renderPreview();
}

function setActive(i) {
  state.active = i;
  document.querySelectorAll('[data-active]').forEach((x) => x.classList.toggle('active', Number(x.dataset.active) === i));
  syncPieceSliders();
  drawWoodCanvas();
}

function bookmatch() {
  const a = state.pieces[0], b = state.pieces[1];
  b.rect = { ...a.rect };
  b.cache = null;
  b.place = { ...a.place, flipH: !a.place.flipH };
  setActive(1);
  drawWoodCanvas();
  renderPreview();
}

function syncPieceButtons() {
  document.querySelectorAll('[data-pieces]').forEach((x) => x.classList.toggle('active', Number(x.dataset.pieces) === state.pieceCount));
  const multi = state.pieceCount > 1;
  els.activePiece.style.display = multi ? 'flex' : 'none';
  els.seamControls.style.display = multi ? 'block' : 'none';
}

function syncPieceSliders() {
  const p = state.pieces[state.active].place;
  els.pieceRot.value = Math.round(p.rot * 180 / Math.PI);
  els.pieceScale.value = p.scale;
}

function fileToImage(file, cb) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); cb(img); };
  img.src = url;
}

/* ================= snapshots + A/B ================= */

const snapshots = [];

function currentLabel() {
  const pc = state.pieceCount === 2 ? '2-piece' : '1-piece';
  const scale = state.matchScale ? ' · life-size' : '';
  return `${pc} · ${FINISHES[state.finish].label}${scale}`;
}

function addSnapshot() {
  if (!state.guitar || snapshots.length >= 9) {
    if (snapshots.length >= 9) alert('The A/B viewer holds up to 9 previews (keys 1–9). Remove one first.');
    return;
  }
  snapshots.push({ url: els.previewCanvas.toDataURL('image/png'), label: currentLabel() });
  renderSnapshots();
}

function renderSnapshots() {
  const box = els.snapshots;
  box.innerHTML = '';
  snapshots.forEach((s, i) => {
    const card = document.createElement('div');
    card.className = 'snap';
    card.innerHTML = `<div class="snapNum">${i + 1}</div>`;
    const img = new Image(); img.src = s.url; img.alt = s.label;
    const cap = document.createElement('div'); cap.className = 'snapLabel'; cap.textContent = s.label;
    const del = document.createElement('button'); del.className = 'snapDel'; del.textContent = '×'; del.title = 'Remove';
    del.addEventListener('click', () => { snapshots.splice(i, 1); renderSnapshots(); });
    card.append(img, cap, del);
    box.appendChild(card);
  });
  els.compareSection.style.display = snapshots.length ? 'block' : 'none';
  els.compareCount.textContent = snapshots.length ? `(${snapshots.length}/9)` : '';
}

let abIndex = 0;
function openAB() {
  if (!snapshots.length) return;
  abIndex = 0;
  els.abModal.style.display = 'flex';
  showAB();
}
function showAB() {
  const s = snapshots[abIndex];
  if (!s) return;
  els.abBig.src = s.url;
  els.abLabel.textContent = `${abIndex + 1}. ${s.label}`;
  els.abStrip.innerHTML = '';
  snapshots.forEach((sn, i) => {
    const t = document.createElement('div');
    t.className = 'abThumb' + (i === abIndex ? ' active' : '');
    t.innerHTML = `<div class="snapNum">${i + 1}</div>`;
    const img = new Image(); img.src = sn.url;
    t.appendChild(img);
    t.addEventListener('click', () => { abIndex = i; showAB(); });
    els.abStrip.appendChild(t);
  });
}
function bindAB() {
  $('abClose').addEventListener('click', () => { els.abModal.style.display = 'none'; });
  window.addEventListener('keydown', (e) => {
    if (els.abModal.style.display !== 'flex') return;
    if (e.key === 'Escape') { els.abModal.style.display = 'none'; return; }
    const n = Number(e.key);
    if (n >= 1 && n <= 9 && n <= snapshots.length) { abIndex = n - 1; showAB(); }
  });
}

function downloadPNG() {
  els.previewCanvas.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'guitar-wood-preview.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
}

/* ================= misc ================= */

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(Math.round(((n >> 16) & 255) * f), 0, 255);
  const g = clamp(Math.round(((n >> 8) & 255) * f), 0, 255);
  const b = clamp(Math.round((n & 255) * f), 0, 255);
  return `rgb(${r},${g},${b})`;
}
