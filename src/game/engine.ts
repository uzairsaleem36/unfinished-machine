import { Board, Piece, PDef, CATALOG, makePiece, vsum, SANDBOX_KEYS, opp, DX, DY } from './sim';
import { LevelDef, buildBoard, LEVELS } from './levels';
import { Background, FX, Layout, drawBoardFrame, drawFlows, drawMeshes, drawPiece, drawBlueprint, drawGhost, drawFinale, glow } from './render';
import { audio } from './audio';
import { S, persist, addFacts, addSeen, pushHistory, knownFacts, checkAchievements } from './storage';

export interface Snap {
  running: boolean; sandbox: boolean; paused: boolean; levelId: number;
  selected: { name: string; k: string; rotatable: boolean; toggle: string | null; removable: boolean; locked: boolean } | null;
  tray: { key: string; n: number }[]; armed: string | null; experiments: number; elapsed: number; hints: number;
  goalsLit: number; goalsTotal: number; hintGlow: boolean; completed: boolean; finale: boolean;
}
export interface Result { level: LevelDef; time: number; exp: number; hints: number; stars: number; newBest: boolean; firstTime: boolean; worldUnlocked: number; ach: string[]; final: boolean }
export interface Hooks {
  onSnap: (s: Snap) => void;
  onToast: (text: string, kind: 'info' | 'good' | 'bad' | 'discover' | 'hint') => void;
  onComplete: (r: Result) => void;
  onPause: () => void;
  onBlueprint: (id: number) => void;
  onFacts: (keys: string[]) => void;
  onAch: (ids: string[]) => void;
}
interface Drag { piece: Piece | null; key: string | null; fromTray: boolean; ox: number; oy: number; or: number; sx: number; sy: number; moved: boolean; px: number; py: number; touch: boolean; wasSelected: boolean; vp: Piece | null }

const TOGGLES: Record<string, string> = { gen: 'Power', switch: 'Lever', selector: 'Lever', clutch: 'Engage', chamber: 'Valve' };

export class Engine {
  canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; hooks: Hooks;
  bg = new Background(); fx = new FX();
  board: Board = new Board(4, 4); level: LevelDef | null = null; sandbox = false;
  tray: Record<string, number> = {}; trayOrder: string[] = [];
  layout: Layout = { x: 0, y: 0, cell: 48, w: 0, h: 0 }; dpr = 1;
  selected: Piece | null = null; armed: string | null = null; drag: Drag | null = null; hover: [number, number] | null = null;
  raf = 0; last = 0; time = 0; acc = 0; ro?: ResizeObserver;
  paused = false; completed = false; elapsed = 0; experiments = 0; hintsUsed = 0; hintStage = 0; failStreak = 0; hintGlow = false;
  shake = 0; ghost: { k: string; x: number; y: number; r: number } | null = null; ghostUntil = 0;
  runDiag = false; ambT = 0; emitT = 0; finale = -1; blueprintFound = false; prevLit = new Map<number, boolean>(); prevOpen = new Map<number, number>(); prevJam = false;
  runStart = 0; prevPressure = 0; initial: PDef[] = []; interacted = false;

  constructor(canvas: HTMLCanvasElement, hooks: Hooks) {
    this.canvas = canvas; this.hooks = hooks; this.ctx = canvas.getContext('2d')!;
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('contextmenu', this.onCtx);
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    window.addEventListener('keydown', this.onKey);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas.parentElement || canvas);
    this.resize();
    this.last = performance.now(); this.raf = requestAnimationFrame(this.loop);
  }
  destroy() {
    cancelAnimationFrame(this.raf); this.ro?.disconnect();
    this.canvas.removeEventListener('pointerdown', this.onDown); this.canvas.removeEventListener('contextmenu', this.onCtx);
    window.removeEventListener('pointermove', this.onMove); window.removeEventListener('pointerup', this.onUp); window.removeEventListener('pointercancel', this.onUp); window.removeEventListener('keydown', this.onKey);
    audio.setMachine({ running: false, energy: 0, gears: 0, pressure: 0 });
  }

  // ------------------------------------------------------------------ loading
  loadLevel(level: LevelDef) {
    this.level = level; this.sandbox = false;
    const { board, tray } = buildBoard(level, knownFacts());
    this.board = board; this.tray = tray; this.trayOrder = Object.keys(level.tray);
    this.initial = []; this.resetStats(); this.afterLoad();
    addSeen([...level.fixed.map((f) => CATALOG[f.k].t), ...Object.keys(level.tray).map((k) => CATALOG[k].t)]);
    this.blueprintFound = S.blueprints.includes(level.id);
    audio.setWorld(level.world);
  }
  loadSandbox(slot?: { pieces: PDef[]; w?: number; h?: number }) {
    this.level = null; this.sandbox = true;
    const portrait = this.canvas.clientHeight > this.canvas.clientWidth * 1.1;
    const w = slot?.w ?? (portrait ? 8 : 12), h = slot?.h ?? (portrait ? 11 : 8);
    this.board = new Board(w, h, [], knownFacts());
    this.tray = {}; this.trayOrder = SANDBOX_KEYS;
    for (const k of SANDBOX_KEYS) this.tray[k] = Infinity;
    if (slot) for (const p of slot.pieces) if (p.x < w && p.y < h) this.board.create(p.k, p.x, p.y, p.r ?? 0, { on: p.on, uid: p.uid, a: p.a });
    this.resetStats(); this.afterLoad(); audio.setWorld(0);
  }
  private resetStats() {
    this.elapsed = 0; this.experiments = 0; this.hintsUsed = 0; this.hintStage = 0; this.failStreak = 0; this.hintGlow = false; this.completed = false; this.finale = -1;
    this.selected = null; this.armed = null; this.drag = null; this.ghost = null; this.paused = false; this.runDiag = false;
    this.prevLit.clear(); this.prevOpen.clear(); this.prevJam = false; this.fx.parts = [];
  }
  private afterLoad() { this.resize(); this.emit(); }

  /** Reset the experiment: put every piece back, stop the machine. Stats persist unless full. */
  reset(full = false) {
    if (this.running) this.finishExperiment(false, true);
    if (this.sandbox) {
      for (const p of [...this.board.pieces]) this.board.remove(p);
      this.board.setRunning(false); this.selected = null; audio.disconnect(); this.emit(); return;
    }
    const lvl = this.level!; const st = { e: this.experiments, t: this.elapsed, h: this.hintsUsed, hs: this.hintStage, fs: this.failStreak };
    this.loadLevel(lvl);
    if (!full) { this.experiments = st.e; this.elapsed = st.t; this.hintsUsed = st.h; this.hintStage = st.hs; this.failStreak = st.fs; }
    audio.shutdown(); this.emit();
  }
  get running() { return this.board.running; }
  setPaused(p: boolean) { this.paused = p; this.emit(); }

  // ------------------------------------------------------------------ layout
  resize() {
    const par = this.canvas.parentElement; if (!par) return;
    const cw = Math.max(50, par.clientWidth), ch = Math.max(50, par.clientHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = cw + 'px'; this.canvas.style.height = ch + 'px';
    this.canvas.width = Math.floor(cw * this.dpr); this.canvas.height = Math.floor(ch * this.dpr);
    const b = this.board; const m = 0.9;
    const cell = Math.max(24, Math.min(100, Math.floor(Math.min((cw - 16) / (b.w + m), (ch - 16) / (b.h + m)))));
    this.layout = { cell, w: cw, h: ch, x: Math.round((cw - cell * b.w) / 2), y: Math.round((ch - cell * b.h) / 2) };
    this.bg.resize(cw, ch);
  }
  private cellAt(cx: number, cy: number, touchOff = 0): { gx: number; gy: number; fx: number; fy: number; inside: boolean; near: boolean } {
    const r = this.canvas.getBoundingClientRect(); const L = this.layout;
    const fx = (cx - r.left - L.x) / L.cell, fy = (cy - r.top - L.y + touchOff) / L.cell;
    const gx = Math.floor(fx), gy = Math.floor(fy);
    return { gx, gy, fx, fy, inside: gx >= 0 && gy >= 0 && gx < this.board.w && gy < this.board.h, near: fx > -0.6 && fy > -0.6 && fx < this.board.w + 0.6 && fy < this.board.h + 0.6 };
  }

  // ------------------------------------------------------------------ input
  private onCtx = (e: Event) => { e.preventDefault(); };
  private onDown = (e: PointerEvent) => {
    audio.unlock(); if (this.paused || this.finale >= 0) return;
    this.interacted = true;
    const c = this.cellAt(e.clientX, e.clientY);
    if (e.button === 2) { const p = c.inside ? this.board.at(c.gx, c.gy) : null; if (p) { this.select(p); this.rotateSelected(); } return; }
    if (!c.inside) { this.select(null); this.armed = null; this.emit(); return; }
    const p = this.board.at(c.gx, c.gy);
    if (!p) {
      if (this.level?.blueprint && !this.blueprintFound && this.level.blueprint[0] === c.gx && this.level.blueprint[1] === c.gy && !this.armed) { this.collectBlueprint(); return; }
      if (this.armed) { this.placeFromTray(this.armed, c.gx, c.gy); return; }
      this.select(null); this.emit(); return;
    }
    const was = this.selected === p;
    this.select(p);
    this.drag = { piece: p, key: null, fromTray: false, ox: p.x, oy: p.y, or: p.r, sx: e.clientX, sy: e.clientY, moved: false, px: e.clientX, py: e.clientY, touch: e.pointerType === 'touch', wasSelected: was, vp: null };
  };
  beginTrayDrag(key: string, e: { clientX: number; clientY: number; pointerType: string }) {
    audio.unlock(); if (this.paused || this.finale >= 0) return;
    this.interacted = true;
    if ((this.tray[key] ?? 0) <= 0) { audio.fail(); return; }
    this.drag = { piece: null, key, fromTray: true, ox: 0, oy: 0, or: 0, sx: e.clientX, sy: e.clientY, moved: false, px: e.clientX, py: e.clientY, touch: e.pointerType === 'touch', wasSelected: false, vp: makePiece(0, key, 0, 0, 0) };
  }
  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d) { const c = this.cellAt(e.clientX, e.clientY); this.hover = c.inside ? [c.gx, c.gy] : null; return; }
    d.px = e.clientX; d.py = e.clientY;
    if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 7) {
      d.moved = true;
      if (!d.fromTray && d.piece) {
        if (d.piece.locked) { d.moved = false; d.piece = null; this.drag = null; return; }
        const hadConn = this.connections(d.piece) > 0;
        this.board.remove(d.piece); audio.pickup(); if (hadConn) audio.disconnect(); this.fx.ring(d.ox + 0.5, d.oy + 0.5, [255, 210, 120], 0.5);
      } else { audio.pickup(); }
    }
  };
  private onUp = (e: PointerEvent) => {
    const d = this.drag; if (!d) return; this.drag = null;
    d.px = e.clientX; d.py = e.clientY;
    const off = d.touch ? -this.layout.cell * 0.9 : 0;
    const c = this.cellAt(e.clientX, e.clientY, off);
    if (d.fromTray) {
      if (!d.moved) { this.armed = this.armed === d.key ? null : d.key; audio.select(); this.emit(); return; }
      if (c.inside && this.board.canPlace(c.gx, c.gy)) this.placeFromTray(d.key!, c.gx, c.gy);
      else { audio.disconnect(); this.emit(); }
      return;
    }
    const p = d.piece!;
    if (!d.moved) {
      if (d.wasSelected && TOGGLES[p.t]) this.toggle(p);
      this.emit(); return;
    }
    // dropped a lifted piece
    const home = () => { this.board.place(p, d.ox, d.oy); p.vx = d.ox; p.vy = d.oy; };
    if (c.inside) {
      const q = this.board.at(c.gx, c.gy);
      if (!q && this.board.canPlace(c.gx, c.gy)) { this.board.place(p, c.gx, c.gy); this.landed(p); }
      else if (q && !q.locked && q !== p) { this.board.remove(q); this.board.place(p, c.gx, c.gy); this.board.place(q, d.ox, d.oy); this.landed(p); this.landed(q, true); }
      else { home(); audio.disconnect(); }
    } else if (!c.near) {
      // returned to the tray
      if (this.tray[p.k] !== undefined && this.tray[p.k] !== Infinity) this.tray[p.k]++;
      if (this.selected === p) this.selected = null;
      audio.disconnect(); this.fx.spark(d.ox + 0.5, d.oy + 0.5, [255, 210, 120], 6);
    } else { home(); }
    this.emit();
  };
  private onKey = (e: KeyboardEvent) => {
    const tg = e.target as HTMLElement | null; if (tg && /INPUT|TEXTAREA|SELECT/.test(tg.tagName)) return;
    if (e.code === 'Escape') { this.hooks.onPause(); return; }
    if (this.paused || this.finale >= 0) return;
    if (e.code === 'Space') { e.preventDefault(); this.toggleRun(); }
    else if (e.code === 'KeyR') this.reset();
    else if (e.code === 'KeyE' || e.code === 'KeyQ') this.rotateSelected();
    else if (e.code === 'KeyT') this.toggleSelected();
    else if (e.code === 'Delete' || e.code === 'Backspace') this.removeSelected();
  };

  private connections(p: Piece) {
    let n = 0;
    for (const s of this.board.ports(p)) { const q = this.board.at(p.x + DX[s], p.y + DY[s]); if (q && this.board.ports(q).includes(opp(s))) n++; }
    return n;
  }
  private landed(p: Piece, quiet = false) {
    p.pop = 1; p.vx = p.x; p.vy = p.y;
    if (quiet) return;
    audio.place(); this.shake = Math.max(this.shake, 0.12);
    this.fx.spark(p.x + 0.5, p.y + 0.5, [255, 214, 140], 8, 1.6);
    if (this.connections(p) > 0) { audio.connect(); this.fx.ring(p.x + 0.5, p.y + 0.5, [120, 230, 255], 0.8); }
  }
  placeFromTray(key: string, x: number, y: number) {
    if ((this.tray[key] ?? 0) <= 0 || !this.board.canPlace(x, y)) { audio.fail(); return; }
    const p = this.board.create(key, x, y, 0); if (this.tray[key] !== Infinity) this.tray[key]--;
    this.landed(p); this.select(p);
    if (this.tray[key] !== Infinity && this.tray[key] <= 0) this.armed = null;
    this.emit();
  }
  select(p: Piece | null) { this.selected = p; if (p) audio.select(); this.emit(); }
  rotateSelected() {
    const p = this.selected; if (!p) return;
    if (p.norot) { audio.fail(); p.shake = 1; return; }
    p.r = (p.r + 1) & 3; audio.rotate(); this.fx.ring(p.x + 0.5, p.y + 0.5, [255, 214, 140], 0.5);
    if (p.t === 'mirror') audio.mirror(); this.emit();
  }
  toggleSelected() { if (this.selected && TOGGLES[this.selected.t]) this.toggle(this.selected); }
  toggle(p: Piece) {
    p.on = !p.on; audio.switch(); p.pop = 0.6; this.fx.spark(p.x + 0.5, p.y + 0.5, [255, 240, 160], 5, 1.5);
    if (p.t === 'gen' && p.on && this.running) audio.genStart();
    if (p.t === 'chamber' && p.on && this.running) audio.steam();
    if (p.t === 'clutch' && p.on && this.running) audio.gearStart();
    this.emit();
  }
  removeSelected() {
    const p = this.selected; if (!p || p.locked) { if (p) audio.fail(); return; }
    this.board.remove(p); if (this.tray[p.k] !== undefined && this.tray[p.k] !== Infinity) this.tray[p.k]++;
    this.selected = null; audio.disconnect(); this.fx.spark(p.x + 0.5, p.y + 0.5, [255, 210, 120], 8); this.emit();
  }
  private collectBlueprint() {
    const L = this.level!; this.blueprintFound = true; if (!S.blueprints.includes(L.id)) { S.blueprints.push(L.id); persist(); }
    const [x, y] = L.blueprint!; this.fx.confetti(x + 0.5, y + 0.5, 30); this.fx.ring(x + 0.5, y + 0.5, [120, 200, 255], 1.2); audio.blueprint();
    this.hooks.onBlueprint(L.id); const a = checkAchievements(); if (a.length) { this.hooks.onAch(a); audio.achievement(); }
  }

  // ------------------------------------------------------------------ simulation control
  toggleRun() {
    if (this.completed || this.finale >= 0) return;
    this.interacted = true;
    if (!this.running) {
      this.board.setRunning(true); this.runStart = this.time; this.runDiag = false;
      if (this.board.pieces.length === 0) { this.hooks.onToast('Nothing to run yet. Place some components.', 'info'); this.board.setRunning(false); return; }
      this.experiments++; S.totalExp++; persist();
      audio.genStart(); if (this.board.pieces.some((p) => p.t === 'motor')) setTimeout(() => audio.gearStart(), 300);
      this.fx.ring(this.layout.w / 2 / this.layout.cell, 0, [120, 230, 255], 0);
    } else {
      this.finishExperiment(false, true);
      this.board.setRunning(false); audio.shutdown();
    }
    this.emit();
  }
  private finishExperiment(success: boolean, user = false) {
    if (this.sandbox || !this.level) return;
    const goals = this.board.goals(); const lit = goals.filter((g) => g.rt.lit).length;
    if (!user && !success) return;
    const result = success ? 'success' : lit > 0 ? 'partial' : 'fail';
    const note = success ? 'Every goal satisfied. The machine hums.' : this.board.runT < 1.2 ? 'Stopped almost at once.' : this.board.diagnose();
    pushHistory({ n: this.experiments, level: `${this.level.id}. ${this.level.name}`, result, note, at: Date.now() });
    if (!success) {
      this.failStreak++;
      if (this.failStreak >= 3 && !this.hintGlow) { this.hintGlow = true; this.hooks.onToast('Stuck? The hint button can nudge you. Experiments are free.', 'hint'); }
    }
  }
  private complete() {
    if (this.completed) return; this.completed = true; this.finishExperiment(true);
    const L = this.level!;
    if (L.id === 0) { this.fx.confetti(this.board.goals()[0].x + 0.5, this.board.goals()[0].y + 0.5, 30); audio.success(); this.shake = 0.4; this.hooks.onToast('Tutorial machine complete! You are ready for the real thing.', 'good'); this.emit(); return; }
    const time = Math.round(this.elapsed); const exp = this.experiments; const hints = this.hintsUsed;
    const pts = (time <= L.par.t ? 1 : 0) + (exp <= L.par.e ? 1 : 0) + (hints === 0 ? 1 : 0); const stars = Math.max(1, pts);
    const prev = S.levels[L.id]; const first = !prev;
    const better = !prev || stars > prev.stars || (stars === prev.stars && time < prev.time);
    if (better) S.levels[L.id] = { stars: Math.max(stars, prev?.stars ?? 0), time: prev && stars < prev.stars ? prev.time : time, exp, hints };
    else if (prev) S.levels[L.id] = { ...prev, time: Math.min(prev.time, time) };
    const before = S.unlocked; S.unlocked = Math.max(S.unlocked, Math.min(25, L.id + 1)); S.last = Math.min(25, L.id + 1);
    const worldUnlocked = S.unlocked > before && LEVELS[S.unlocked - 1]?.world !== L.world ? LEVELS[S.unlocked - 1].world : 0;
    const final = L.id === 25; if (final) S.finalDone = true;
    persist(); const ach = checkAchievements();
    for (const g of this.board.goals()) this.fx.confetti(g.x + 0.5, g.y + 0.5, 24);
    this.shake = 0.6; audio.success();
    const res: Result = { level: L, time, exp, hints, stars, newBest: better, firstTime: first, worldUnlocked, ach, final };
    if (final) { this.finale = 0; audio.finale(); setTimeout(() => this.hooks.onComplete(res), 9800); }
    else setTimeout(() => { audio.complete(); this.hooks.onComplete(res); }, 1100);
    if (ach.length) this.hooks.onAch(ach);
    this.emit();
  }

  // ------------------------------------------------------------------ hints
  hint() {
    if (!this.level || this.completed) return;
    const L = this.level; this.hintsUsed++; this.hintGlow = false;
    const st = this.hintStage++;
    if (st < 2) { this.hooks.onToast(L.hints[st], 'hint'); }
    else {
      // find the next solution piece that is not correct yet
      const b = this.board;
      for (const s of L.solution) {
        const ex = s.uid ? b.byUid(s.uid) : undefined;
        if (ex) { if ((s.on !== undefined && ex.on !== s.on) || (s.r !== undefined && ex.r !== s.r && !ex.locked)) { this.ghost = { k: ex.k, x: ex.x, y: ex.y, r: s.r ?? ex.r }; this.ghostUntil = this.time + 8; this.hooks.onToast(s.on !== undefined && ex.on !== s.on ? 'Tap the highlighted piece to flip its lever or power.' : 'Rotate the highlighted piece.', 'hint'); return; } continue; }
        const at = b.at(s.x, s.y);
        if (at && at.k === s.k && (at.r === (s.r ?? 0) || at.locked)) continue;
        if (at && at.locked && at.k === s.k) { this.ghost = { k: s.k, x: s.x, y: s.y, r: s.r ?? 0 }; this.ghostUntil = this.time + 8; this.hooks.onToast('Rotate the highlighted piece.', 'hint'); return; }
        this.ghost = { k: s.k, x: s.x, y: s.y, r: s.r ?? 0 }; this.ghostUntil = this.time + 9;
        this.hooks.onToast(`Try placing a ${CATALOG[s.k].unknown && !knownFacts().has('x') ? 'component' : CATALOG[s.k].name} at the glowing spot.`, 'hint'); return;
      }
      this.hooks.onToast('Everything is placed. Check lever positions, then run the machine.', 'hint');
    }
    this.emit();
  }

  // ------------------------------------------------------------------ sandbox storage
  saveSandbox(name: string) {
    const slot = { name: name || `Machine ${S.sandbox.length + 1}`, at: Date.now(), pieces: this.board.layout(), w: this.board.w, h: this.board.h };
    S.sandbox.unshift(slot); if (S.sandbox.length > 12) S.sandbox.length = 12; persist(); this.hooks.onToast(`Saved "${slot.name}".`, 'good'); audio.success();
  }

  // ------------------------------------------------------------------ main loop
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    let dt = (now - this.last) / 1000; this.last = now; if (dt > 0.1) dt = 0.1;
    if (!this.paused) this.step(dt);
    this.render();
  };
  private step(dt: number) {
    this.time += dt; const b = this.board;
    if (!this.completed && !this.sandbox && this.interacted) this.elapsed += dt;
    b.update(dt); this.fx.update(dt);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    if (this.finale >= 0) { this.finale += dt; this.shake = Math.max(this.shake, Math.min(0.5, this.finale * 0.07)); }
    // discoveries
    if (b.fresh.length) {
      const keys = b.fresh.splice(0); addFacts(keys); this.hooks.onFacts(keys); audio.discover();
      const a = checkAchievements(); if (a.length) { this.hooks.onAch(a); audio.achievement(); }
    }
    // events: receivers lighting, doors, jams
    for (const p of b.pieces) {
      if (p.a.goal || p.t === 'recv' || p.t === 'gtarget' || p.t === 'chamber') {
        const was = this.prevLit.get(p.id) ?? false;
        if (p.rt.lit && !was && (p.t !== 'chamber' || p.a.target > 0)) { audio.success(); this.fx.ring(p.x + 0.5, p.y + 0.5, [140, 255, 180], 1.4); this.fx.spark(p.x + 0.5, p.y + 0.5, [160, 255, 190], 14, 3); this.shake = Math.max(this.shake, 0.25); }
        this.prevLit.set(p.id, p.rt.lit);
      }
      if (p.t === 'door') {
        const was = this.prevOpen.get(p.id) ?? 0;
        if (was < 0.02 && p.rt.open >= 0.02) { audio.door(); this.shake = Math.max(this.shake, 0.4); }
        if (was < 0.9 && p.rt.open >= 0.9) this.fx.spark(p.x + 0.5, p.y + 0.5, [255, 230, 160], 16, 2.5);
        this.prevOpen.set(p.id, p.rt.open);
      }
      if (p.t === 'chamber' && p.rt.steam > 0 && Math.random() < dt * 14) { this.fx.steam(p.x + 0.5, p.y + 0.1); if (Math.random() < 0.05) audio.steam(); }
      if (p.t === 'motor' && Math.abs(p.rt.omega) > 0.1 && Math.random() < dt * 6) this.fx.spark(p.x + 0.5, p.y + 0.5, [190, 230, 255], 1, 1.2);
      if (p.t === 'gen' && b.running && p.on && Math.random() < dt * 3) this.fx.spark(p.x + 0.5, p.y + 0.5, [255, 200, 120], 1, 0.9);
      if (p.t === 'gen' && p.on && b.running) { /* hum handled by setMachine */ }
    }
    if (b.jamAny && !this.prevJam) { audio.fail(); this.shake = Math.max(this.shake, 0.5); this.hooks.onToast('The gears jam!', 'bad'); }
    this.prevJam = b.jamAny;
    for (const l of b.leaks) if (vsum(l.v) > 5 && Math.random() < dt * 9) { const c = l.v[1] > l.v[0] ? [255, 150, 60] : [110, 220, 255]; this.fx.spark(l.x, l.y, c as [number, number, number], 1, 1.6); if (Math.random() < 0.08) audio.spark(); }
    // ambience
    this.ambT += dt;
    if (this.ambT > 0.12) {
      this.ambT = 0; let en = 0, gm = 0, gn = 0, pr = 0;
      for (const p of b.pieces) { if (p.t === 'gen' && p.on) en += vsum(p.a.v); if (p.t === 'recv' && p.rt.lit) en += 30; if (['gear', 'gearC', 'motor', 'dynamo', 'clutch', 'gtarget'].includes(p.t)) { gn++; if (Math.abs(p.rt.omega) > 0.1) gm++; } if (p.t === 'chamber') pr = Math.max(pr, p.rt.p / 100); if (p.rt.steam > 0) pr = Math.max(pr, 0.6); }
      audio.setMachine({ running: b.running, energy: Math.min(1, en / 300), gears: gn ? gm / gn : 0, pressure: pr });
      if (gm > 0 && Math.random() < 0.7) audio.gearTick();
      if (pr > 0.2 && b.running && Math.random() < 0.15) audio.pressure();
    }
    // auto diagnosis
    if (b.running && !this.runDiag && b.runT > 5 && !b.won && !this.completed && this.level) {
      this.runDiag = true; this.hooks.onToast(b.diagnose(), 'info');
    }
    if (b.won && !this.completed && this.level) this.complete();
    if (this.ghost && this.time > this.ghostUntil) this.ghost = null;
    this.emitT += dt; if (this.emitT > 0.25) { this.emitT = 0; this.emit(); }
  }

  emit() {
    const b = this.board; const g = b.goals(); const s = this.selected && b.pieces.includes(this.selected) ? this.selected : null;
    this.hooks.onSnap({
      running: b.running, sandbox: this.sandbox, paused: this.paused, levelId: this.level?.id ?? 0,
      selected: s ? { name: CATALOG[s.k].name, k: s.k, rotatable: !s.norot && !['gear', 'clutch', 'gtarget', 'recv'].includes(s.t), toggle: TOGGLES[s.t] ?? null, removable: !s.locked, locked: s.locked } : null,
      tray: this.trayOrder.map((k) => ({ key: k, n: this.tray[k] ?? 0 })), armed: this.armed, experiments: this.experiments, elapsed: this.elapsed, hints: this.hintsUsed,
      goalsLit: g.filter((x) => x.rt.lit).length, goalsTotal: g.length, hintGlow: this.hintGlow, completed: this.completed, finale: this.finale >= 0,
    });
  }

  // ------------------------------------------------------------------ rendering
  private render() {
    const c = this.ctx; const L = this.layout; const t = this.time; const b = this.board;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.bg.draw(c, t);
    c.save();
    const sh = this.shake * this.shake;
    c.translate(L.x + (Math.random() - 0.5) * sh * 22, L.y + (Math.random() - 0.5) * sh * 22); c.scale(L.cell, L.cell);
    drawBoardFrame(c, b, t, '#fff');
    if (this.level?.blueprint) drawBlueprint(c, this.level.blueprint[0], this.level.blueprint[1], t, this.blueprintFound, !!this.hover && this.hover[0] === this.level.blueprint[0] && this.hover[1] === this.level.blueprint[1]);
    // placement highlights
    const d = this.drag;
    if (d?.moved || this.armed) {
      const hc = d ? this.cellAt(d.px, d.py, d.touch ? -L.cell * 0.9 : 0) : null;
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.canPlace(x, y)) { const hot = hc && hc.gx === x && hc.gy === y; c.fillStyle = hot ? 'rgba(120,230,255,0.28)' : 'rgba(120,230,255,0.05)'; c.fillRect(x + 0.03, y + 0.03, 0.94, 0.94); if (hot) { c.strokeStyle = 'rgba(160,240,255,0.9)'; c.lineWidth = 0.04; c.strokeRect(x + 0.04, y + 0.04, 0.92, 0.92); } }
    } else if (this.hover && !this.drag && !b.at(this.hover[0], this.hover[1]) && !b.walls[this.hover[1] * b.w + this.hover[0]]) { c.fillStyle = 'rgba(255,220,150,0.05)'; c.fillRect(this.hover[0] + 0.03, this.hover[1] + 0.03, 0.94, 0.94); }
    drawMeshes(c, b, t);
    const env = { t, running: b.running, known: new Set<string>() };
    for (const p of b.pieces) { c.save(); c.translate(p.vx + 0.5, p.vy + 0.5); drawPiece(c, p, env); c.restore(); }
    drawFlows(c, b, t);
    // selection
    const s = this.selected;
    if (s && b.pieces.includes(s)) {
      c.save(); c.translate(s.vx + 0.5, s.vy + 0.5); c.strokeStyle = 'rgba(255,230,150,0.95)'; c.lineWidth = 0.04; c.setLineDash([0.12, 0.08]); c.lineDashOffset = -t * 0.3;
      c.beginPath(); c.roundRect ? c.roundRect(-0.5, -0.5, 1, 1, 0.12) : c.rect(-0.5, -0.5, 1, 1); c.stroke(); c.restore();
    }
    if (this.ghost) drawGhost(c, this.ghost.k, this.ghost.x, this.ghost.y, this.ghost.r, t);
    else if (this.level?.id === 1 && !this.interacted && this.time > 3) { const sp = this.level.solution[0]; drawGhost(c, sp.k, sp.x, sp.y, sp.r ?? 0, t); }
    this.fx.draw(c);
    // dragged piece
    if (d?.moved) {
      const p = d.piece ?? d.vp!; const r = this.canvas.getBoundingClientRect();
      const px = (d.px - r.left - L.x) / L.cell, py = (d.py - r.top - L.y) / L.cell + (d.touch ? -0.9 : 0);
      p.vx = px - 0.5; p.vy = py - 0.5; if (d.fromTray) p.vr = p.r = 0;
      c.save(); c.translate(px, py); c.scale(1.12, 1.12); glow(c, 0, 0, 0.9, [255, 214, 140], 0.35); drawPiece(c, p, { ...env, running: false }); c.restore();
    }
    c.restore();
    if (this.finale >= 0) drawFinale(c, L.w, L.h, this.finale);
  }
}
