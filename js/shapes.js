/* Guitar body shapes, pickguards and hardware drawing.
   All coordinates live in "body space": roughly 850 x 870 units,
   guitar viewed from the front, neck pointing up. */

const BODY_PATHS = {
  strat: `M 245 25
    C 268 42 285 78 295 118 C 305 155 332 175 370 180 C 392 183 415 183 437 178
    C 472 170 496 146 506 114 C 515 88 528 70 550 64 C 588 56 618 88 625 135
    C 632 185 615 235 590 272 C 568 305 566 340 592 375 C 640 435 670 520 665 612
    C 658 738 565 835 445 850 C 325 863 195 800 152 686 C 118 596 128 496 175 428
    C 200 390 206 356 186 322 C 156 278 138 220 145 165 C 152 100 195 45 245 25 Z`,
  tele: `M 352 128
    C 300 108 235 112 188 158 C 138 208 122 285 133 355 C 141 415 148 468 143 540
    C 136 665 205 795 335 833 C 450 866 585 828 641 715 C 679 636 673 538 649 458
    C 630 390 627 330 641 270 C 656 202 640 128 585 98 C 562 86 545 92 538 108
    C 528 132 512 148 494 150 C 478 152 464 144 456 132 C 425 120 385 118 352 128 Z`,
  lp: `M 330 118
    C 265 95 205 115 172 165 C 138 215 132 290 152 352 C 167 403 170 445 160 494
    C 142 590 162 700 237 775 C 317 855 457 872 557 815 C 652 762 697 655 682 550
    C 670 470 632 415 620 360 C 610 310 620 255 602 205 C 582 148 540 105 495 115
    C 480 118 472 128 470 145 C 466 195 435 225 398 218 C 372 212 350 190 340 160
    C 337 145 334 128 330 118 Z`,
};

const GUARD_PATHS = {
  strat: `M 262 100
    C 240 135 232 185 238 235 C 241 268 236 296 226 320 C 232 352 250 372 280 388
    C 330 415 380 450 420 500 C 455 545 505 580 552 600 C 578 610 595 590 594 562
    C 592 530 585 495 578 462 C 572 425 570 400 578 372 C 560 338 558 310 580 278
    C 598 248 610 210 608 170 C 606 130 585 95 552 88 C 528 84 512 100 505 122
    C 494 152 470 172 440 180 C 415 186 390 186 368 182 C 330 176 305 155 295 122
    C 285 100 270 92 262 100 Z`,
  tele: `M 352 148
    C 310 138 262 142 228 164 C 194 188 178 228 176 272 C 174 326 184 376 181 428
    C 179 476 190 512 218 535 C 246 556 288 558 320 542 C 348 528 364 502 370 472
    C 408 420 426 332 434 252 C 438 212 440 182 440 166 C 412 152 382 148 352 148 Z`,
  lp: `M 462 355
    C 515 345 575 365 615 410 C 640 440 650 485 640 520 C 605 550 555 560 512 545
    C 478 532 460 500 456 462 C 453 425 452 385 462 355 Z`,
};

const MODELS = {
  strat: {
    name: 'Stratocaster',
    path: BODY_PATHS.strat,
    guard: GUARD_PATHS.strat,
    guardColor: '#efece4',
    bbox: { x: 118, y: 20, w: 549, h: 843 },
    pocket: { x: 402, y: 180, w: 88 },
    neckStyle: 'fender',
    strings: { x: 430, y: 522, spread: 66 },
  },
  tele: {
    name: 'Telecaster',
    path: BODY_PATHS.tele,
    guard: GUARD_PATHS.tele,
    guardColor: '#f4f1ea',
    bbox: { x: 122, y: 86, w: 549, h: 764 },
    pocket: { x: 402, y: 150, w: 86 },
    neckStyle: 'fender',
    strings: { x: 415, y: 492, spread: 62 },
  },
  lp: {
    name: 'Les Paul',
    path: BODY_PATHS.lp,
    guard: GUARD_PATHS.lp,
    guardColor: '#efe6cf',
    bbox: { x: 132, y: 95, w: 553, h: 762 },
    pocket: { x: 398, y: 222, w: 92 },
    neckStyle: 'gibson',
    strings: { x: 412, y: 505, spread: 62 },
  },
};

/* ---------- small drawing helpers ---------- */

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
}

function fillRR(ctx, cx, cy, w, h, r, fill, stroke, angle) {
  ctx.save();
  ctx.translate(cx, cy);
  if (angle) ctx.rotate(angle);
  rr(ctx, -w / 2, -h / 2, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  ctx.restore();
}

function knob(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color || '#e7e3d8';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.28, y - r * 0.28, r * 0.32, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fill();
}

function singleCoil(ctx, cx, cy, angle) {
  fillRR(ctx, cx, cy, 130, 34, 16, '#f3f1ea', 'rgba(0,0,0,0.35)', angle);
  ctx.save();
  ctx.translate(cx, cy);
  if (angle) ctx.rotate(angle);
  ctx.fillStyle = '#8b8f96';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(-50 + i * 20, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function humbucker(ctx, cx, cy) {
  fillRR(ctx, cx, cy, 162, 78, 8, '#e9dfc4', 'rgba(0,0,0,0.35)', 0);
  fillRR(ctx, cx, cy, 140, 60, 5, '#b9bdc4', 'rgba(0,0,0,0.4)', 0);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 66, cy); ctx.lineTo(cx + 66, cy);
  ctx.stroke();
  ctx.fillStyle = '#6d7178';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.arc(cx - 55 + i * 22, cy - 14, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ---------- per-model hardware ---------- */

function drawHardwareStrat(ctx) {
  singleCoil(ctx, 402, 250, 0);
  singleCoil(ctx, 412, 345, 0);
  singleCoil(ctx, 426, 448, -0.17);
  // tremolo bridge
  fillRR(ctx, 430, 528, 172, 56, 8, '#c9ccd2', 'rgba(0,0,0,0.4)', 0);
  ctx.fillStyle = '#9aa0a8';
  for (let i = 0; i < 6; i++) fillRR(ctx, 380 + i * 20, 516, 14, 22, 3, '#a7adb5', null, 0);
  knob(ctx, 560, 472, 20);
  knob(ctx, 578, 528, 20);
  knob(ctx, 592, 584, 20);
  // selector
  ctx.save();
  ctx.translate(492, 505); ctx.rotate(-0.5);
  ctx.fillStyle = '#efece4'; ctx.fillRect(-6, -26, 12, 52);
  ctx.fillStyle = '#404349'; ctx.fillRect(-3, -44, 6, 26);
  ctx.restore();
}

function drawHardwareTele(ctx) {
  fillRR(ctx, 400, 245, 112, 36, 18, '#c9ccd2', 'rgba(0,0,0,0.4)', 0);
  // bridge ashtray plate
  fillRR(ctx, 415, 462, 178, 138, 14, '#b9bdc4', 'rgba(0,0,0,0.45)', 0);
  fillRR(ctx, 415, 424, 122, 30, 14, '#26262a', 'rgba(0,0,0,0.5)', -0.06);
  ctx.fillStyle = '#8b8f96';
  for (let i = 0; i < 3; i++) fillRR(ctx, 375 + i * 40, 486, 30, 18, 4, '#a7adb5', 'rgba(0,0,0,0.3)', 0);
  // control plate
  fillRR(ctx, 562, 488, 56, 184, 26, '#c9ccd2', 'rgba(0,0,0,0.4)', 0);
  knob(ctx, 562, 442, 17, '#b9bdc4');
  knob(ctx, 562, 532, 17, '#b9bdc4');
  ctx.fillStyle = '#404349'; ctx.fillRect(556, 570, 12, 30);
}

function drawHardwareLP(ctx) {
  humbucker(ctx, 412, 298);
  humbucker(ctx, 412, 428);
  // tune-o-matic + stopbar
  fillRR(ctx, 412, 505, 152, 24, 8, '#b9bdc4', 'rgba(0,0,0,0.45)', 0);
  fillRR(ctx, 412, 552, 128, 20, 9, '#a7adb5', 'rgba(0,0,0,0.45)', 0);
  knob(ctx, 545, 468, 19, '#d9b45a');
  knob(ctx, 592, 520, 19, '#d9b45a');
  knob(ctx, 515, 532, 19, '#d9b45a');
  knob(ctx, 562, 585, 19, '#d9b45a');
  // toggle switch
  ctx.beginPath(); ctx.arc(252, 222, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#e9dfc4'; ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(252, 222, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#caa24a'; ctx.fill();
}

const HARDWARE = { strat: drawHardwareStrat, tele: drawHardwareTele, lp: drawHardwareLP };

/* ---------- neck + headstock ---------- */

function drawNeck(ctx, model) {
  const m = MODELS[model];
  const px = m.pocket.x, py = m.pocket.y + 14, w = m.pocket.w;
  const nutY = py - 545;
  const nutW = w * 0.78;

  // fretboard
  ctx.beginPath();
  ctx.moveTo(px - w / 2, py);
  ctx.lineTo(px - nutW / 2, nutY);
  ctx.lineTo(px + nutW / 2, nutY);
  ctx.lineTo(px + w / 2, py);
  ctx.closePath();
  ctx.fillStyle = '#4b3220';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // frets (geometric spacing)
  const L = (py - nutY) / (1 - Math.pow(2, -19 / 12));
  ctx.strokeStyle = '#cfd2d6';
  ctx.lineWidth = 2.5;
  const dots = [3, 5, 7, 9, 15, 17, 19];
  let prevY = nutY;
  for (let n = 1; n <= 22; n++) {
    const y = nutY + L * (1 - Math.pow(2, -n / 12));
    if (y > py - 4) break;
    const t = (y - nutY) / (py - nutY);
    const hw = (nutW / 2) * (1 - t) + (w / 2) * t;
    ctx.beginPath();
    ctx.moveTo(px - hw, y);
    ctx.lineTo(px + hw, y);
    ctx.stroke();
    const midY = (prevY + y) / 2;
    if (dots.includes(n)) {
      ctx.beginPath(); ctx.arc(px, midY, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#e8e2d2'; ctx.fill();
    } else if (n === 12) {
      ctx.fillStyle = '#e8e2d2';
      ctx.beginPath(); ctx.arc(px - 14, midY, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px + 14, midY, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    prevY = y;
  }

  // nut
  ctx.fillStyle = '#f0e8d2';
  ctx.fillRect(px - nutW / 2 - 1, nutY - 9, nutW + 2, 9);

  // headstock
  if (m.neckStyle === 'fender') {
    ctx.beginPath();
    ctx.moveTo(px - nutW / 2, nutY - 9);
    ctx.lineTo(px - nutW / 2 - 3, nutY - 128);
    ctx.bezierCurveTo(px - nutW / 2 - 2, nutY - 160, px - 6, nutY - 172, px + 22, nutY - 158);
    ctx.bezierCurveTo(px + 48, nutY - 146, px + nutW / 2 + 46, nutY - 130, px + nutW / 2 + 50, nutY - 96);
    ctx.bezierCurveTo(px + nutW / 2 + 52, nutY - 70, px + nutW / 2 + 30, nutY - 55, px + nutW / 2 + 18, nutY - 38);
    ctx.bezierCurveTo(px + nutW / 2 + 8, nutY - 24, px + nutW / 2 + 2, nutY - 12, px + nutW / 2, nutY - 9);
    ctx.closePath();
    ctx.fillStyle = '#cfa66a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#9aa0a8';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(px - nutW / 2 + 12, nutY - 22 - i * 19, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(px - nutW / 2, nutY - 9);
    ctx.bezierCurveTo(px - nutW / 2 - 24, nutY - 30, px - nutW / 2 - 30, nutY - 50, px - nutW / 2 - 26, nutY - 90);
    ctx.bezierCurveTo(px - nutW / 2 - 23, nutY - 130, px - 30, nutY - 152, px, nutY - 152);
    ctx.bezierCurveTo(px + 30, nutY - 152, px + nutW / 2 + 23, nutY - 130, px + nutW / 2 + 26, nutY - 90);
    ctx.bezierCurveTo(px + nutW / 2 + 30, nutY - 50, px + nutW / 2 + 24, nutY - 30, px + nutW / 2, nutY - 9);
    ctx.closePath();
    ctx.fillStyle = '#241a12';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#c8b078';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(px - nutW / 2 - 8, nutY - 38 - i * 36, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px + nutW / 2 + 8, nutY - 38 - i * 36, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStrings(ctx, model) {
  const m = MODELS[model];
  const py = m.pocket.y + 14;
  const nutY = py - 545 - 4;
  const nutSpread = m.pocket.w * 0.78 * 0.7;
  const a = m.strings;
  for (let i = 0; i < 6; i++) {
    const xb = a.x - a.spread / 2 + (a.spread / 5) * i;
    const xn = m.pocket.x - nutSpread / 2 + (nutSpread / 5) * i;
    ctx.beginPath();
    ctx.moveTo(xb, a.y);
    ctx.lineTo(xn, nutY);
    ctx.strokeStyle = 'rgba(228,230,234,0.8)';
    ctx.lineWidth = 2.2 - i * 0.18;
    ctx.stroke();
  }
}
