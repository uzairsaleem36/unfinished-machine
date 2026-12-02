import { Board, Piece, Vec, vsum, makePiece, CATALOG, DX, DY, opp, teethOnSide, isGearLike } from './sim';

// ------------------------------------------------------------------ palette
export const BR = ['#f6dc96', '#cfa04e', '#80561f', '#3e2a12'];
export const CU = ['#f3a679', '#c4693a', '#7b3a1b', '#3a1a0c'];
export const ST = ['#b4bfcd', '#6f7a8a', '#3a4352', '#1a202a'];
const ECOL: [number, number, number][] = [[70, 215, 255], [255, 140, 40], [255, 240, 160]];
export function ecol(v: Vec, a = 1): string {
  const t = vsum(v);
  if (t < 1) return `rgba(120,150,170,${a})`;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < 3; i++) { r += ECOL[i][0] * v[i] / t; g += ECOL[i][1] * v[i] / t; b += ECOL[i][2] * v[i] / t; }
  return `rgba(${r | 0},${g | 0},${b | 0},${a})`;
}
export const typeColor = (n: number, a = 1) => { if (n < 0) return `rgba(230,230,240,${a})`; const c = ECOL[n]; return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };
const rgbOf = (v: Vec): [number, number, number] => {
  const t = vsum(v); if (t < 1) return [120, 150, 170];
  let r = 0, g = 0, b = 0; for (let i = 0; i < 3; i++) { r += ECOL[i][0] * v[i] / t; g += ECOL[i][1] * v[i] / t; b += ECOL[i][2] * v[i] / t; }
  return [r | 0, g | 0, b | 0];
};

// ------------------------------------------------------------------ helpers
type Ctx = CanvasRenderingContext2D;
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
}
function vg(c: Ctx, y0: number, y1: number, cols: string[]) {
  const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((col, i) => g.addColorStop(i / (cols.length - 1), col)); return g;
}
function txt(c: Ctx, s: string, x: number, y: number, size: number, color: string, stroke = 'rgba(0,0,0,0.7)', align: CanvasTextAlign = 'center') {
  c.save(); c.translate(x, y); const k = size / 32; c.scale(k, k);
  c.font = 'bold 32px "Courier New", monospace'; c.textAlign = align; c.textBaseline = 'middle';
  if (stroke) { c.lineWidth = 6; c.strokeStyle = stroke; c.lineJoin = 'round'; c.strokeText(s, 0, 0); }
  c.fillStyle = color; c.fillText(s, 0, 0); c.restore();
}
const glowCache = new Map<string, HTMLCanvasElement>();
function glowSprite(rgb: [number, number, number]) {
  const key = rgb.join(','); let s = glowCache.get(key);
  if (!s) {
    s = document.createElement('canvas'); s.width = s.height = 64; const g = s.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${key},1)`); gr.addColorStop(0.25, `rgba(${key},0.55)`); gr.addColorStop(1, `rgba(${key},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); glowCache.set(key, s);
  }
  return s;
}
export function glow(c: Ctx, x: number, y: number, r: number, rgb: [number, number, number], a = 1) {
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.max(0, Math.min(1, a));
  c.drawImage(glowSprite(rgb), x - r, y - r, r * 2, r * 2); c.restore();
}
function gearPath(c: Ctx, teeth: number, r: number, depth: number) {
  const step = Math.PI * 2 / teeth; c.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts: [number, number][] = [[-0.27, r - depth], [-0.13, r], [0.13, r], [0.27, r - depth]];
    pts.forEach(([da, rad], j) => { const an = a + da * step * 1.8; const x = Math.cos(an) * rad, y = Math.sin(an) * rad; if (i === 0 && j === 0) c.moveTo(x, y); else c.lineTo(x, y); });
  }
  c.closePath();
}
function gearBody(c: Ctx, teeth: number, r: number, ang: number, pal: string[], holes = true) {
  c.save(); c.rotate(ang);
  gearPath(c, teeth, r, 0.07);
  const g = c.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.05);
  g.addColorStop(0, pal[0]); g.addColorStop(0.55, pal[1]); g.addColorStop(1, pal[2]);
  c.fillStyle = g; c.fill(); c.lineWidth = 0.022; c.strokeStyle = pal[3]; c.stroke();
  c.beginPath(); c.arc(0, 0, r * 0.74, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,0.28)'; c.lineWidth = 0.016; c.stroke();
  if (holes && r > 0.3) {
    const n = teeth >= 14 ? 6 : 5;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; c.beginPath(); c.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.13, 0, Math.PI * 2); c.fillStyle = 'rgba(8,10,14,0.85)'; c.fill(); }
  }
  c.beginPath(); c.arc(0, 0, r * 0.22, 0, Math.PI * 2); c.fillStyle = vg(c, -r * 0.2, r * 0.2, [ST[0], ST[2]]); c.fill(); c.strokeStyle = pal[3]; c.lineWidth = 0.02; c.stroke();
  c.beginPath(); c.arc(0, 0, r * 0.07, 0, Math.PI * 2); c.fillStyle = '#10141a'; c.fill();
  c.restore();
}
const palFor = (teeth: number) => (teeth <= 8 ? CU : teeth <= 12 ? BR : ST);
const radFor = (teeth: number) => (teeth <= 8 ? 0.31 : teeth <= 12 ? 0.41 : 0.49);

function pipeStroke(c: Ctx, path: () => void, w = 0.3) {
  path(); c.lineCap = 'butt'; c.lineJoin = 'round';
  c.lineWidth = w + 0.06; c.strokeStyle = '#150f0b'; c.stroke();
  path(); c.lineWidth = w; c.strokeStyle = CU[2]; c.stroke();
  path(); c.lineWidth = w * 0.72; c.strokeStyle = CU[1]; c.stroke();
  c.save(); c.translate(-0.012, -0.018); path(); c.lineWidth = w * 0.22; c.strokeStyle = 'rgba(255,214,170,0.55)'; c.stroke(); c.restore();
}
function energyCore(c: Ctx, path: () => void, v: Vec, amt: number, t: number, w = 0.12) {
  if (amt < 0.04) return;
  const rgb = rgbOf(v); const col = `rgb(${rgb.join(',')})`;
  c.save(); c.lineCap = 'round';
  path(); c.lineWidth = w * 2.2; c.strokeStyle = `rgba(${rgb.join(',')},${0.22 * amt})`; c.stroke();
  path(); c.lineWidth = w; c.strokeStyle = `rgba(${rgb.join(',')},${0.5 * amt})`; c.stroke();
  c.setLineDash([0.09, 0.13]); c.lineDashOffset = -t * 0.55; path(); c.lineWidth = w * 0.6; c.strokeStyle = '#fff'; c.globalAlpha = Math.min(1, amt); c.stroke();
  c.setLineDash([]); c.globalAlpha = 1; c.strokeStyle = col; c.restore();
}
function flange(c: Ctx, x: number, y: number, vertical: boolean) {
  c.save(); c.translate(x, y); if (vertical) c.rotate(Math.PI / 2);
  rr(c, -0.035, -0.19, 0.07, 0.38, 0.02); c.fillStyle = vg(c, -0.19, 0.19, [BR[0], BR[2]]); c.fill(); c.strokeStyle = BR[3]; c.lineWidth = 0.012; c.stroke();
  c.restore();
}
const stub = (c: Ctx, x0: number, y0: number, x1: number, y1: number, w = 0.3) => pipeStroke(c, () => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); }, w);
const sideVec = (p: Piece, base: number): Vec => p.inp[(base + p.r) & 3];
const outVec = (p: Piece, base: number): Vec => p.out[(base + p.r) & 3];
const BASE_DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]];

export interface DrawEnv { t: number; running: boolean; known: Set<string>; ghost?: boolean; icon?: boolean }

// ------------------------------------------------------------------ piece drawing
export function drawPiece(c: Ctx, p: Piece, env: DrawEnv) {
  const t = env.t; const rot = p.vr * Math.PI / 2;
  c.save();
  const s = 1 + p.pop * 0.18; c.scale(s, s);
  if (!env.icon && env.running && p.t === 'gen' && p.on) c.translate(Math.sin(t * 70) * 0.004, Math.cos(t * 83) * 0.004);
  if (p.rt.jam) c.translate(Math.sin(t * 90) * 0.02, Math.cos(t * 77) * 0.02);
  if (p.shake > 0) c.translate(Math.sin(t * 80) * 0.02 * p.shake, 0);
  // soft shadow
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(0.025, 0.05, 0.4, 0.38, 0, 0, Math.PI * 2); c.fill();
  const isGear = isGearLike(p) && p.t !== 'gearC';
  if (!isGear && p.t !== 'gearC') c.rotate(rot);
  else if (p.t === 'gearC') c.rotate(rot);
  const amt = p.glow;
  switch (p.t) {
    case 'gen': {
      const v = p.a.v as Vec; const on = p.on && (env.running || env.icon);
      const rgb = rgbOf(v);
      stub(c, 0.2, 0, 0.5, 0, 0.2);
      rr(c, -0.42, -0.32, 0.66, 0.64, 0.1); c.fillStyle = vg(c, -0.32, 0.32, [BR[0], BR[1], BR[2], BR[3]]); c.fill(); c.lineWidth = 0.02; c.strokeStyle = BR[3]; c.stroke();
      for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(-0.34 + i * 0.1, -0.31, 0.04, 0.05); }
      c.beginPath(); c.arc(-0.1, -0.02, 0.2, 0, Math.PI * 2); c.fillStyle = '#0c1118'; c.fill(); c.strokeStyle = BR[0]; c.lineWidth = 0.03; c.stroke();
      const cg = c.createRadialGradient(-0.1, -0.02, 0, -0.1, -0.02, 0.18);
      const a = on ? 0.95 : 0.12; cg.addColorStop(0, `rgba(255,255,255,${a})`); cg.addColorStop(0.35, `rgba(${rgb.join(',')},${a})`); cg.addColorStop(1, `rgba(${rgb.join(',')},0)`);
      c.fillStyle = cg; c.beginPath(); c.arc(-0.1, -0.02, 0.18, 0, Math.PI * 2); c.fill();
      if (on) { c.save(); c.translate(-0.1, -0.02); c.rotate(t * 3); c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 0.015; for (let i = 0; i < 3; i++) { c.rotate(Math.PI * 2 / 3); c.beginPath(); c.moveTo(0.03, 0); c.quadraticCurveTo(0.09, 0.05, 0.15, 0); c.stroke(); } c.restore(); }
      flange(c, 0.28, 0, false);
      c.beginPath(); c.arc(-0.32, 0.22, 0.04, 0, Math.PI * 2); c.fillStyle = on ? '#6dff9a' : '#ff5a4a'; c.fill();
      c.save(); c.rotate(-rot); txt(c, String(Math.round(vsum(v))), 0, 0.46, 0.13, '#ffe7ad'); c.restore();
      if (on) for (let k = 0; k < 3; k++) { const ph = (t * 1.3 + k / 3) % 1; c.beginPath(); c.arc(0.5 + ph * 0.1, 0, 0.05 + ph * 0.13, -1.2, 1.2); c.strokeStyle = `rgba(${rgb.join(',')},${(1 - ph) * 0.8})`; c.lineWidth = 0.025; c.stroke(); }
      if (on) glow(c, 0.3, 0, 0.5, rgb, 0.55);
      break;
    }
    case 'pipe': {
      const bend = p.a.bend;
      const path = bend ? () => { c.beginPath(); c.arc(0.5, -0.5, 0.5, Math.PI, Math.PI / 2, true); } : () => { c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(0.5, 0); };
      pipeStroke(c, path);
      if (bend) { flange(c, 0, -0.46, true); flange(c, 0.46, 0, false); } else { flange(c, -0.44, 0, false); flange(c, 0.44, 0, false); }
      // rivets
      c.fillStyle = BR[0]; for (const [x, y] of bend ? [[0.18, -0.18]] : [[-0.2, 0.0], [0.2, 0]]) { c.beginPath(); c.arc(x, y, 0.025, 0, Math.PI * 2); c.fill(); }
      if (amt > 0.04) {
        const a0 = bend ? sideVec(p, 0) : sideVec(p, 3), a1 = bend ? sideVec(p, 1) : sideVec(p, 1);
        const fwd = vsum(a0) >= vsum(a1); const v = fwd ? a0 : a1;
        let pa: () => void;
        if (bend) pa = fwd ? () => { c.beginPath(); c.arc(0.5, -0.5, 0.5, Math.PI, Math.PI / 2, true); } : () => { c.beginPath(); c.arc(0.5, -0.5, 0.5, Math.PI / 2, Math.PI, false); };
        else pa = fwd ? path : () => { c.beginPath(); c.moveTo(0.5, 0); c.lineTo(-0.5, 0); };
        energyCore(c, pa, v, Math.min(1, vsum(v) / 40), t);
      }
      break;
    }
    case 'split': {
      const w = p.a.mode === 'w';
      const outs: [number, number, number][] = w ? [[1, 0.75, 0.3], [0, 0.25, 0.18]] : [[0, 0.5, 0.24], [2, 0.5, 0.24]];
      stub(c, -0.5, 0, 0, 0, 0.26);
      for (const [b, , wd] of outs) { const [dx, dy] = BASE_DIR[b]; stub(c, 0, 0, dx * 0.5, dy * 0.5, wd); }
      flange(c, -0.44, 0, false); for (const [b] of outs) { const [dx, dy] = BASE_DIR[b]; flange(c, dx * 0.44, dy * 0.44, dx === 0); }
      if (amt > 0.04) {
        const iv = sideVec(p, 3); energyCore(c, () => { c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(0, 0); }, iv, Math.min(1, vsum(iv) / 40), t);
        for (const [b] of outs) { const [dx, dy] = BASE_DIR[b]; const ov = outVec(p, b); energyCore(c, () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(dx * 0.5, dy * 0.5); }, ov, Math.min(1, vsum(ov) / 40), t, 0.09); }
      }
      c.beginPath(); c.arc(0, 0, 0.19, 0, Math.PI * 2); c.fillStyle = vg(c, -0.19, 0.19, [BR[0], BR[1], BR[3]]); c.fill(); c.strokeStyle = BR[3]; c.lineWidth = 0.025; c.stroke();
      c.save(); c.rotate(-rot); txt(c, w ? '¾' : '½', 0, 0.01, 0.17, '#2a1a08', ''); c.restore();
      break;
    }
    case 'filt': {
      const f = p.a.f as number; const col = typeColor(f);
      stub(c, -0.5, 0, 0.5, 0, 0.22);
      if (amt > 0.04) { const iv = sideVec(p, 3); energyCore(c, () => { c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(-0.2, 0); }, iv, Math.min(1, vsum(iv) / 40), t, 0.1); const ov = outVec(p, 1); energyCore(c, () => { c.beginPath(); c.moveTo(0.2, 0); c.lineTo(0.5, 0); }, ov, Math.min(1, vsum(ov) / 40), t, 0.1); }
      rr(c, -0.24, -0.33, 0.48, 0.66, 0.08); c.fillStyle = vg(c, -0.33, 0.33, [ST[0], ST[1], ST[3]]); c.fill(); c.strokeStyle = ST[3]; c.lineWidth = 0.025; c.stroke();
      c.beginPath(); c.arc(0, 0, 0.15, 0, Math.PI * 2); c.fillStyle = '#0a0e13'; c.fill();
      c.beginPath(); c.arc(0, 0, 0.12, 0, Math.PI * 2); c.fillStyle = typeColor(f, 0.5 + 0.4 * amt); c.fill(); c.strokeStyle = col; c.lineWidth = 0.02; c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 0.015; for (let i = -1; i <= 1; i += 2) { c.beginPath(); c.moveTo(-0.17, i * 0.24); c.lineTo(0.17, i * 0.24); c.stroke(); }
      glow(c, 0, 0, 0.3, ECOL[f], 0.25 + amt * 0.4);
      break;
    }
    case 'mirror': {
      const lum = Math.max(p.inp[0][2], p.inp[1][2], p.inp[2][2], p.inp[3][2]);
      c.save(); c.rotate(-Math.PI / 4);
      rr(c, -0.5, -0.07, 1.0, 0.14, 0.05); c.fillStyle = vg(c, -0.07, 0.07, [BR[0], BR[2]]); c.fill(); c.strokeStyle = BR[3]; c.lineWidth = 0.02; c.stroke();
      rr(c, -0.4, -0.035, 0.8, 0.07, 0.03); c.fillStyle = vg(c, -0.035, 0.035, ['#ffffff', '#9fc7e8', '#e9f5ff']); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(-0.3 + ((t * 0.3) % 1) * 0.6, -0.03, 0.05, 0.06);
      c.restore();
      for (const sx of [-1, 1]) { c.beginPath(); c.arc(sx * 0.3, -sx * 0.3, 0.06, 0, Math.PI * 2); c.fillStyle = BR[1]; c.fill(); c.strokeStyle = BR[3]; c.lineWidth = 0.015; c.stroke(); }
      if (lum > 1) glow(c, 0, 0, 0.55, ECOL[2], 0.9);
      break;
    }
    case 'chamber': {
      const pr = p.rt.p / 100; const tgt = p.a.target as number;
      stub(c, -0.5, 0, -0.3, 0, 0.2); stub(c, 0.3, 0, 0.5, 0, 0.2);
      if (amt > 0.04) { const iv = sideVec(p, 3); energyCore(c, () => { c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(-0.3, 0); }, iv, Math.min(1, vsum(iv) / 40), t, 0.09); const ov = outVec(p, 1); energyCore(c, () => { c.beginPath(); c.moveTo(0.3, 0); c.lineTo(0.5, 0); }, ov, Math.min(1, vsum(ov) / 40), t, 0.09); }
      c.beginPath(); c.arc(0, 0, 0.37, 0, Math.PI * 2); c.fillStyle = vg(c, -0.37, 0.37, [ST[0], ST[1], ST[2], ST[3]]); c.fill();
      c.lineWidth = 0.05; c.strokeStyle = BR[1]; c.stroke(); c.lineWidth = 0.015; c.strokeStyle = BR[0]; c.beginPath(); c.arc(0, 0, 0.395, 0, Math.PI * 2); c.stroke();
      c.beginPath(); c.arc(0, 0, 0.28, 0, Math.PI * 2); c.fillStyle = '#0b1016'; c.fill();
      const rgb = rgbOf(p.rt.mix);
      if (pr > 0.01) { c.beginPath(); c.arc(0, 0, 0.28, Math.PI / 2 - pr * Math.PI, Math.PI / 2 + pr * Math.PI); c.closePath(); c.fillStyle = `rgba(${rgb.join(',')},0.38)`; c.fill(); }
      c.beginPath(); c.arc(0, 0, 0.3, -Math.PI / 2, -Math.PI / 2 + pr * Math.PI * 2); c.strokeStyle = `rgb(${rgb.join(',')})`; c.lineWidth = 0.03; c.stroke();
      if (tgt > 0) { const a = -Math.PI / 2 + tgt / 100 * Math.PI * 2; c.beginPath(); c.moveTo(Math.cos(a) * 0.26, Math.sin(a) * 0.26); c.lineTo(Math.cos(a) * 0.4, Math.sin(a) * 0.4); c.strokeStyle = p.rt.lit ? '#6dff9a' : '#ffef9a'; c.lineWidth = 0.035; c.stroke(); }
      c.save(); c.rotate(-rot);
      const na = -Math.PI * 0.75 + pr * Math.PI * 1.5 + Math.sin(t * 40) * 0.01 * (p.rt.p > 1 ? 1 : 0);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(na) * 0.22, Math.sin(na) * 0.22); c.strokeStyle = '#ff6a4a'; c.lineWidth = 0.025; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.arc(0, 0, 0.03, 0, Math.PI * 2); c.fillStyle = BR[0]; c.fill();
      txt(c, String(Math.round(p.rt.p)), 0, 0.14, 0.1, '#ffe7ad');
      if (tgt > 0) txt(c, '▸' + tgt, 0, 0.47, 0.1, p.rt.lit ? '#9dffb8' : '#ffef9a');
      // valve wheel
      c.translate(0, -0.42); c.rotate(p.lever * Math.PI * 0.5 + (p.on ? t * 2 : 0)); c.strokeStyle = p.on ? '#ff8a6a' : BR[0]; c.lineWidth = 0.025;
      c.beginPath(); c.arc(0, 0, 0.065, 0, Math.PI * 2); c.moveTo(-0.065, 0); c.lineTo(0.065, 0); c.moveTo(0, -0.065); c.lineTo(0, 0.065); c.stroke();
      c.restore();
      if (p.rt.lit) glow(c, 0, 0, 0.7, [120, 255, 160], 0.4);
      break;
    }
    case 'switch': case 'selector': {
      const sel = p.t === 'selector';
      stub(c, -0.5, 0, 0.5, 0, 0.2); if (sel) stub(c, 0, 0, 0, -0.5, 0.2);
      if (amt > 0.04) { const iv = sideVec(p, 3); energyCore(c, () => { c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(0, 0); }, iv, Math.min(1, vsum(iv) / 40), t, 0.09); if (sel) { const o = p.on ? outVec(p, 0) : outVec(p, 1); energyCore(c, p.on ? () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -0.5); } : () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(0.5, 0); }, o, Math.min(1, vsum(o) / 40), t, 0.09); } else { const o = outVec(p, 1); energyCore(c, () => { c.beginPath(); c.moveTo(0, 0); c.lineTo(0.5, 0); }, o, Math.min(1, vsum(o) / 40), t, 0.09); } }
      rr(c, -0.24, -0.24, 0.48, 0.48, 0.07); c.fillStyle = vg(c, -0.24, 0.24, [ST[0], ST[1], ST[3]]); c.fill(); c.strokeStyle = ST[3]; c.lineWidth = 0.025; c.stroke();
      rr(c, -0.16, -0.05, 0.32, 0.1, 0.04); c.fillStyle = '#0a0e13'; c.fill();
      c.save(); c.rotate(-rot); c.translate(0, 0.02);
      const ang = (-0.75 + p.lever * 1.5) * 0.9; c.rotate(ang);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -0.3); c.strokeStyle = BR[1]; c.lineWidth = 0.05; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.arc(0, -0.31, 0.055, 0, Math.PI * 2); c.fillStyle = p.on ? '#6dff9a' : '#ff6a4a'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 0.012; c.stroke();
      c.restore();
      c.beginPath(); c.arc(0, 0.02, 0.05, 0, Math.PI * 2); c.fillStyle = BR[0]; c.fill();
      break;
    }
    case 'door': {
      const o = p.rt.open;
      // frame
      rr(c, -0.5, -0.5, 1, 1, 0.04); c.fillStyle = '#1b2029'; c.fill();
      for (const sy of [-1, 1]) { rr(c, -0.5, sy < 0 ? -0.5 : 0.38, 1, 0.12, 0.03); c.fillStyle = vg(c, -0.5, 0.5, [ST[0], ST[2]]); c.fill(); }
      c.save(); rr(c, -0.5, -0.38, 1, 0.76, 0); c.clip();
      const gap = o * 0.37;
      for (const sy of [-1, 1]) {
        c.save(); c.translate(0, sy * (0.19 + gap)); rr(c, -0.5, -0.19, 1, 0.38, 0.03); c.fillStyle = vg(c, -0.19, 0.19, [ST[1], ST[2], ST[3]]); c.fill();
        c.save(); rr(c, -0.5, -0.19, 1, 0.38, 0.03); c.clip(); c.strokeStyle = 'rgba(255,200,60,0.55)'; c.lineWidth = 0.07;
        for (let x = -0.8; x < 0.8; x += 0.2) { c.beginPath(); c.moveTo(x, -0.2); c.lineTo(x + 0.3, 0.2); c.stroke(); } c.restore();
        c.restore();
      }
      c.restore();
      if (o > 0.05) { c.fillStyle = `rgba(255,230,160,${o * 0.18})`; c.fillRect(-0.5, -0.38, 1, 0.76); }
      if (amt > 0.04 && o > 0.9) { const v = sideVec(p, 3); const v2 = sideVec(p, 1); const vv = vsum(v) > vsum(v2) ? v : v2; energyCore(c, () => { c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(0.5, 0); }, vv, Math.min(1, vsum(vv) / 40), t, 0.08); }
      c.save(); c.rotate(-rot);
      c.beginPath(); c.arc(0, 0, 0.08, 0, Math.PI * 2); c.fillStyle = o > 0.9 ? '#6dff9a' : o > 0.05 ? '#ffd36a' : '#ff5a4a'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 0.015; c.stroke();
      c.restore();
      break;
    }
    case 'recv': {
      const need = p.a.need as number; const lit = p.rt.lit; const ch = p.rt.charge;
      c.beginPath(); c.arc(0, 0, 0.42, 0, Math.PI * 2); c.fillStyle = vg(c, -0.42, 0.42, [ST[0], ST[1], ST[2], ST[3]]); c.fill(); c.lineWidth = 0.03; c.strokeStyle = BR[2]; c.stroke();
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; c.beginPath(); c.arc(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 0.03, 0, Math.PI * 2); c.fillStyle = BR[0]; c.fill(); }
      c.beginPath(); c.arc(0, 0, 0.3, 0, Math.PI * 2); c.fillStyle = '#080c11'; c.fill();
      const rgb: [number, number, number] = need < 0 ? [235, 235, 245] : ECOL[need];
      const cg = c.createRadialGradient(0, 0, 0, 0, 0, 0.28); cg.addColorStop(0, `rgba(255,255,255,${0.15 + ch * 0.85})`); cg.addColorStop(0.5, `rgba(${rgb.join(',')},${0.12 + ch * 0.7})`); cg.addColorStop(1, `rgba(${rgb.join(',')},0)`);
      c.fillStyle = cg; c.beginPath(); c.arc(0, 0, 0.28, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(0, 0, 0.34, -Math.PI / 2, -Math.PI / 2 + ch * Math.PI * 2); c.strokeStyle = lit ? '#8dffb0' : `rgb(${rgb.join(',')})`; c.lineWidth = 0.045; c.lineCap = 'round'; c.stroke();
      // iris petals
      c.save(); c.rotate(t * (lit ? 1.5 : 0.1)); for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0.1, 0); c.lineTo(0.26, -0.05); c.lineTo(0.26, 0.05); c.closePath(); c.fillStyle = lit ? 'rgba(255,255,255,0.55)' : 'rgba(150,170,190,0.2)'; c.fill(); } c.restore();
      c.save(); c.rotate(-rot);
      const lbl = (p.a.max != null ? `${p.a.min}-${p.a.max}` : `≥${p.a.min}`) + (p.a.pure ? '!' : '');
      txt(c, lbl, 0, 0.0, 0.14, lit ? '#0a1a10' : '#ffe7ad', lit ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.8)');
      if (env.running && !lit && p.rt.amt > 0.5) txt(c, String(Math.round(p.rt.amt)), 0, 0.5, 0.1, p.rt.status === 'over' || p.rt.status === 'impure' ? '#ff8a7a' : '#a8d8ff');
      c.restore();
      if (lit) glow(c, 0, 0, 0.9, [140, 255, 180], 0.7); else if (ch > 0) glow(c, 0, 0, 0.6, rgb, ch * 0.5);
      break;
    }
    case 'trans': {
      stub(c, -0.5, 0, 0.5, 0, 0.2);
      if (amt > 0.04) { const iv = sideVec(p, 3); energyCore(c, () => { c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(-0.2, 0); }, iv, Math.min(1, vsum(iv) / 40), t, 0.09); const ov = outVec(p, 1); energyCore(c, () => { c.beginPath(); c.moveTo(0.2, 0); c.lineTo(0.5, 0); }, ov, Math.min(1, vsum(ov) / 40), t, 0.09); }
      c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.lineTo(Math.cos(a) * 0.34, Math.sin(a) * 0.34); } c.closePath(); c.fillStyle = vg(c, -0.34, 0.34, [ST[1], ST[3]]); c.fill(); c.strokeStyle = BR[1]; c.lineWidth = 0.04; c.stroke();
      c.save(); c.rotate(t * 0.8);
      for (let i = 0; i < 3; i++) { c.rotate(Math.PI * 2 / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0.2, -0.04); c.lineTo(0.14, 0.14); c.closePath(); c.fillStyle = typeColor(i, 0.8); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 0.012; c.stroke(); }
      c.restore(); glow(c, 0, 0, 0.5, [190, 150, 255], 0.35 + amt * 0.4 + 0.1 * Math.sin(t * 3));
      break;
    }
    case 'warp': {
      const hue = p.a.hue as number; const cols: [number, number, number][] = [[190, 110, 255], [90, 240, 220], [255, 120, 190], [255, 210, 90]];
      const rgb = cols[hue % 4];
      c.beginPath(); c.arc(0, 0, 0.38, 0, Math.PI * 2); c.fillStyle = vg(c, -0.38, 0.38, [ST[2], '#05070b']); c.fill(); c.strokeStyle = BR[1]; c.lineWidth = 0.04; c.stroke();
      c.save(); c.rotate(t * (hue % 2 ? -1 : 1) * 0.9);
      for (let i = 0; i < 3; i++) { c.rotate(Math.PI * 2 / 3); c.beginPath(); c.arc(0, 0, 0.26, 0, 1.4); c.strokeStyle = `rgba(${rgb.join(',')},0.9)`; c.lineWidth = 0.035; c.lineCap = 'round'; c.stroke(); c.beginPath(); c.arc(0, 0, 0.16, 0.4, 1.6); c.strokeStyle = `rgba(${rgb.join(',')},0.55)`; c.lineWidth = 0.025; c.stroke(); }
      c.restore();
      c.beginPath(); c.arc(0, 0, 0.06 + 0.02 * Math.sin(t * 4), 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
      // nozzle
      rr(c, 0.3, -0.07, 0.2, 0.14, 0.03); c.fillStyle = vg(c, -0.07, 0.07, [BR[0], BR[2]]); c.fill(); c.strokeStyle = BR[3]; c.lineWidth = 0.015; c.stroke();
      glow(c, 0, 0, 0.6, rgb, 0.35 + amt * 0.5);
      break;
    }
    case 'pulse': {
      stub(c, -0.5, 0, 0.5, 0, 0.2);
      if (amt > 0.04) { const iv = sideVec(p, 3); energyCore(c, () => { c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(-0.2, 0); }, iv, Math.min(1, vsum(iv) / 40), t, 0.09); const ov = outVec(p, 1); energyCore(c, () => { c.beginPath(); c.moveTo(0.2, 0); c.lineTo(0.5, 0); }, ov, Math.min(1, vsum(ov) / 40), t, 0.09); }
      const on = env.running && (p.a.__on ?? true);
      const beat = on ? 1 + 0.12 * Math.sin(t * Math.PI * 2) : 1;
      c.save(); c.scale(beat, beat);
      c.beginPath(); c.arc(0, 0, 0.33, 0, Math.PI * 2); c.fillStyle = vg(c, -0.33, 0.33, [ST[1], ST[3]]); c.fill(); c.strokeStyle = BR[1]; c.lineWidth = 0.04; c.stroke();
      c.beginPath(); c.moveTo(0, -0.22); c.lineTo(0.17, 0); c.lineTo(0, 0.22); c.lineTo(-0.17, 0); c.closePath(); c.fillStyle = vg(c, -0.22, 0.22, ['#ff9ab0', '#c0203f', '#5a0a1c']); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.6)'; c.lineWidth = 0.015; c.stroke();
      c.beginPath(); c.moveTo(-0.14, 0.02); c.lineTo(-0.06, 0.02); c.lineTo(-0.03, -0.08); c.lineTo(0.02, 0.1); c.lineTo(0.05, 0.02); c.lineTo(0.14, 0.02); c.strokeStyle = '#fff'; c.lineWidth = 0.02; c.stroke();
      c.restore(); glow(c, 0, 0, 0.55, [255, 80, 110], env.running ? 0.3 + 0.25 * Math.sin(t * Math.PI * 2) : 0.15);
      break;
    }
    case 'inv': {
      stub(c, -0.5, 0, 0.5, 0, 0.2);
      if (amt > 0.04) { const iv = sideVec(p, 3); energyCore(c, () => { c.beginPath(); c.moveTo(-0.5, 0); c.lineTo(-0.2, 0); }, iv, Math.min(1, vsum(iv) / 40), t, 0.09); const ov = outVec(p, 1); energyCore(c, () => { c.beginPath(); c.moveTo(0.2, 0); c.lineTo(0.5, 0); }, ov, Math.min(1, vsum(ov) / 40), t, 0.09); }
      c.beginPath(); c.arc(0, 0, 0.34, 0, Math.PI * 2); c.fillStyle = '#05070a'; c.fill(); c.strokeStyle = BR[1]; c.lineWidth = 0.04; c.stroke();
      c.strokeStyle = `rgba(150,110,255,${0.5 + 0.3 * Math.sin(t * 2)})`; c.lineWidth = 0.03;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(0, 0, 0.1 + i * 0.045, 0.3 + i, 2.4 + i); c.stroke(); }
      c.beginPath(); c.arc(0, 0, 0.05, 0, Math.PI * 2); c.fillStyle = amt > 0.1 ? '#ffb05a' : '#201830'; c.fill();
      if (amt > 0.1) glow(c, 0, 0, 0.6, [255, 140, 40], 0.6); else glow(c, 0, 0, 0.4, [120, 80, 255], 0.2);
      break;
    }
    case 'gear': {
      const tt = p.a.teeth as number; const r = radFor(tt);
      gearBody(c, tt, r, p.rt.ang, palFor(tt));
      c.save(); txt(c, String(tt), 0, 0.0, 0.1, '#10141a', ''); c.restore();
      break;
    }
    case 'gearC': {
      c.save(); c.translate(-0.1, 0); gearBody(c, 16, 0.38, p.rt.ang, ST); c.restore();
      c.save(); c.translate(0.16, 0); gearBody(c, 8, 0.26, p.rt.ang, CU, false); c.restore();
      c.save(); c.translate(0.16, 0); c.rotate(-rot); txt(c, '8', 0, 0, 0.1, '#10141a', ''); c.restore();
      c.save(); c.translate(-0.17, -0.25); c.rotate(-rot); txt(c, '16', 0, 0, 0.09, '#d8e4f4'); c.restore();
      break;
    }
    case 'motor': {
      c.save(); c.rotate(rot); stub(c, -0.5, 0, -0.22, 0, 0.2); c.restore();
      gearBody(c, 12, 0.41, p.rt.ang, BR, false);
      c.save(); c.rotate(rot);
      c.beginPath(); c.arc(0, 0, 0.27, 0, Math.PI * 2); c.fillStyle = vg(c, -0.27, 0.27, [CU[1], CU[2], CU[3]]); c.fill(); c.strokeStyle = CU[3]; c.lineWidth = 0.02; c.stroke();
      c.restore();
      c.save(); c.rotate(p.rt.ang);
      c.strokeStyle = 'rgba(255,200,150,0.5)'; c.lineWidth = 0.02; for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(0.08, 0); c.lineTo(0.24, 0); c.stroke(); }
      c.restore();
      const dir = p.a.dir > 0 ? '↻' : '↺';
      c.save(); c.rotate(-0 * rot); txt(c, dir, 0, -0.01, 0.2, '#ffe7ad'); c.restore();
      if (Math.abs(p.rt.omega) > 0.1) { for (let i = 0; i < 2; i++) { const a = t * 20 + i * 3; c.beginPath(); c.moveTo(Math.cos(a) * 0.2, Math.sin(a) * 0.2); c.lineTo(Math.cos(a + 0.4) * 0.3, Math.sin(a + 0.4) * 0.3); c.strokeStyle = 'rgba(190,230,255,0.9)'; c.lineWidth = 0.015; c.stroke(); } glow(c, 0, 0, 0.5, [255, 170, 80], 0.3); }
      c.beginPath(); c.arc(-0.34, 0.3, 0.04, 0, Math.PI * 2); c.fillStyle = Math.abs(p.rt.omega) > 0.1 ? '#6dff9a' : p.rt.jam ? '#ff3a3a' : '#664'; c.fill();
      break;
    }
    case 'dynamo': {
      c.save(); c.rotate(rot);
      stub(c, 0.22, 0, 0.5, 0, 0.2);
      if (amt > 0.04) { const ov = outVec(p, 1); energyCore(c, () => { c.beginPath(); c.moveTo(0.2, 0); c.lineTo(0.5, 0); }, ov, Math.min(1, vsum(ov) / 40), t, 0.09); }
      c.restore();
      gearBody(c, 12, 0.41, p.rt.ang, ST, false);
      c.save(); c.rotate(p.rt.ang);
      for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.ellipse(0.19, 0, 0.09, 0.055, 0, 0, Math.PI * 2); c.fillStyle = vg(c, -0.06, 0.06, [CU[0], CU[1], CU[3]]); c.fill(); c.strokeStyle = CU[3]; c.lineWidth = 0.012; c.stroke(); }
      c.restore();
      c.beginPath(); c.arc(0, 0, 0.08, 0, Math.PI * 2); c.fillStyle = BR[1]; c.fill();
      if (p.out[(1 + p.r) & 3][0] > 1) { glow(c, 0, 0, 0.6, ECOL[0], 0.5); for (let i = 0; i < 3; i++) { const a = t * 15 + i * 2.1; c.beginPath(); c.moveTo(Math.cos(a) * 0.3, Math.sin(a) * 0.3); c.lineTo(Math.cos(a + 0.5) * 0.4, Math.sin(a + 0.5) * 0.4); c.strokeStyle = '#bfefff'; c.lineWidth = 0.015; c.stroke(); } }
      break;
    }
    case 'clutch': {
      c.save(); if (!p.on) c.globalAlpha = 0.6;
      gearBody(c, 12, 0.41, p.on ? p.rt.ang : 0, p.on ? BR : ST, false);
      c.restore();
      c.beginPath(); c.arc(0, 0, 0.2, 0, Math.PI * 2); c.fillStyle = vg(c, -0.2, 0.2, [ST[0], ST[2]]); c.fill(); c.strokeStyle = ST[3]; c.lineWidth = 0.02; c.stroke();
      c.save(); c.rotate(-rot); c.rotate((-0.7 + p.lever * 1.4) * 0.8); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -0.17); c.strokeStyle = BR[0]; c.lineWidth = 0.04; c.lineCap = 'round'; c.stroke();
      c.beginPath(); c.arc(0, -0.18, 0.04, 0, Math.PI * 2); c.fillStyle = p.on ? '#6dff9a' : '#ff6a4a'; c.fill(); c.restore();
      if (!p.on) { c.setLineDash([0.05, 0.05]); c.beginPath(); c.arc(0, 0, 0.43, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,120,100,0.8)'; c.lineWidth = 0.02; c.stroke(); c.setLineDash([]); }
      break;
    }
    case 'gtarget': {
      const tt = p.a.teeth as number; const r = radFor(tt); const lit = p.rt.lit;
      c.beginPath(); c.arc(0, 0, r + 0.07, 0, Math.PI * 2); c.strokeStyle = lit ? '#8dffb0' : 'rgba(255,230,160,0.55)'; c.lineWidth = 0.035; c.setLineDash(lit ? [] : [0.06, 0.05]); c.stroke(); c.setLineDash([]);
      gearBody(c, tt, r, p.rt.ang, lit ? ['#e6ffe9', '#58c97a', '#1d5a33', '#0b2a16'] : ST, false);
      // direction arrow
      const d = p.a.dir as number;
      c.beginPath(); c.arc(0, 0, 0.17, -2.2, 0.9); c.strokeStyle = lit ? '#0a2a14' : '#ffe7ad'; c.lineWidth = 0.035; c.lineCap = 'round'; c.stroke();
      const ea = d > 0 ? 0.9 : -2.2; const ex = Math.cos(ea) * 0.17, ey = Math.sin(ea) * 0.17; const tg = ea + (d > 0 ? Math.PI / 2 : -Math.PI / 2);
      c.beginPath(); c.moveTo(ex + Math.cos(tg) * 0.07, ey + Math.sin(tg) * 0.07); c.lineTo(ex + Math.cos(tg + 2.5) * 0.07, ey + Math.sin(tg + 2.5) * 0.07); c.lineTo(ex + Math.cos(tg - 2.5) * 0.07, ey + Math.sin(tg - 2.5) * 0.07); c.closePath(); c.fillStyle = lit ? '#0a2a14' : '#ffe7ad'; c.fill();
      const mn = p.a.min as number; const mx = p.a.max as number | undefined;
      if (mn > 1.05 || mx != null) txt(c, mx != null ? `${mn}-${mx}` : `≥${mn}`, 0, 0.5, 0.1, '#ffe7ad');
      if (env.running && p.rt.amt > 0.05) txt(c, p.rt.amt.toFixed(1), 0, -0.5, 0.1, lit ? '#9dffb8' : '#a8d8ff');
      if (lit) glow(c, 0, 0, 0.85, [140, 255, 180], 0.6);
      break;
    }
  }
  c.restore();
}

// ------------------------------------------------------------------ icons for the tray
const iconCache = new Map<string, string>();
export function iconFor(key: string): string {
  let u = iconCache.get(key); if (u) return u;
  const cv = document.createElement('canvas'); cv.width = cv.height = 96; const c = cv.getContext('2d')!;
  const cat = CATALOG[key];
  const p = makePiece(0, key, 0, 0, cat.t === 'gen' || cat.t === 'mirror' ? 0 : 0, key === 'recv' ? { a: { min: 40 } } : {});
  if (cat.t === 'gen') p.glow = 1;
  c.translate(48, 48); c.scale(80, 80);
  drawPiece(c, p, { t: 0.4, running: false, known: new Set(), icon: true });
  u = cv.toDataURL(); iconCache.set(key, u); return u;
}

// ------------------------------------------------------------------ particles
export interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; rgb: [number, number, number]; kind: number; g: number }
export class FX {
  parts: Part[] = [];
  add(p: Part) { if (this.parts.length < 500) this.parts.push(p); }
  spark(x: number, y: number, rgb: [number, number, number] = [255, 200, 100], n = 6, speed = 2.2) {
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, s = (0.4 + Math.random()) * speed; this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + Math.random() * 0.4, max: 0.8, size: 0.03, rgb, kind: 0, g: 3 }); }
  }
  steam(x: number, y: number, n = 1) {
    for (let i = 0; i < n; i++) this.add({ x: x + (Math.random() - 0.5) * 0.1, y, vx: (Math.random() - 0.5) * 0.25, vy: -0.45 - Math.random() * 0.4, life: 1.2 + Math.random(), max: 2, size: 0.07, rgb: [210, 220, 230], kind: 2, g: 0 });
  }
  ring(x: number, y: number, rgb: [number, number, number] = [120, 230, 255], size = 0.6) { this.add({ x, y, vx: 0, vy: 0, life: 0.6, max: 0.6, size, rgb, kind: 3, g: 0 }); }
  confetti(x: number, y: number, n = 30) {
    const cols: [number, number, number][] = [[255, 220, 120], [120, 230, 255], [255, 140, 60], [180, 255, 190]];
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, s = 2 + Math.random() * 4; this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1 + Math.random(), max: 2, size: 0.04, rgb: cols[i % 4], kind: 0, g: 6 }); }
  }
  update(dt: number) {
    for (const p of this.parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.kind === 2) { p.size += dt * 0.14; } }
    this.parts = this.parts.filter((p) => p.life > 0);
  }
  draw(c: Ctx) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const p of this.parts) {
      const a = Math.max(0, p.life / p.max);
      if (p.kind === 0) { c.strokeStyle = `rgba(${p.rgb.join(',')},${a})`; c.lineWidth = p.size; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); c.stroke(); }
      else if (p.kind === 3) { const k = 1 - a; c.strokeStyle = `rgba(${p.rgb.join(',')},${a * 0.8})`; c.lineWidth = 0.04; c.beginPath(); c.arc(p.x, p.y, p.size * k + 0.05, 0, Math.PI * 2); c.stroke(); }
      else { c.globalCompositeOperation = 'source-over'; c.fillStyle = `rgba(${p.rgb.join(',')},${a * 0.22})`; c.beginPath(); c.arc(p.x, p.y, p.size, 0, Math.PI * 2); c.fill(); c.globalCompositeOperation = 'lighter'; }
    }
    c.restore();
  }
}

// ------------------------------------------------------------------ background workshop
export class Background {
  cache: HTMLCanvasElement | null = null; w = 0; h = 0;
  gears: { x: number; y: number; r: number; n: number; s: number }[] = [];
  motes: { x: number; y: number; s: number; p: number }[] = [];
  resize(w: number, h: number) {
    this.w = w; this.h = h;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d')!;
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d1017'); g.addColorStop(0.55, '#171310'); g.addColorStop(1, '#0a0806'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // brick courses
    const bh = Math.max(26, h / 18), bw = bh * 2.2;
    for (let y = 0, row = 0; y < h; y += bh, row++) for (let x = -(row % 2) * bw / 2; x < w; x += bw) {
      const v = 14 + ((x * 7 + y * 13) % 11); c.fillStyle = `rgba(${v + 18},${v + 12},${v + 8},0.55)`; rr(c, x + 1.5, y + 1.5, bw - 3, bh - 3, 3); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.5)'; c.lineWidth = 1; c.stroke();
    }
    // big pipes
    const pipe = (x0: number, y0: number, x1: number, y1: number, wd: number) => {
      c.lineCap = 'butt'; c.strokeStyle = '#06080b'; c.lineWidth = wd + 6; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      const vert = x0 === x1; const gr = vert ? c.createLinearGradient(x0 - wd / 2, 0, x0 + wd / 2, 0) : c.createLinearGradient(0, y0 - wd / 2, 0, y0 + wd / 2);
      gr.addColorStop(0, '#2a2220'); gr.addColorStop(0.3, '#6b4a2d'); gr.addColorStop(0.5, '#8a6238'); gr.addColorStop(1, '#241a14'); c.strokeStyle = gr; c.lineWidth = wd; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      c.strokeStyle = '#a6823f'; c.lineWidth = 5; const steps = Math.floor((vert ? Math.abs(y1 - y0) : Math.abs(x1 - x0)) / 140);
      for (let i = 1; i <= steps; i++) { const t = i / (steps + 1); const px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t; c.beginPath(); if (vert) { c.moveTo(px - wd / 2 - 3, py); c.lineTo(px + wd / 2 + 3, py); } else { c.moveTo(px, py - wd / 2 - 3); c.lineTo(px, py + wd / 2 + 3); } c.stroke(); }
    };
    pipe(0, h * 0.09, w, h * 0.09, 26); pipe(w * 0.06, 0, w * 0.06, h, 20); pipe(w * 0.95, 0, w * 0.95, h, 22); pipe(0, h * 0.95, w, h * 0.95, 18);
    // floor shadow + vignette
    const v = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.78)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
    this.cache = cv;
    const rnd = (i: number) => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
    this.gears = [0, 1, 2, 3, 4].map((i) => ({ x: [0.1, 0.92, 0.5, 0.04, 0.85][i] * w, y: [0.78, 0.2, 0.97, 0.3, 0.88][i] * h, r: Math.min(w, h) * [0.2, 0.17, 0.13, 0.1, 0.14][i], n: [20, 16, 14, 12, 18][i], s: [0.12, -0.15, 0.1, -0.2, 0.14][i] }));
    this.motes = Array.from({ length: 36 }, (_, i) => ({ x: rnd(i) * w, y: rnd(i + 50) * h, s: 0.2 + rnd(i + 99), p: rnd(i + 7) * 6 }));
  }
  draw(c: Ctx, t: number, tint = '#e0a050') {
    if (!this.cache) return;
    c.drawImage(this.cache, 0, 0);
    c.save(); c.globalAlpha = 0.3;
    for (const g of this.gears) { c.save(); c.translate(g.x, g.y); c.scale(g.r, g.r); gearBody(c, g.n, 1, t * g.s, ['#6b5636', '#3d3020', '#1f1810', '#0c0906'], true); c.restore(); }
    c.restore();
    // light shafts
    c.save(); c.globalCompositeOperation = 'lighter';
    const fl = 0.85 + 0.15 * Math.sin(t * 7) * Math.sin(t * 2.3);
    for (const lx of [0.25, 0.75]) {
      const x = lx * this.w; const gr = c.createRadialGradient(x, 0, 0, x, 0, this.h * 0.8); gr.addColorStop(0, `rgba(255,170,70,${0.17 * fl})`); gr.addColorStop(1, 'rgba(255,170,70,0)'); c.fillStyle = gr;
      c.beginPath(); c.moveTo(x - 20, 0); c.lineTo(x + 20, 0); c.lineTo(x + this.w * 0.2, this.h); c.lineTo(x - this.w * 0.2, this.h); c.closePath(); c.fill();
    }
    // fog
    for (let i = 0; i < 4; i++) { const x = ((t * (8 + i * 3) + i * this.w * 0.37) % (this.w * 1.6)) - this.w * 0.3; const y = this.h * (0.25 + i * 0.2); const gr = c.createRadialGradient(x, y, 0, x, y, this.w * 0.35); gr.addColorStop(0, 'rgba(110,125,140,0.07)'); gr.addColorStop(1, 'rgba(110,125,140,0)'); c.fillStyle = gr; c.fillRect(x - this.w * 0.4, y - this.w * 0.35, this.w * 0.8, this.w * 0.7); }
    // dust
    c.fillStyle = tint;
    for (const m of this.motes) { const x = (m.x + Math.sin(t * 0.2 * m.s + m.p) * 30) % this.w; const y = (m.y - t * 6 * m.s + this.h * 4) % this.h; c.globalAlpha = 0.25 + 0.25 * Math.sin(t * m.s * 2 + m.p); c.fillRect(x, y, 1.6, 1.6); }
    c.restore();
  }
}

// ------------------------------------------------------------------ board
export interface Layout { x: number; y: number; cell: number; w: number; h: number }
export function drawBoardFrame(c: Ctx, b: Board, t: number, accent: string) {
  const pad = 0.28;
  c.save();
  rr(c, -pad, -pad, b.w + pad * 2, b.h + pad * 2, 0.2); c.fillStyle = vg(c, -pad, b.h + pad, ['#7a5a2a', '#3f2c14', '#271a0c']); c.fill();
  c.lineWidth = 0.05; c.strokeStyle = BR[1]; c.stroke();
  rr(c, -0.12, -0.12, b.w + 0.24, b.h + 0.24, 0.1); c.fillStyle = vg(c, 0, b.h, ['#1d232d', '#12161d']); c.fill(); c.lineWidth = 0.025; c.strokeStyle = '#05070a'; c.stroke();
  for (const [x, y] of [[-pad / 2, -pad / 2], [b.w + pad / 2, -pad / 2], [-pad / 2, b.h + pad / 2], [b.w + pad / 2, b.h + pad / 2]]) { c.beginPath(); c.arc(x, y, 0.06, 0, Math.PI * 2); c.fillStyle = vg(c, y - 0.06, y + 0.06, [BR[0], BR[3]]); c.fill(); }
  // cells
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
    if (b.walls[y * b.w + x]) {
      c.fillStyle = vg(c, y, y + 1, ['#3a424e', '#232932', '#161a21']); rr(c, x + 0.02, y + 0.02, 0.96, 0.96, 0.06); c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 0.02; c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.moveTo(x + 0.08, y + 0.08); c.lineTo(x + 0.92, y + 0.08); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.moveTo(x + 0.1, y + 0.5); c.lineTo(x + 0.9, y + 0.5); c.moveTo(x + 0.5, y + 0.1); c.lineTo(x + 0.5, y + 0.5); c.stroke();
      c.fillStyle = BR[2]; for (const [dx, dy] of [[0.14, 0.14], [0.86, 0.14], [0.14, 0.86], [0.86, 0.86]]) { c.beginPath(); c.arc(x + dx, y + dy, 0.025, 0, Math.PI * 2); c.fill(); }
    } else {
      c.fillStyle = (x + y) % 2 ? 'rgba(255,255,255,0.028)' : 'rgba(255,255,255,0.012)'; c.fillRect(x, y, 1, 1);
      c.strokeStyle = 'rgba(180,150,100,0.1)'; c.lineWidth = 0.012; c.strokeRect(x + 0.02, y + 0.02, 0.96, 0.96);
      c.strokeStyle = 'rgba(210,170,100,0.22)'; c.lineWidth = 0.02; c.beginPath();
      for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + 1, y, -1, 1], [x, y + 1, 1, -1], [x + 1, y + 1, -1, -1]]) { c.moveTo(cx + sx * 0.14, cy + sy * 0.04); c.lineTo(cx + sx * 0.04, cy + sy * 0.04); c.lineTo(cx + sx * 0.04, cy + sy * 0.14); }
      c.stroke();
    }
  }
  c.restore();
  void accent; void t;
}

export function drawMeshes(c: Ctx, b: Board, t: number) {
  for (const p of b.pieces) {
    if (!isGearLike(p)) continue;
    for (let s = 1; s <= 2; s++) {
      const n = b.at(p.x + DX[s], p.y + DY[s]); if (!n || !isGearLike(n)) continue;
      if (!teethOnSide(p, s) || !teethOnSide(n, opp(s))) continue;
      const moving = Math.abs(p.rt.omega) > 0.05; const x0 = p.vx + 0.5, y0 = p.vy + 0.5, x1 = n.vx + 0.5, y1 = n.vy + 0.5;
      c.save(); c.lineCap = 'round';
      c.strokeStyle = '#120d08'; c.lineWidth = 0.14; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      c.strokeStyle = p.rt.jam ? '#a33' : BR[2]; c.lineWidth = 0.09; c.stroke();
      c.strokeStyle = moving ? 'rgba(255,230,150,0.9)' : 'rgba(255,230,150,0.3)'; c.lineWidth = 0.025; c.setLineDash([0.07, 0.09]); c.lineDashOffset = -t * (moving ? Math.sign(p.rt.omega) * 0.4 : 0); c.stroke();
      c.restore();
    }
  }
}

export function drawFlows(c: Ctx, b: Board, t: number) {
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  for (const f of b.flows) {
    if (f.v[2] < 1 || !f.beam && !(f.v[2] > 1)) continue;
    const lum = f.v[2]; const a = Math.min(1, lum / 50);
    const rgb: [number, number, number] = [255, 240, 160];
    // only draw beams that cross empty space or hit non-piece edges, plus first segment from lumen sources
    c.strokeStyle = `rgba(${rgb.join(',')},${0.18 * a})`; c.lineWidth = 0.34; c.beginPath(); c.moveTo(f.x0, f.y0); c.lineTo(f.x1, f.y1); c.stroke();
    c.strokeStyle = `rgba(255,248,210,${0.55 * a})`; c.lineWidth = 0.13; c.stroke();
    c.strokeStyle = `rgba(255,255,255,${0.9 * a})`; c.lineWidth = 0.045; c.stroke();
    c.setLineDash([0.12, 0.28]); c.lineDashOffset = -t * 1.4; c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 0.09; c.stroke(); c.setLineDash([]);
  }
  // bridges for direct (non-pipe) transfers: small bright link
  for (const f of b.flows) {
    if (f.beam || f.v[0] + f.v[1] < 1) continue;
    const amt = Math.min(1, (f.v[0] + f.v[1]) / 40); const rgb = rgbOf(f.v);
    const mx = (f.x0 + f.x1) / 2, my = (f.y0 + f.y1) / 2;
    const ph = (t * 1.2) % 1; const px = f.x0 + (f.x1 - f.x0) * ph, py = f.y0 + (f.y1 - f.y0) * ph;
    c.globalAlpha = amt * 0.8; c.drawImage(glowSprite(rgb), px - 0.12, py - 0.12, 0.24, 0.24);
    c.globalAlpha = amt * 0.35; c.drawImage(glowSprite(rgb), mx - 0.18, my - 0.18, 0.36, 0.36);
  }
  c.restore();
}

export function drawBlueprint(c: Ctx, x: number, y: number, t: number, found: boolean, hover: boolean) {
  if (found) return;
  const a = 0.18 + 0.25 * Math.max(0, Math.sin(t * 1.3)) + (hover ? 0.4 : 0);
  c.save(); c.translate(x + 0.5, y + 0.5); c.rotate(-0.4); c.globalAlpha = Math.min(1, a);
  rr(c, -0.2, -0.08, 0.4, 0.16, 0.07); c.fillStyle = '#c9e6ff'; c.fill(); c.strokeStyle = '#4a9ad8'; c.lineWidth = 0.02; c.stroke();
  c.beginPath(); c.moveTo(-0.12, -0.02); c.lineTo(0.12, -0.02); c.moveTo(-0.12, 0.03); c.lineTo(0.06, 0.03); c.strokeStyle = '#4a9ad8'; c.lineWidth = 0.015; c.stroke();
  c.restore(); glow(c, x + 0.5, y + 0.5, 0.35, [120, 200, 255], a * 0.5);
}

export function drawGhost(c: Ctx, key: string, x: number, y: number, r: number, t: number) {
  const p = makePiece(0, key, x, y, r); p.vx = x; p.vy = y; p.vr = r;
  c.save(); c.translate(x + 0.5, y + 0.5); c.globalAlpha = 0.4 + 0.2 * Math.sin(t * 4);
  drawPiece(c, p, { t, running: false, known: new Set(), ghost: true }); c.restore();
  c.save(); c.strokeStyle = `rgba(120,230,255,${0.6 + 0.3 * Math.sin(t * 4)})`; c.setLineDash([0.08, 0.06]); c.lineWidth = 0.035; rr(c, x + 0.05, y + 0.05, 0.9, 0.9, 0.1); c.stroke(); c.restore();
}

// ------------------------------------------------------------------ menu scene & finale
export function drawMenuScene(c: Ctx, w: number, h: number, t: number) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0a0d13'); g.addColorStop(1, '#17110c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const m = Math.min(w, h);
  const G: [number, number, number, number, number][] = [[0.18, 0.7, 0.3, 24, 0.08], [0.82, 0.3, 0.26, 20, -0.1], [0.5, 1.0, 0.34, 28, 0.06], [0.05, 0.15, 0.18, 14, -0.14], [0.95, 0.95, 0.2, 16, 0.12], [0.62, 0.1, 0.14, 12, 0.18], [0.33, 0.35, 0.1, 10, -0.22]];
  for (const [fx, fy, fr, n, sp] of G) { c.save(); c.translate(fx * w, fy * h); c.scale(fr * m * 1.2, fr * m * 1.2); c.globalAlpha = 0.55; gearBody(c, n, 1, t * sp, ['#8a6c3f', '#4c3a22', '#251b10', '#0c0906'], true); c.restore(); }
  // pipes with energy
  c.save();
  const lines: [number, number, number, number][] = [[0, 0.22, 1, 0.22], [0, 0.88, 1, 0.88]];
  for (const [x0, y0, x1, y1] of lines) {
    c.lineCap = 'round'; c.strokeStyle = '#050608'; c.lineWidth = 22; c.beginPath(); c.moveTo(x0 * w, y0 * h); c.lineTo(x1 * w, y1 * h); c.stroke();
    c.strokeStyle = '#5e4128'; c.lineWidth = 16; c.stroke(); c.strokeStyle = '#8c6338'; c.lineWidth = 5; c.stroke();
    c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(70,215,255,0.6)'; c.lineWidth = 6; c.setLineDash([30, 60]); c.lineDashOffset = -t * 80; c.stroke(); c.setLineDash([]); c.globalCompositeOperation = 'source-over';
  }
  c.restore();
  // beams
  c.save(); c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) { const x = (0.2 + i * 0.3) * w; const gr = c.createLinearGradient(x, 0, x + w * 0.2, h); gr.addColorStop(0, `rgba(255,170,70,${0.12 + 0.04 * Math.sin(t + i)})`); gr.addColorStop(1, 'rgba(255,170,70,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(x - 30, 0); c.lineTo(x + 30, 0); c.lineTo(x + w * 0.25, h); c.lineTo(x - w * 0.1, h); c.fill(); }
  for (let i = 0; i < 40; i++) { const s = Math.sin(i * 12.9898) * 43758.5; const r1 = s - Math.floor(s); const s2 = Math.sin(i * 78.233) * 43758.5; const r2 = s2 - Math.floor(s2); const x = (r1 * w + Math.sin(t * 0.3 + i) * 20 + w) % w, y = (r2 * h - t * (6 + r1 * 14) + h * 10) % h; c.fillStyle = `rgba(255,${180 + i % 60},110,${0.2 + 0.3 * Math.sin(t * 2 + i)})`; c.fillRect(x, y, 2, 2); }
  c.restore();
  const v = c.createRadialGradient(w / 2, h / 2, m * 0.2, w / 2, h / 2, Math.max(w, h) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.8)'); c.fillStyle = v; c.fillRect(0, 0, w, h);
}

export function drawFinale(c: Ctx, w: number, h: number, t: number) {
  const m = Math.min(w, h); const cx = w / 2, cy = h / 2;
  const k = Math.min(1, t / 9);
  c.save();
  c.fillStyle = `rgba(4,6,10,${Math.min(0.85, t * 0.3)})`; c.fillRect(0, 0, w, h);
  // rotating colossal gears
  for (let i = 0; i < 6; i++) { c.save(); c.translate(cx + Math.cos(i * 1.05) * m * 0.42, cy + Math.sin(i * 1.05) * m * 0.34); const sc = m * (0.12 + 0.05 * (i % 3)); c.scale(sc, sc); c.globalAlpha = Math.min(0.9, t * 0.25); gearBody(c, 12 + (i % 3) * 4, 1, t * (i % 2 ? -1 : 1) * (0.4 + k * 3), i % 2 ? BR : CU, true); c.restore(); }
  c.globalCompositeOperation = 'lighter';
  // rays
  c.save(); c.translate(cx, cy); c.rotate(t * 0.25);
  for (let i = 0; i < 16; i++) { c.rotate(Math.PI * 2 / 16); const gr = c.createLinearGradient(0, 0, m * 0.9, 0); gr.addColorStop(0, `rgba(255,230,160,${0.5 * k})`); gr.addColorStop(1, 'rgba(255,230,160,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(0, 0); c.lineTo(m * 0.9, -m * 0.025 * (1 + k)); c.lineTo(m * 0.9, m * 0.025 * (1 + k)); c.closePath(); c.fill(); }
  c.restore();
  // core
  const rad = m * (0.06 + 0.18 * k + 0.02 * Math.sin(t * 8)); const gr = c.createRadialGradient(cx, cy, 0, cx, cy, rad * 3);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,230,150,0.9)'); gr.addColorStop(0.5, 'rgba(70,215,255,0.4)'); gr.addColorStop(1, 'rgba(70,215,255,0)'); c.fillStyle = gr; c.beginPath(); c.arc(cx, cy, rad * 3, 0, Math.PI * 2); c.fill();
  // shock rings
  for (let i = 0; i < 4; i++) { const ph = ((t * 0.5 + i / 4) % 1); c.strokeStyle = `rgba(160,235,255,${(1 - ph) * 0.7 * k})`; c.lineWidth = 4 + 10 * (1 - ph); c.beginPath(); c.arc(cx, cy, ph * m * 0.9, 0, Math.PI * 2); c.stroke(); }
  if (t > 6) { c.fillStyle = `rgba(255,255,255,${Math.max(0, 1 - (t - 6) * 0.5) * Math.min(1, (t - 6) * 3)})`; c.fillRect(0, 0, w, h); }
  c.restore();
}
