// ============================================================================
// THE UNFINISHED MACHINE - simulation core (no DOM dependencies)
// Energy is a vector [aether, ember, lumen]. Aether/Ember travel through pipes
// (adjacent open ports only). Lumen travels as light beams across empty cells
// and bounces off mirrors. Gears form a mesh network solved separately.
// ============================================================================

export type Vec = [number, number, number];
export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const opp = (s: number) => (s + 2) & 3;
export const vsum = (v: Vec) => v[0] + v[1] + v[2];
const vz = (): Vec => [0, 0, 0];
const vcp = (v: Vec): Vec => [v[0], v[1], v[2]];
const vsc = (v: Vec, k: number): Vec => [v[0] * k, v[1] * k, v[2] * k];

export interface CatItem {
  key: string;
  t: string;
  name: string;
  fam: string;
  a: any;
  blurb: string;
  unknown?: boolean;
}
const C = (key: string, t: string, name: string, fam: string, a: any, blurb: string, unknown = false): CatItem => ({ key, t, name, fam, a, blurb, unknown });

export const CAT_LIST: CatItem[] = [
  C('gen_a', 'gen', 'Aether Generator', 'Energy', { v: [100, 0, 0] }, 'Pushes blue Aether out of its nozzle.'),
  C('gen_a50', 'gen', 'Aether Cell', 'Energy', { v: [50, 0, 0] }, 'A small, weak Aether source.'),
  C('gen_e', 'gen', 'Ember Furnace', 'Energy', { v: [0, 80, 0] }, 'Burns orange Ember.'),
  C('gen_l', 'gen', 'Lumen Lamp', 'Energy', { v: [0, 0, 100] }, 'Throws a beam of Lumen light.'),
  C('gen_t', 'gen', 'Triad Generator', 'Energy', { v: [100, 100, 100] }, 'Emits all three energies at once.'),
  C('pipe', 'pipe', 'Straight Pipe', 'Pipes', { bend: false }, 'Carries energy between its two open ends.'),
  C('elbow', 'pipe', 'Elbow Pipe', 'Pipes', { bend: true }, 'A pipe with a corner.'),
  C('split', 'split', 'Splitter', 'Pipes', { mode: 'y' }, 'Divides energy between outputs.'),
  C('wsplit', 'split', 'Weighted Splitter', 'Pipes', { mode: 'w' }, 'Divides energy unevenly.'),
  C('filt_a', 'filt', 'Aether Filter', 'Pipes', { f: 0 }, 'Accepts only Aether.'),
  C('filt_e', 'filt', 'Ember Filter', 'Pipes', { f: 1 }, 'Accepts only Ember.'),
  C('filt_l', 'filt', 'Lumen Filter', 'Pipes', { f: 2 }, 'Accepts only Lumen.'),
  C('mirror', 'mirror', 'Mirror', 'Optics', {}, 'Redirects beams of light.'),
  C('chamber', 'chamber', 'Pressure Chamber', 'Pressure', { target: 0, trig: 30 }, 'Stores pressure from its input.'),
  C('switch', 'switch', 'Switch', 'Switches', {}, 'A lever that gates a line.'),
  C('selector', 'selector', 'Selector', 'Switches', {}, 'A lever that chooses a path.'),
  C('recv', 'recv', 'Output Receiver', 'Receivers', { need: -1, min: 30 }, 'Wants energy. Accepts it on any side.'),
  C('gtarget', 'gtarget', 'Gear Receiver', 'Receivers', { dir: 1, teeth: 12, min: 1 }, 'Wants to be spun the right way.'),
  C('gearS', 'gear', 'Small Gear', 'Gears', { teeth: 8 }, '8 teeth.'),
  C('gearM', 'gear', 'Medium Gear', 'Gears', { teeth: 12 }, '12 teeth.'),
  C('gearL', 'gear', 'Large Gear', 'Gears', { teeth: 16 }, '16 teeth.'),
  C('gearC', 'gearC', 'Compound Gear', 'Gears', {}, 'Two gears on one shaft.'),
  C('motor', 'motor', 'Motor', 'Gears', { dir: 1 }, 'Turns clockwise when fed energy.'),
  C('motorR', 'motor', 'Reverse Motor', 'Gears', { dir: -1 }, 'Turns counter-clockwise when fed energy.'),
  C('clutch', 'clutch', 'Clutch Gear', 'Gears', {}, 'A gear that can be engaged or released.'),
  C('dynamo', 'dynamo', 'Dynamo', 'Gears', {}, 'A gear wrapped in coils.'),
  C('trans', 'trans', 'Prism Core', 'Unknown', {}, 'Something is humming inside.', true),
  C('warpA', 'warp', 'Twin Stone α', 'Unknown', { pair: 'ab', hue: 0 }, 'It feels connected to something.', true),
  C('warpB', 'warp', 'Twin Stone β', 'Unknown', { pair: 'ab', hue: 1 }, 'It feels connected to something.', true),
  C('warpC', 'warp', 'Twin Stone γ', 'Unknown', { pair: 'cd', hue: 2 }, 'It feels connected to something.', true),
  C('warpD', 'warp', 'Twin Stone δ', 'Unknown', { pair: 'cd', hue: 3 }, 'It feels connected to something.', true),
  C('pulse', 'pulse', 'Heartbeat Crystal', 'Unknown', {}, 'It seems to be alive.', true),
  C('inv', 'inv', 'Null Coil', 'Unknown', {}, 'A cold, dark coil.', true),
  C('door', 'door', 'Sealed Door', 'Machine', { link: '' }, 'A heavy door.'),
];
export const CATALOG: Record<string, CatItem> = Object.fromEntries(CAT_LIST.map((c) => [c.key, c]));
export const SANDBOX_KEYS = CAT_LIST.filter((c) => c.key !== 'door').map((c) => c.key);

export interface PState {
  p: number; mix: Vec; charge: number; lit: boolean; open: number; latched: boolean;
  omega: number; ang: number; jam: boolean; status: string; amt: number; need: number; steam: number; sum: Vec;
}
export interface Piece {
  id: number; k: string; t: string; x: number; y: number; r: number; on: boolean; locked: boolean; norot: boolean;
  uid?: string; a: any; inp: Vec[]; out: Vec[]; nxt: Vec[]; rt: PState;
  vx: number; vy: number; vr: number; glow: number; lever: number; pop: number; shake: number;
}
export interface Flow { x0: number; y0: number; x1: number; y1: number; v: Vec; side: number; beam: boolean }
export interface Leak { x: number; y: number; v: Vec; side: number }

export interface PDef { k: string; x: number; y: number; r?: number; on?: boolean; uid?: string; a?: any; locked?: boolean; rot?: boolean }

export function makePiece(id: number, k: string, x: number, y: number, r = 0, o: Partial<PDef> = {}): Piece {
  const cat = CATALOG[k];
  if (!cat) throw new Error('Unknown catalog key ' + k);
  const a = { ...cat.a, ...(o.a || {}) };
  let on = false;
  if (cat.t === 'gen') on = true;
  if (o.on !== undefined) on = o.on;
  const z = () => [vz(), vz(), vz(), vz()];
  return {
    id, k, t: cat.t, x, y, r: ((r % 4) + 4) % 4, on, locked: !!o.locked, norot: !!o.locked && !o.rot, uid: o.uid, a,
    inp: z(), out: z(), nxt: z(),
    rt: { p: 0, mix: [1, 0, 0], charge: 0, lit: false, open: 0, latched: false, omega: 0, ang: Math.random() * 6, jam: false, status: '', amt: 0, need: 0, steam: 0, sum: vz() },
    vx: x, vy: y, vr: r, glow: 0, lever: on ? 1 : 0, pop: 0, shake: 0,
  };
}

export const MIRROR_SLASH: Record<number, number> = { 3: 0, 0: 3, 1: 2, 2: 1 };
export const MIRROR_BACK: Record<number, number> = { 3: 2, 2: 3, 0: 1, 1: 0 };
export const mirrorOut = (r: number, side: number) => ((r & 1) === 0 ? MIRROR_SLASH : MIRROR_BACK)[side];

export function teethOnSide(p: Piece, side: number): number {
  const b = (side - p.r + 4) & 3;
  switch (p.t) {
    case 'gear': return p.a.teeth;
    case 'gearC': return b === 3 ? 16 : b === 1 ? 8 : 0;
    case 'motor': case 'dynamo': return 12;
    case 'clutch': return p.on ? 12 : 0;
    case 'gtarget': return p.a.teeth || 12;
    default: return 0;
  }
}
export const isGearLike = (p: Piece) => ['gear', 'gearC', 'motor', 'dynamo', 'clutch', 'gtarget'].includes(p.t);

export class Board {
  w: number; h: number; walls: boolean[]; cells: (Piece | null)[]; pieces: Piece[] = []; nid = 1;
  running = false; time = 0; runT = 0; flows: Flow[] = []; leaks: Leak[] = [];
  known: Set<string>; fresh: string[] = []; winT = 0; won = false; jamAny = false; events: string[] = [];

  constructor(w: number, h: number, walls: [number, number][] = [], known: Set<string> = new Set()) {
    this.w = w; this.h = h; this.known = known;
    this.walls = new Array(w * h).fill(false);
    this.cells = new Array(w * h).fill(null);
    for (const [x, y] of walls) this.walls[y * w + x] = true;
  }
  inb(x: number, y: number) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  wallAt(x: number, y: number) { return !this.inb(x, y) || this.walls[y * this.w + x]; }
  at(x: number, y: number): Piece | null { return this.inb(x, y) ? this.cells[y * this.w + x] : null; }
  canPlace(x: number, y: number) { return this.inb(x, y) && !this.walls[y * this.w + x] && !this.cells[y * this.w + x]; }
  create(k: string, x: number, y: number, r = 0, o: Partial<PDef> = {}): Piece {
    const p = makePiece(this.nid++, k, x, y, r, o);
    this.pieces.push(p); this.cells[y * this.w + x] = p; return p;
  }
  remove(p: Piece) {
    this.cells[p.y * this.w + p.x] = null;
    this.pieces = this.pieces.filter((q) => q !== p);
  }
  moveTo(p: Piece, x: number, y: number) {
    this.cells[p.y * this.w + p.x] = null; p.x = x; p.y = y; this.cells[y * this.w + x] = p;
  }
  place(p: Piece, x: number, y: number) {
    p.x = x; p.y = y; this.cells[y * this.w + x] = p; if (!this.pieces.includes(p)) this.pieces.push(p);
  }
  ports(p: Piece): number[] {
    const rs = (b: number) => (b + p.r) & 3;
    switch (p.t) {
      case 'gen': case 'dynamo': return [rs(1)];
      case 'door': return [rs(1), rs(3)];
      case 'selector': return [rs(3), rs(1), rs(0)];
      case 'split': return p.a.mode === 'w' ? [rs(3), rs(1), rs(0)] : [rs(3), rs(0), rs(2)];
      case 'chamber': case 'filt': case 'switch': case 'trans': case 'pulse': case 'inv': return [rs(3), rs(1)];
      case 'motor': return [rs(3)];
      case 'pipe': return p.a.bend ? [rs(0), rs(1)] : [rs(1), rs(3)];
      case 'recv': case 'warp': return [0, 1, 2, 3];
      default: return [];
    }
  }
  swap(a: Piece, b: Piece) {
    const ax = a.x, ay = a.y;
    this.cells[a.y * this.w + a.x] = b; this.cells[b.y * this.w + b.x] = a;
    a.x = b.x; a.y = b.y; b.x = ax; b.y = ay;
  }
  byUid(uid?: string) { return uid ? this.pieces.find((p) => p.uid === uid) : undefined; }
  goals() { return this.pieces.filter((p) => p.a.goal); }
  rs(p: Piece, b: number) { return (b + p.r) & 3; }

  setRunning(on: boolean) {
    if (on === this.running) return;
    this.running = on; this.winT = 0; this.won = false;
    if (on) this.runT = 0;
    else for (const p of this.pieces) { p.rt.latched = false; p.rt.jam = false; }
  }

  // ---------------------------------------------------------------- acceptance
  private acc(p: Piece, side: number): number {
    const b = (side - p.r + 4) & 3;
    switch (p.t) {
      case 'pipe': return p.a.bend ? (b === 0 || b === 1 ? 1 : 0) : (b === 1 || b === 3 ? 1 : 0);
      case 'mirror': return 2;
      case 'split': case 'chamber': case 'filt': case 'switch': case 'selector': case 'trans': case 'pulse': case 'inv': case 'motor':
        return b === 3 ? 3 : 0;
      case 'recv': return 3;
      case 'door': return p.rt.open > 0.9 && (b === 1 || b === 3) ? 3 : 0;
      case 'warp': return b !== 1 ? 3 : 0;
      default: return 0;
    }
  }
  private partner(p: Piece) { return this.pieces.find((q) => q.t === 'warp' && q !== p && q.a.pair === p.a.pair); }
  private pulseOn() { return this.runT % 1 < 0.5; }

  private computeOut(p: Piece) {
    const o = p.out;
    for (let s = 0; s < 4; s++) o[s] = vz();
    const rs = (b: number) => (b + p.r) & 3;
    const inW = p.inp[rs(3)];
    const run = this.running;
    switch (p.t) {
      case 'gen': if (run && p.on) o[rs(1)] = vcp(p.a.v); break;
      case 'pipe': { const a = p.a.bend ? rs(0) : rs(1), b = p.a.bend ? rs(1) : rs(3); o[a] = vcp(p.inp[b]); o[b] = vcp(p.inp[a]); break; }
      case 'door': if (p.rt.open > 0.9) { const a = rs(1), b = rs(3); o[a] = vcp(p.inp[b]); o[b] = vcp(p.inp[a]); } break;
      case 'mirror': for (let s = 0; s < 4; s++) if (vsum(p.inp[s]) > 0) { const t = mirrorOut(p.r, s); const q = o[t]; q[0] += p.inp[s][0]; q[1] += p.inp[s][1]; q[2] += p.inp[s][2]; } break;
      case 'split':
        if (p.a.mode === 'w') { o[rs(1)] = vsc(inW, 0.75); o[rs(0)] = vsc(inW, 0.25); }
        else { o[rs(0)] = vsc(inW, 0.5); o[rs(2)] = vsc(inW, 0.5); }
        break;
      case 'chamber': if (!p.on && p.rt.p >= (p.a.trig ?? 30)) o[rs(1)] = vsc(p.rt.mix, p.rt.p); break;
      case 'filt': { const v = vz(); v[p.a.f] = inW[p.a.f]; o[rs(1)] = v; break; }
      case 'switch': if (p.on) o[rs(1)] = vcp(inW); break;
      case 'selector': o[p.on ? rs(0) : rs(1)] = vcp(inW); break;
      case 'trans': o[rs(1)] = [inW[2], inW[0], inW[1]]; break;
      case 'pulse': if (run && this.pulseOn()) o[rs(1)] = vsc(inW, 2); break;
      case 'inv': if (run && vsum(inW) < 5) o[rs(1)] = [0, 80, 0]; break;
      case 'warp': {
        const q = this.partner(p);
        if (q) { const v = vz(); for (let s = 0; s < 4; s++) if (((s - q.r + 4) & 3) !== 1) { v[0] += q.inp[s][0]; v[1] += q.inp[s][1]; v[2] += q.inp[s][2]; } o[rs(1)] = v; }
        break;
      }
      case 'dynamo': if (run) { const w = Math.min(100, Math.abs(p.rt.omega) * 35); if (w > 0.5) o[rs(1)] = [w, 0, 0]; } break;
    }
    for (let s = 0; s < 4; s++) { const v = o[s]; for (let c = 0; c < 3; c++) if (v[c] > 400) v[c] = 400; }
  }

  private route(from: Piece, side: number, vec: Vec, record: boolean) {
    let cx = from.x + DX[side], cy = from.y + DY[side];
    let v = vcp(vec);
    let beam = false;
    for (let guard = 0; guard < 64; guard++) {
      if (this.wallAt(cx, cy)) {
        if (record) this.flows.push({ x0: from.x + 0.5, y0: from.y + 0.5, x1: cx + 0.5 - DX[side] * 0.5, y1: cy + 0.5 - DY[side] * 0.5, v, side, beam });
        return;
      }
      const t = this.cells[cy * this.w + cx];
      if (!t) {
        if (v[2] < 0.5) {
          if (record) this.leaks.push({ x: cx + 0.5 - DX[side] * 0.5, y: cy + 0.5 - DY[side] * 0.5, v, side });
          return;
        }
        if (!beam && (v[0] > 0.5 || v[1] > 0.5) && record) this.leaks.push({ x: cx + 0.5 - DX[side] * 0.5, y: cy + 0.5 - DY[side] * 0.5, v: [v[0], v[1], 0], side });
        v = [0, 0, v[2]]; beam = true; cx += DX[side]; cy += DY[side]; continue;
      }
      const inSide = opp(side);
      const m = this.acc(t, inSide);
      const dv: Vec = [m & 1 ? v[0] : 0, m & 1 ? v[1] : 0, m & 2 ? v[2] : 0];
      if (record) {
        if (vsum(dv) > 0.01) this.flows.push({ x0: from.x + 0.5, y0: from.y + 0.5, x1: t.x + 0.5, y1: t.y + 0.5, v: dv, side, beam });
        if (vsum(dv) < vsum(v) - 0.5) this.leaks.push({ x: t.x + 0.5 - DX[side] * 0.5, y: t.y + 0.5 - DY[side] * 0.5, v: [v[0] - dv[0], v[1] - dv[1], v[2] - dv[2]], side });
      }
      if (vsum(dv) > 0.01) { const n = t.nxt[inSide]; n[0] += dv[0]; n[1] += dv[1]; n[2] += dv[2]; }
      return;
    }
  }

  private solveEnergy() {
    const ps = this.pieces;
    for (let it = 0; it < 50; it++) {
      for (const p of ps) this.computeOut(p);
      for (const p of ps) for (let s = 0; s < 4; s++) { const n = p.nxt[s]; n[0] = n[1] = n[2] = 0; }
      for (const p of ps) for (let s = 0; s < 4; s++) if (vsum(p.out[s]) > 0.01) this.route(p, s, p.out[s], false);
      let changed = false;
      for (const p of ps) {
        for (let s = 0; s < 4; s++) {
          const a = p.inp[s], b = p.nxt[s];
          if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) > 0.01) changed = true;
        }
        const t = p.inp; p.inp = p.nxt; p.nxt = t;
      }
      if (!changed) break;
    }
    for (const p of ps) this.computeOut(p);
    this.flows.length = 0; this.leaks.length = 0;
    for (const p of ps) for (let s = 0; s < 4; s++) if (vsum(p.out[s]) > 0.01) this.route(p, s, p.out[s], true);
  }

  private motorPowered(p: Piece) {
    return this.running && vsum(p.inp[this.rs(p, 3)]) >= 20;
  }

  private solveGears() {
    const gl = this.pieces.filter(isGearLike);
    for (const p of gl) { p.rt.omega = 0; p.rt.jam = false; }
    this.jamAny = false;
    const seen = new Set<number>();
    for (const start of gl) {
      if (seen.has(start.id)) continue;
      const comp: Piece[] = []; const stack = [start]; seen.add(start.id);
      const edges: [Piece, Piece, number, number][] = [];
      while (stack.length) {
        const c = stack.pop()!; comp.push(c);
        for (let s = 0; s < 4; s++) {
          const n = this.at(c.x + DX[s], c.y + DY[s]);
          if (!n || !isGearLike(n)) continue;
          const tc = teethOnSide(c, s), tn = teethOnSide(n, opp(s));
          if (!tc || !tn) continue;
          edges.push([c, n, tc, tn]);
          if (!seen.has(n.id)) { seen.add(n.id); stack.push(n); }
        }
      }
      const seeds = comp.filter((p) => p.t === 'motor' && this.motorPowered(p));
      if (!seeds.length) continue;
      const w = new Map<number, number>();
      const s0 = seeds[0]; w.set(s0.id, s0.a.dir * 2);
      const q = [s0];
      while (q.length) {
        const c = q.shift()!;
        for (const [a, b, ta, tb] of edges) {
          if (a !== c) continue;
          if (!w.has(b.id)) { w.set(b.id, -w.get(a.id)! * ta / tb); q.push(b); }
        }
      }
      let jam = false;
      for (const [a, b, ta, tb] of edges) {
        const wa = w.get(a.id), wb = w.get(b.id);
        if (wa === undefined || wb === undefined) continue;
        if (Math.abs(wb + wa * ta / tb) > 0.01) jam = true;
      }
      for (const m of seeds) if (Math.abs((w.get(m.id) ?? 0) - m.a.dir * 2) > 0.01) jam = true;
      for (const p of comp) {
        if (jam) { p.rt.jam = true; p.rt.omega = 0; } else p.rt.omega = w.get(p.id) ?? 0;
      }
      if (jam) this.jamAny = true;
    }
  }

  private integrate(dt: number) {
    const run = this.running;
    for (const p of this.pieces) {
      const rt = p.rt;
      let ok: boolean | null = null;
      const rs = (b: number) => (b + p.r) & 3;
      switch (p.t) {
        case 'chamber': {
          const inV = p.inp[rs(3)]; const tot = vsum(inV);
          rt.steam = 0;
          if (run) {
            if (tot > 1) { const m = vsc(inV, 1 / tot); rt.mix[0] += (m[0] - rt.mix[0]) * Math.min(1, dt * 6); rt.mix[1] += (m[1] - rt.mix[1]) * Math.min(1, dt * 6); rt.mix[2] += (m[2] - rt.mix[2]) * Math.min(1, dt * 6); }
            if (p.on) { if (rt.p > 1) rt.steam = 1; rt.p = Math.max(0, rt.p - 28 * dt); }
            else rt.p = Math.min(100, Math.max(0, rt.p + (Math.min(tot, 140) - rt.p) * 0.5 * dt));
          } else { if (rt.p > 1) rt.steam = 0.5; rt.p = Math.max(0, rt.p - 30 * dt); }
          if (p.a.target > 0) { ok = rt.p >= p.a.target; rt.status = ok ? 'ok' : tot < 1 ? 'none' : 'low'; rt.amt = rt.p; }
          break;
        }
        case 'recv': {
          const v = vz(); for (let s = 0; s < 4; s++) { v[0] += p.inp[s][0]; v[1] += p.inp[s][1]; v[2] += p.inp[s][2]; }
          rt.sum = v; const tot = vsum(v); const need = p.a.need;
          const amt = need < 0 ? tot : v[need]; rt.amt = amt; rt.need = need;
          const minV = p.a.min ?? 0;
          ok = amt >= minV - 0.01 && (p.a.max == null || amt <= p.a.max + 0.01) && (!p.a.pure || need < 0 || tot - amt < 1);
          rt.status = ok ? 'ok' : tot < 1 ? 'none' : (need >= 0 && amt < 1) ? 'wrongtype' : amt < minV ? 'low' : (p.a.max != null && amt > p.a.max) ? 'over' : 'impure';
          break;
        }
        case 'gtarget': {
          const w = rt.omega, sp = Math.abs(w);
          ok = w * p.a.dir > 0 && sp >= (p.a.min ?? 0) - 0.01 && (p.a.max == null || sp <= p.a.max + 0.01);
          rt.amt = sp; rt.status = ok ? 'ok' : rt.jam ? 'jam' : sp < 0.01 ? 'still' : w * p.a.dir < 0 ? 'wrongdir' : sp < (p.a.min ?? 0) ? 'slow' : 'fast';
          break;
        }
        case 'door': {
          const l = this.byUid(p.a.link);
          if (!run) rt.latched = false;
          else if (l && l.rt.lit) rt.latched = true;
          const tgt = rt.latched ? 1 : 0;
          rt.open += Math.sign(tgt - rt.open) * Math.min(Math.abs(tgt - rt.open), dt * 1.2);
          break;
        }
        default: break;
      }
      if (ok !== null) {
        if (run && ok) rt.charge = Math.min(1, rt.charge + dt * 2); else rt.charge = Math.max(0, rt.charge - dt * 3.5);
        rt.lit = rt.charge >= 1;
      }
      if (isGearLike(p)) rt.ang += rt.omega * dt;
      // visual smoothing
      p.vx += (p.x - p.vx) * Math.min(1, dt * 22); p.vy += (p.y - p.vy) * Math.min(1, dt * 22);
      let dr = p.r - p.vr; if (dr > 2) dr -= 4; if (dr < -2) dr += 4;
      p.vr = p.r - dr; p.vr += (p.r - p.vr) * Math.min(1, dt * 16);
      p.lever += ((p.on ? 1 : 0) - p.lever) * Math.min(1, dt * 14);
      p.pop = Math.max(0, p.pop - dt * 3); p.shake = Math.max(0, p.shake - dt * 3);
      let e = 0; for (let s = 0; s < 4; s++) e = Math.max(e, vsum(p.inp[s]), vsum(p.out[s]));
      if (p.t === 'gen' && run && p.on) e = vsum(p.a.v);
      p.glow += (Math.min(1, e / 60) - p.glow) * Math.min(1, dt * 6);
    }
    const goals = this.goals();
    if (run && goals.length && goals.every((g) => g.rt.lit)) { this.winT += dt; if (this.winT >= 1) this.won = true; } else this.winT = 0;
  }

  update(dt: number) {
    this.time += dt;
    if (this.running) this.runT += dt;
    this.solveEnergy(); this.solveGears();
    this.solveEnergy(); this.solveGears();
    this.solveEnergy();
    this.integrate(dt);
    this.observe();
  }

  // ---------------------------------------------------------------- discoveries
  private learn(k: string) {
    if (!this.known.has(k)) { this.known.add(k); this.fresh.push(k); }
  }
  private observe() {
    const run = this.running;
    for (const p of this.pieces) {
      const rs = (b: number) => (b + p.r) & 3;
      const inW = p.inp[rs(3)]; const tot = vsum(inW);
      switch (p.t) {
        case 'gen': if (run && p.on) this.learn('gen:run'); break;
        case 'pipe': for (let s = 0; s < 4; s++) if (vsum(p.inp[s]) > 1) this.learn('pipe:flow'); break;
        case 'mirror': for (let s = 0; s < 4; s++) if (p.inp[s][2] > 1) this.learn('mirror:turn'); break;
        case 'split': if (tot > 1) this.learn(p.a.mode === 'w' ? 'split:weighted' : 'split:half'); break;
        case 'chamber':
          if (p.rt.p > 10) this.learn('chamber:fill');
          if (!p.on && p.rt.p >= (p.a.trig ?? 30)) this.learn('chamber:out');
          if (p.on && run && p.rt.p > 5) this.learn('chamber:vent');
          break;
        case 'filt': if (inW[p.a.f] > 1) this.learn('filt:pass'); if (tot - inW[p.a.f] > 1) this.learn('filt:block'); break;
        case 'recv': if (p.rt.lit) this.learn('recv:lit'); break;
        case 'switch': if (tot > 1) this.learn(p.on ? 'switch:on' : 'switch:off'); break;
        case 'selector': if (tot > 1) this.learn(p.on ? 'selector:b' : 'selector:a'); break;
        case 'door': if (p.rt.open > 0.9) this.learn('door:open'); break;
        case 'motor': if (Math.abs(p.rt.omega) > 0.1) this.learn('motor:run'); break;
        case 'dynamo': if (p.out[rs(1)][0] > 1) this.learn('dynamo:out'); break;
        case 'gtarget': if (p.rt.lit) this.learn('gtarget:ok'); break;
        case 'clutch': if (p.on && Math.abs(p.rt.omega) > 0.1) this.learn('clutch:on'); break;
        case 'gearC': if (Math.abs(p.rt.omega) > 0.1) this.learn('gearC:turn'); break;
        case 'trans': if (inW[0] > 1) this.learn('trans:a'); if (inW[1] > 1) this.learn('trans:e'); if (inW[2] > 1) this.learn('trans:l'); break;
        case 'warp': {
          const q = this.partner(p);
          let into = 0; for (let s = 0; s < 4; s++) if (((s - p.r + 4) & 3) !== 1) into += vsum(p.inp[s]);
          if (into > 1) this.learn('warp:in');
          if (q && vsum(p.out[rs(1)]) > 1) this.learn('warp:out');
          break;
        }
        case 'pulse': if (tot > 1 && this.runT > 1.1) this.learn('pulse:beat'); break;
        case 'inv': if (run && tot < 5) this.learn('inv:dark'); else if (run && tot >= 5) this.learn('inv:block'); break;
      }
      if (isGearLike(p) && p.rt.omega !== 0) {
        this.learn('gear:turn');
        for (let s = 0; s < 4; s++) {
          const n = this.at(p.x + DX[s], p.y + DY[s]);
          if (n && isGearLike(n) && n.rt.omega !== 0) {
            const tc = teethOnSide(p, s), tn = teethOnSide(n, opp(s));
            if (tc && tn) { this.learn('gear:dir'); if (tc !== tn) this.learn('gear:ratio'); }
          }
        }
      }
      if (p.rt.jam) this.learn('gear:jam');
    }
    // pipes leaking
    if (run && this.leaks.some((l) => vsum(l.v) > 5)) this.learn('pipe:leak');
  }

  // ---------------------------------------------------------------- diagnostics
  diagnose(): string {
    if (this.jamAny) return 'The gears are jamming! Two drives are fighting each other, or a compound gear is locking a loop.';
    for (const g of this.goals()) {
      if (g.rt.lit) continue;
      const rt = g.rt;
      if (g.t === 'recv') {
        const nm = ['Aether', 'Ember', 'Lumen'][g.a.need] || 'energy';
        if (rt.status === 'none') return 'A receiver is starved. No energy is reaching it.';
        if (rt.status === 'wrongtype') return `A receiver needs ${nm}, but it is getting something else.`;
        if (rt.status === 'low') return `A receiver wants at least ${g.a.min} ${nm}, but is only getting ${Math.round(rt.amt)}.`;
        if (rt.status === 'over') return `A receiver is overloaded: ${Math.round(rt.amt)} is too much. It wants at most ${g.a.max}.`;
        if (rt.status === 'impure') return 'A receiver wants pure energy. Something else is mixed in.';
      } else if (g.t === 'gtarget') {
        if (rt.status === 'still') return 'A gear receiver is not turning. Is it meshed with a powered gear?';
        if (rt.status === 'wrongdir') return 'A gear receiver is turning the wrong way. Direction flips at every mesh.';
        if (rt.status === 'slow') return 'A gear receiver is turning too slowly. Gear sizes change speed.';
        if (rt.status === 'fast') return 'A gear receiver is turning too fast.';
      } else if (g.t === 'chamber') {
        if (rt.status === 'none') return 'A pressure chamber is getting no input, or its valve is open.';
        return 'A pressure chamber has not reached its target level yet.';
      }
    }
    if (this.leaks.some((l) => vsum(l.v) > 5)) return 'Energy is leaking from an open end. Pipes only connect through matching ports.';
    if (this.pieces.some((p) => p.t === 'door' && p.rt.open < 0.9)) return 'A door is still sealed. Something has to trigger it first.';
    return 'Almost there. Keep experimenting.';
  }

  layout(): PDef[] {
    return this.pieces.map((p) => ({ k: p.k, x: p.x, y: p.y, r: p.r, on: p.on, uid: p.uid, locked: p.locked }));
  }
}
