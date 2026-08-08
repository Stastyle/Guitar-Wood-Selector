/* Guitar Wood Preview — main application logic.
   Everything runs client-side; images never leave the browser. */

'use strict';

/* ================= state ================= */

const state = {
  woodOriginal: null,   // Image as uploaded
  woodQuarterTurns: 0,  // 90° turns applied to the photo
  wood: null,           // oriented working canvas
  sel: null,            // {cx, cy, w, h, angle} in wood coords
  layout: 'book2',
  model: 'strat',
  customMask: null,     // {mask: canvas, source: canvas}
  tex: { scale: 1, rot: 0, dx: 0, dy: 0 },
  finish: 'natural',
  gloss: 30,
  show: { neck: true, guard: true, hardware: true },
  bg: '#262b33',
};

const FINISHES = {
  natural:  { label: 'Natural',       tint: null,                      burst: null },
  amber:    { label: 'Amber',         tint: 'rgba(255,170,60,0.28)',   burst: null },
  honey:    { label: 'Honey',         tint: 'rgba(224,142,40,0.40)',   burst: null },
  tobacco:  { label: 'Tobacco burst', tint: 'rgba(200,124,44,0.25)',   burst: '45,26,12' },
  cherry:   { label: 'Cherry burst',  tint: 'rgba(196,64,44,0.28)',    burst: '58,8,8' },
  red:      { label: 'Trans red',     tint: 'rgba(188,30,30,0.45)',    burst: null },
  blue:     { label: 'Trans blue',    tint: 'rgba(32,72,190,0.42)',    burst: null },
  black:    { label: 'Trans black',   tint: 'rgba(14,14,20,0.50)',     burst: '8,8,10' },
};

const PREVIEW_W = 900, PREVIEW_H = 1500;
const BODY_OFFSET_Y = 560;

const $ = (id) => document.getElementById(id);
const els = {};

/* ================= boot ================= */

window.addEventListener('DOMContentLoaded', () => {
  ['woodCanvas', 'previewCanvas', 'woodFile', 'guitarFile', 'zoom', 'rotTex', 'gloss',
   'snapshots', 'maskModal', 'maskCanvas', 'tolerance', 'previewWrap', 'emptyHint']
    .forEach((id) => { els[id] = $(id); });

  els.previewCanvas.width = PREVIEW_W;
  els.previewCanvas.height = PREVIEW_H;

  bindControls();
  bindWoodCanvas();
  bindPreviewDrag();

  loadDemoWood();
});

/* ================= wood loading ================= */

function loadDemoWood() {
  state.woodOriginal = null;
  state.woodQuarterTurns = 0;
  state.wood = makeDemoWood(1600, 900);
  resetSelection();
  drawWoodCanvas();
  renderPreview();
}

function setWoodImage(img) {
  state.woodOriginal = img;
  state.woodQuarterTurns = 0;
  rebuildOrientedWood();
  resetSelection();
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

function resetSelection() {
  const w = state.wood.width, h = state.wood.height;
  state.sel = { cx: w / 2, cy: h / 2, w: w * 0.42, h: h * 0.62, angle: 0 };
  state.tex = { scale: 1, rot: 0, dx: 0, dy: 0 };
  syncTexSliders();
}

/* ---------- procedural demo wood (zebrano-ish oak plank) ---------- */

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
  base.addColorStop(0, '#d9bb8c');
  base.addColorStop(0.5, '#d3b07a');
  base.addColorStop(1, '#c9a670');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // fine grain lines
  for (let y = -10; y < h + 10; y += 3 + rnd() * 5) {
    const amp = 2 + rnd() * 7;
    const per = 180 + rnd() * 420;
    const phase = rnd() * Math.PI * 2;
    const alpha = 0.05 + rnd() * 0.16;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 14) {
      const yy = y + Math.sin(x / per + phase) * amp + Math.sin(x / 47 + phase * 2) * 1.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.strokeStyle = `rgba(124,90,48,${alpha})`;
    ctx.lineWidth = 0.8 + rnd() * 1.8;
    ctx.stroke();
  }

  // darker mineral streaks in a band across the middle
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const bx = w * (0.08 + rnd() * 0.8);
    const by = h * (0.3 + rnd() * 0.4);
    const bw = 30 + rnd() * 220;
    const bh = 8 + rnd() * 42;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate((rnd() - 0.5) * 0.25);
    ctx.beginPath();
    const steps = 14;
    for (let s = 0; s <= steps; s++) {
      const a = (s / steps) * Math.PI * 2;
      const rx = (bw / 2) * (0.75 + 0.35 * Math.sin(a * 3 + rnd() * 6));
      const ry = (bh / 2) * (0.7 + 0.4 * Math.cos(a * 2 + rnd() * 6));
      const px = Math.cos(a) * rx, py = Math.sin(a) * ry;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(58,36,20,${0.25 + rnd() * 0.45})`;
    ctx.filter = 'blur(1.5px)';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // a couple of knots
  for (let i = 0; i < 3; i++) {
    const kx = w * (0.15 + rnd() * 0.7), ky = h * (0.2 + rnd() * 0.6);
    for (let r = 26; r > 3; r -= 4) {
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 1.5, r, 0.3, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(80,52,26,${0.1 + (26 - r) * 0.012})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  return c;
}

/* ================= wood canvas + selection widget ================= */

const woodView = { k: 1 }; // display scale

function drawWoodCanvas() {
  const cv = els.woodCanvas;
  const wood = state.wood;
  const maxW = 640, maxH = 480;
  const k = Math.min(maxW / wood.width, maxH / wood.height);
  woodView.k = k;
  cv.width = Math.round(wood.width * k);
  cv.height = Math.round(wood.height * k);
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.drawImage(wood, 0, 0, cv.width, cv.height);

  // dim outside the selection
  const s = state.sel;
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,16,0.55)';
  ctx.beginPath();
  ctx.rect(0, 0, cv.width, cv.height);
  selPath(ctx, s, k);
  ctx.fill('evenodd');
  ctx.restore();

  // selection outline + handles
  ctx.save();
  ctx.translate(s.cx * k, s.cy * k);
  ctx.rotate(s.angle);
  const hw = (s.w * k) / 2, hh = (s.h * k) / 2;
  ctx.strokeStyle = '#5ec26a';
  ctx.lineWidth = 2;
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // center seam hint for bookmatch layouts
  if (state.layout !== 'one') {
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(94,194,106,0.6)';
    ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(0, hh); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = '#5ec26a';
  for (const [hx, hy] of [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]]) {
    ctx.fillRect(hx - 6, hy - 6, 12, 12);
  }
  // rotate handle
  ctx.beginPath(); ctx.moveTo(0, -hh); ctx.lineTo(0, -hh - 26); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -hh - 32, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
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
  let mode = null, start = null, startSel = null, corner = 0;

  function toLocal(e) {
    const r = cv.getBoundingClientRect();
    const x = (e.clientX - r.left) * (cv.width / r.width) / woodView.k;
    const y = (e.clientY - r.top) * (cv.height / r.height) / woodView.k;
    return { x, y };
  }
  function toSel(p) {
    const s = state.sel;
    const dx = p.x - s.cx, dy = p.y - s.cy;
    const cos = Math.cos(-s.angle), sin = Math.sin(-s.angle);
    return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
  }

  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    const p = toLocal(e);
    const s = state.sel;
    const l = toSel(p);
    const hw = s.w / 2, hh = s.h / 2;
    const grab = 16 / woodView.k;

    const rotDist = Math.hypot(l.x, l.y + hh + 32 / woodView.k);
    if (rotDist < grab) { mode = 'rotate'; }
    else {
      const corners = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
      corner = corners.findIndex(([x, y]) => Math.hypot(l.x - x, l.y - y) < grab);
      if (corner >= 0) mode = 'resize';
      else if (Math.abs(l.x) < hw && Math.abs(l.y) < hh) mode = 'move';
      else mode = null;
    }
    start = p;
    startSel = { ...s };
  });

  cv.addEventListener('pointermove', (e) => {
    if (!mode) return;
    const p = toLocal(e);
    const s = state.sel;
    if (mode === 'move') {
      s.cx = clamp(startSel.cx + (p.x - start.x), 0, state.wood.width);
      s.cy = clamp(startSel.cy + (p.y - start.y), 0, state.wood.height);
    } else if (mode === 'rotate') {
      const a0 = Math.atan2(start.y - startSel.cy, start.x - startSel.cx);
      const a1 = Math.atan2(p.y - startSel.cy, p.x - startSel.cx);
      s.angle = startSel.angle + (a1 - a0);
    } else if (mode === 'resize') {
      // opposite corner stays fixed
      const cos = Math.cos(startSel.angle), sin = Math.sin(startSel.angle);
      const signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]][corner];
      const ox = startSel.cx - signs[0] * (startSel.w / 2) * cos + signs[1] * (startSel.h / 2) * sin;
      const oy = startSel.cy - signs[0] * (startSel.w / 2) * sin - signs[1] * (startSel.h / 2) * cos;
      const dx = p.x - ox, dy = p.y - oy;
      const lx = dx * cos + dy * sin;
      const ly = -dx * sin + dy * cos;
      s.w = Math.max(24, Math.abs(lx));
      s.h = Math.max(24, Math.abs(ly));
      s.cx = ox + (lx / 2) * cos - (ly / 2) * sin;
      s.cy = oy + (lx / 2) * sin + (ly / 2) * cos;
    }
    drawWoodCanvas();
    renderPreviewThrottled();
  });

  const up = () => { mode = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
}

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

/* ================= plank building ================= */

function selectionCanvas() {
  const { cx, cy, w, h, angle } = state.sel;
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w));
  c.height = Math.max(2, Math.round(h));
  const ctx = c.getContext('2d');
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(-angle);
  ctx.drawImage(state.wood, -cx, -cy);
  return c;
}

function drawCover(ctx, img, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, (-img.width * s) / 2, (-img.height * s) / 2, img.width * s, img.height * s);
}

function buildPlank() {
  const sel = selectionCanvas();
  const PW = 1000, PH = 1400;
  const plank = document.createElement('canvas');
  plank.width = PW; plank.height = PH;
  const ctx = plank.getContext('2d');

  const pieces = {
    one:   [{ x: 0, y: 0, w: PW, h: PH, fx: 1, fy: 1 }],
    book2: [{ x: 0, y: 0, w: PW / 2, h: PH, fx: 1, fy: 1 },
            { x: PW / 2, y: 0, w: PW / 2, h: PH, fx: -1, fy: 1 }],
    slip2: [{ x: 0, y: 0, w: PW / 2, h: PH, fx: 1, fy: 1 },
            { x: PW / 2, y: 0, w: PW / 2, h: PH, fx: 1, fy: 1 }],
    book4: [{ x: 0, y: 0, w: PW / 2, h: PH / 2, fx: 1, fy: 1 },
            { x: PW / 2, y: 0, w: PW / 2, h: PH / 2, fx: -1, fy: 1 },
            { x: 0, y: PH / 2, w: PW / 2, h: PH / 2, fx: 1, fy: -1 },
            { x: PW / 2, y: PH / 2, w: PW / 2, h: PH / 2, fx: -1, fy: -1 }],
  }[state.layout];

  for (const p of pieces) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, p.y, p.w, p.h);
    ctx.clip();
    ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
    ctx.scale(p.fx, p.fy);
    drawCover(ctx, sel, p.w, p.h);
    ctx.restore();
  }

  // seam lines
  ctx.strokeStyle = 'rgba(20,12,6,0.30)';
  ctx.lineWidth = 2;
  if (state.layout !== 'one') {
    ctx.beginPath(); ctx.moveTo(PW / 2, 0); ctx.lineTo(PW / 2, PH); ctx.stroke();
  }
  if (state.layout === 'book4') {
    ctx.beginPath(); ctx.moveTo(0, PH / 2); ctx.lineTo(PW, PH / 2); ctx.stroke();
  }
  return plank;
}

/* ================= preview rendering ================= */

let renderQueued = false;
function renderPreviewThrottled() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; renderPreview(); });
}

function renderPreview() {
  const cv = els.previewCanvas;
  const ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, cv.width, cv.height);

  // stage background
  const bg = ctx.createLinearGradient(0, 0, 0, cv.height);
  bg.addColorStop(0, shade(state.bg, 1.25));
  bg.addColorStop(1, shade(state.bg, 0.75));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, cv.width, cv.height);

  if (state.model === 'custom' && !state.customMask) {
    els.emptyHint.style.display = 'grid';
    return;
  }
  els.emptyHint.style.display = 'none';

  const plank = buildPlank();
  if (state.model === 'custom') renderCustom(ctx, plank);
  else renderModel(ctx, plank);
}

function renderModel(ctx, plank) {
  const m = MODELS[state.model];
  const path = new Path2D(m.path);
  const bb = m.bbox;
  const offX = PREVIEW_W / 2 - (bb.x + bb.w / 2);
  const offY = BODY_OFFSET_Y;

  ctx.save();
  ctx.translate(offX, offY);

  // drop shadow + dark base
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 16;
  ctx.fillStyle = '#1a130c';
  ctx.fill(path);
  ctx.restore();

  // wood + finish, clipped to the body
  ctx.save();
  ctx.clip(path);
  drawTexture(ctx, plank, bb);
  applyFinish(ctx, bb, path);
  ctx.restore();

  // outline
  ctx.strokeStyle = 'rgba(18,12,8,0.9)';
  ctx.lineWidth = 3;
  ctx.stroke(path);

  // overlays
  if (state.show.guard && m.guard) {
    const guard = new Path2D(m.guard);
    ctx.save();
    ctx.fillStyle = m.guardColor;
    ctx.shadowColor = 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 3;
    ctx.fill(guard);
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke(guard);
  }
  if (state.show.hardware) HARDWARE[state.model](ctx);
  if (state.show.neck) {
    drawNeck(ctx, state.model);
    if (state.show.hardware) drawStrings(ctx, state.model);
  }
  ctx.restore();
}

function drawTexture(ctx, plank, bb) {
  const t = state.tex;
  ctx.save();
  ctx.translate(bb.x + bb.w / 2 + t.dx, bb.y + bb.h / 2 + t.dy);
  ctx.rotate(t.rot);
  const s = Math.max(bb.w / plank.width, bb.h / plank.height) * 1.25 * t.scale;
  ctx.drawImage(plank, (-plank.width * s) / 2, (-plank.height * s) / 2,
    plank.width * s, plank.height * s);
  ctx.restore();
}

function applyFinish(ctx, bb, path) {
  const f = FINISHES[state.finish];
  const cx = bb.x + bb.w / 2, cy = bb.y + bb.h / 2;

  if (f.tint) {
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = f.tint;
    ctx.fillRect(bb.x - 60, bb.y - 60, bb.w + 120, bb.h + 120);
    ctx.restore();
  }
  if (f.burst) {
    // elliptical burst that follows the body proportions
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, bb.h / bb.w);
    const inner = bb.w * 0.24;
    const outer = bb.w * 0.62;
    const g = ctx.createRadialGradient(0, 0, inner, 0, 0, outer);
    g.addColorStop(0, `rgba(${f.burst},0)`);
    g.addColorStop(0.45, `rgba(${f.burst},0.10)`);
    g.addColorStop(0.72, `rgba(${f.burst},0.55)`);
    g.addColorStop(0.9, `rgba(${f.burst},0.85)`);
    g.addColorStop(1, `rgba(${f.burst},0.97)`);
    ctx.fillStyle = g;
    ctx.fillRect(-bb.w, -bb.h * 1.4, bb.w * 2, bb.h * 2.8);
    ctx.restore();
  }

  // edge shading for depth
  if (path) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.28)';
    ctx.lineWidth = 22;
    ctx.filter = 'blur(6px)';
    ctx.stroke(path);
    ctx.restore();
  }

  // gloss
  const gl = state.gloss / 100;
  if (gl > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const g = ctx.createLinearGradient(bb.x, bb.y, bb.x + bb.w, bb.y + bb.h * 0.9);
    g.addColorStop(0, `rgba(255,255,255,${0.22 * gl})`);
    g.addColorStop(0.28, `rgba(255,255,255,${0.05 * gl})`);
    g.addColorStop(0.45, `rgba(255,255,255,${0.30 * gl})`);
    g.addColorStop(0.55, `rgba(255,255,255,${0.06 * gl})`);
    g.addColorStop(1, `rgba(255,255,255,${0.14 * gl})`);
    ctx.fillStyle = g;
    ctx.fillRect(bb.x - 60, bb.y - 60, bb.w + 120, bb.h + 120);
    ctx.restore();
  }
}

function renderCustom(ctx, plank) {
  const { mask } = state.customMask;
  const maxW = PREVIEW_W * 0.82, maxH = PREVIEW_H * 0.86;
  const k = Math.min(maxW / mask.width, maxH / mask.height);
  const dw = mask.width * k, dh = mask.height * k;
  const dx = (PREVIEW_W - dw) / 2, dy = (PREVIEW_H - dh) / 2;

  // compose wood-in-shape on an offscreen canvas
  const off = document.createElement('canvas');
  off.width = Math.round(dw); off.height = Math.round(dh);
  const octx = off.getContext('2d');
  const bb = { x: 0, y: 0, w: off.width, h: off.height };
  drawTexture(octx, plank, bb);
  applyFinish(octx, bb, null);
  octx.globalCompositeOperation = 'destination-in';
  octx.drawImage(mask, 0, 0, off.width, off.height);

  // outline halo
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 30;
  ctx.shadowOffsetY = 14;
  ctx.drawImage(off, dx, dy);
  ctx.restore();
}

/* ================= custom shape extraction ================= */

let maskWork = null; // {source canvas, imgData, w, h}

function openMaskModal(img) {
  const maxSide = 640;
  const k = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(2, Math.round(img.naturalWidth * k));
  const h = Math.max(2, Math.round(img.naturalHeight * k));
  const src = document.createElement('canvas');
  src.width = w; src.height = h;
  src.getContext('2d').drawImage(img, 0, 0, w, h);
  maskWork = { src, w, h };
  els.maskModal.style.display = 'flex';
  runExtraction();
}

function runExtraction() {
  if (!maskWork) return;
  const { src, w, h } = maskWork;
  const tol = Number(els.tolerance.value);
  const data = src.getContext('2d').getImageData(0, 0, w, h).data;

  // average border color
  let br = 0, bg = 0, bb = 0, n = 0;
  const addPx = (i) => { br += data[i]; bg += data[i + 1]; bb += data[i + 2]; n++; };
  for (let x = 0; x < w; x++) { addPx(x * 4); addPx(((h - 1) * w + x) * 4); }
  for (let y = 0; y < h; y++) { addPx(y * w * 4); addPx((y * w + w - 1) * 4); }
  br /= n; bg /= n; bb /= n;

  const isBgColor = (i) => {
    const dr = data[i] - br, dg = data[i + 1] - bg, db = data[i + 2] - bb;
    return dr * dr + dg * dg + db * db < tol * tol;
  };

  // flood fill background from borders
  const bgMask = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let qh = 0, qt = 0;
  const push = (p) => {
    if (!bgMask[p] && isBgColor(p * 4)) { bgMask[p] = 1; queue[qt++] = p; }
  };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (qh < qt) {
    const p = queue[qh++];
    const x = p % w, y = (p / w) | 0;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (y > 0) push(p - w);
    if (y < h - 1) push(p + w);
  }

  // keep the largest non-background component
  const comp = new Int32Array(w * h).fill(-1);
  let best = -1, bestSize = 0, cid = 0;
  for (let p0 = 0; p0 < w * h; p0++) {
    if (bgMask[p0] || comp[p0] >= 0) continue;
    let size = 0;
    qh = 0; qt = 0;
    queue[qt++] = p0; comp[p0] = cid;
    while (qh < qt) {
      const p = queue[qh++];
      size++;
      const x = p % w, y = (p / w) | 0;
      for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1]) {
        if (q >= 0 && !bgMask[q] && comp[q] < 0) { comp[q] = cid; queue[qt++] = q; }
      }
    }
    if (size > bestSize) { bestSize = size; best = cid; }
    cid++;
  }

  // build mask canvas
  const mask = document.createElement('canvas');
  mask.width = w; mask.height = h;
  const mctx = mask.getContext('2d');
  const mdata = mctx.createImageData(w, h);
  for (let p = 0; p < w * h; p++) {
    if (!bgMask[p] && comp[p] === best) {
      mdata.data[p * 4] = 255; mdata.data[p * 4 + 1] = 255;
      mdata.data[p * 4 + 2] = 255; mdata.data[p * 4 + 3] = 255;
    }
  }
  mctx.putImageData(mdata, 0, 0);
  maskWork.mask = mask;
  maskWork.coverage = bestSize / (w * h);

  // preview: dimmed photo + green silhouette
  const cv = els.maskCanvas;
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  ctx.globalAlpha = 0.35;
  ctx.drawImage(src, 0, 0);
  ctx.globalAlpha = 1;
  const tint = document.createElement('canvas');
  tint.width = w; tint.height = h;
  const tctx = tint.getContext('2d');
  tctx.drawImage(mask, 0, 0);
  tctx.globalCompositeOperation = 'source-in';
  tctx.fillStyle = 'rgba(94,194,106,0.85)';
  tctx.fillRect(0, 0, w, h);
  ctx.drawImage(tint, 0, 0);
}

function acceptMask() {
  if (!maskWork || !maskWork.mask) return;
  // crop mask to its bounding box (with a small margin)
  const { mask, w, h } = maskWork;
  const d = mask.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 0) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 <= x0 || y1 <= y0) { closeMaskModal(); return; }
  const pad = 4;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const c = document.createElement('canvas');
  c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
  const cctx = c.getContext('2d');
  cctx.filter = 'blur(0.6px)'; // slight feather
  cctx.drawImage(mask, -x0, -y0);
  state.customMask = { mask: c };
  state.model = 'custom';
  syncModelButtons();
  closeMaskModal();
  renderPreview();
}

function closeMaskModal() {
  els.maskModal.style.display = 'none';
}

/* ================= UI bindings ================= */

function bindControls() {
  $('btnUpload').addEventListener('click', () => els.woodFile.click());
  $('btnDemo').addEventListener('click', loadDemoWood);
  els.woodFile.addEventListener('change', (e) => fileToImage(e.target.files[0], setWoodImage));

  $('btnRotL').addEventListener('click', () => rotatePhoto(-1));
  $('btnRotR').addEventListener('click', () => rotatePhoto(1));

  document.querySelectorAll('[data-layout]').forEach((b) =>
    b.addEventListener('click', () => {
      state.layout = b.dataset.layout;
      document.querySelectorAll('[data-layout]').forEach((x) => x.classList.toggle('active', x === b));
      drawWoodCanvas();
      renderPreview();
    }));

  document.querySelectorAll('[data-model]').forEach((b) =>
    b.addEventListener('click', () => {
      const model = b.dataset.model;
      if (model === 'custom' && !state.customMask) { els.guitarFile.click(); return; }
      state.model = model;
      syncModelButtons();
      renderPreview();
    }));
  $('btnGuitarPhoto').addEventListener('click', () => els.guitarFile.click());
  els.guitarFile.addEventListener('change', (e) => fileToImage(e.target.files[0], openMaskModal));

  els.zoom.addEventListener('input', () => { state.tex.scale = Number(els.zoom.value); renderPreviewThrottled(); });
  els.rotTex.addEventListener('input', () => { state.tex.rot = Number(els.rotTex.value) * Math.PI / 180; renderPreviewThrottled(); });
  $('btnResetTex').addEventListener('click', () => {
    state.tex = { scale: 1, rot: 0, dx: 0, dy: 0 };
    syncTexSliders();
    renderPreview();
  });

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
  els.gloss.addEventListener('input', () => { state.gloss = Number(els.gloss.value); renderPreviewThrottled(); });

  for (const key of ['neck', 'guard', 'hardware']) {
    $('chk_' + key).addEventListener('change', (e) => { state.show[key] = e.target.checked; renderPreview(); });
  }
  document.querySelectorAll('[data-bg]').forEach((b) =>
    b.addEventListener('click', () => {
      state.bg = b.dataset.bg;
      document.querySelectorAll('[data-bg]').forEach((x) => x.classList.toggle('active', x === b));
      renderPreview();
    }));

  $('btnDownload').addEventListener('click', downloadPNG);
  $('btnSnapshot').addEventListener('click', addSnapshot);

  $('btnTolRerun').addEventListener('click', runExtraction);
  els.tolerance.addEventListener('change', runExtraction);
  $('btnMaskUse').addEventListener('click', acceptMask);
  $('btnMaskCancel').addEventListener('click', closeMaskModal);
}

function rotatePhoto(dir) {
  if (state.woodOriginal) {
    state.woodQuarterTurns += dir;
    rebuildOrientedWood();
  } else {
    // demo wood: rotate the canvas itself
    const old = state.wood;
    const c = document.createElement('canvas');
    c.width = old.height; c.height = old.width;
    const ctx = c.getContext('2d');
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((Math.PI / 2) * dir);
    ctx.drawImage(old, -old.width / 2, -old.height / 2);
    state.wood = c;
  }
  resetSelection();
  drawWoodCanvas();
  renderPreview();
}

function syncModelButtons() {
  document.querySelectorAll('[data-model]').forEach((x) =>
    x.classList.toggle('active', x.dataset.model === state.model));
  const isCustom = state.model === 'custom';
  $('overlayRow').style.opacity = isCustom ? 0.4 : 1;
  $('overlayRow').style.pointerEvents = isCustom ? 'none' : 'auto';
}

function syncTexSliders() {
  if (els.zoom) {
    els.zoom.value = state.tex.scale;
    els.rotTex.value = Math.round(state.tex.rot * 180 / Math.PI);
  }
}

function bindPreviewDrag() {
  const cv = els.previewCanvas;
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    cv.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, dx: state.tex.dx, dy: state.tex.dy };
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const r = cv.getBoundingClientRect();
    const k = cv.width / r.width;
    state.tex.dx = drag.dx + (e.clientX - drag.x) * k;
    state.tex.dy = drag.dy + (e.clientY - drag.y) * k;
    renderPreviewThrottled();
  });
  const up = () => { drag = null; };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    const s = clamp(state.tex.scale * (e.deltaY < 0 ? 1.07 : 0.93), 0.4, 3);
    state.tex.scale = s;
    els.zoom.value = s;
    renderPreviewThrottled();
  }, { passive: false });
}

function fileToImage(file, cb) {
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(url); cb(img); };
  img.src = url;
}

/* ================= snapshots + download ================= */

const snapshots = [];

function currentLabel() {
  const model = state.model === 'custom' ? 'Custom' : MODELS[state.model].name;
  const layout = { one: '1-piece', book2: 'Bookmatch', slip2: 'Slip-match', book4: '4-piece' }[state.layout];
  return `${model} · ${layout} · ${FINISHES[state.finish].label}`;
}

function addSnapshot() {
  const url = els.previewCanvas.toDataURL('image/png');
  snapshots.push({ url, label: currentLabel() });
  renderSnapshots();
}

function renderSnapshots() {
  const box = els.snapshots;
  box.innerHTML = '';
  snapshots.forEach((s, i) => {
    const card = document.createElement('div');
    card.className = 'snap';
    const img = document.createElement('img');
    img.src = s.url;
    img.alt = s.label;
    const cap = document.createElement('div');
    cap.className = 'snapLabel';
    cap.textContent = s.label;
    const del = document.createElement('button');
    del.className = 'snapDel';
    del.textContent = '×';
    del.title = 'Remove';
    del.addEventListener('click', () => { snapshots.splice(i, 1); renderSnapshots(); });
    card.append(img, cap, del);
    box.appendChild(card);
  });
  $('compareSection').style.display = snapshots.length ? 'block' : 'none';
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
