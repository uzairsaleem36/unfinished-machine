import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine, Result, Snap } from '../game/engine';
import { LevelDef, BLUEPRINT_LEVELS, WORLDS, LEVELS } from '../game/levels';
import { CATALOG, CAT_LIST } from '../game/sim';
import { FACTS, LORE } from '../game/data';
import { achName, S } from '../game/storage';
import { audio } from '../game/audio';
import { iconFor } from '../game/render';
import { Btn, Modal, Stars, fmtTime, keyName, factTitle } from './common';
import { Notebook, SettingsPanel, sessionNew } from './Panels';

interface Toast { id: number; kind: 'info' | 'good' | 'bad' | 'discover' | 'hint'; title?: string; text: string }
interface Props {
  level: LevelDef | null; compact?: boolean; onExit: () => void; onNext?: (l: LevelDef) => void; onLevels?: () => void; onCredits?: () => void;
  onEngine?: (e: Engine) => void; onSandbox?: () => void;
}
let tid = 1;

export function GameScreen({ level, compact, onExit, onNext, onLevels, onCredits, onEngine, onSandbox }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null); const eng = useRef<Engine | null>(null);
  const [snap, setSnap] = useState<Snap | null>(null); const [toasts, setToasts] = useState<Toast[]>([]);
  const [note, setNote] = useState(true); const [result, setResult] = useState<Result | null>(null);
  const [pause, setPause] = useState(false); const [panel, setPanel] = useState<null | 'settings' | 'notebook' | 'load' | 'save' | 'credits'>(null);
  const [family, setFamily] = useState('Energy'); const [saveName, setSaveName] = useState('');
  const pauseRef = useRef(false); const panelRef = useRef<string | null>(null);
  pauseRef.current = pause; panelRef.current = panel;

  const push = useCallback((text: string, kind: Toast['kind'], title?: string) => {
    const id = tid++; setToasts((t) => [...t.slice(-3), { id, kind, text, title }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'discover' ? 9000 : 6500);
  }, []);

  useEffect(() => {
    const cv = canvasRef.current!;
    const e = new Engine(cv, {
      onSnap: setSnap, onToast: (t, k) => push(t, k),
      onComplete: (r) => setResult(r),
      onPause: () => { if (panelRef.current) setPanel(null); else setPause(!pauseRef.current); },
      onBlueprint: (id) => { const i = BLUEPRINT_LEVELS.indexOf(id); push(LORE[i] ?? 'A blueprint fragment.', 'discover', '📜 Blueprint found'); },
      onFacts: (keys) => keys.slice(0, 3).forEach((k) => { sessionNew.add(k); push(FACTS[k].text, 'discover', '✦ ' + (factTitle(k) === 'Prism Core' || true ? factTitle(k) : '') + ' · Notebook updated'); }),
      onAch: (ids) => ids.forEach((id) => push(achName(id), 'good', '🏅 Achievement')),
    });
    eng.current = e; onEngine?.(e); (window as any).__eng = e;
    if (level) e.loadLevel(level); else e.loadSandbox();
    setNote(true); setResult(null); setPause(false);
    return () => { e.destroy(); eng.current = null; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level]);

  useEffect(() => { eng.current?.setPaused(pause || !!panel); }, [pause, panel]);
  useEffect(() => { if (snap && snap.experiments > 0) setNote(false); }, [snap?.experiments]); // eslint-disable-line
  useEffect(() => { if (!level) return; const t = setTimeout(() => setNote(false), 20000); return () => clearTimeout(t); }, [level]);

  const e = eng.current; const sel = snap?.selected;
  const act = (fn: (e: Engine) => void) => () => { const en = eng.current; if (en) fn(en); };
  const sandbox = !level;
  const goalText = level?.goal ?? 'Sandbox Laboratory: build anything. Nothing is wrong here.';
  const families = Array.from(new Set(CAT_LIST.filter((c) => c.key !== 'door').map((c) => c.fam)));
  const trayItems = snap ? (sandbox ? snap.tray.filter((t) => CATALOG[t.key].fam === family) : snap.tray) : [];
  const world = level ? WORLDS[level.world - 1] : null;

  return (
    <div className={`${compact ? 'relative w-full h-full' : 'fixed inset-0'} flex flex-col screen-in`} style={{ background: '#06080b' }}>
      {/* top bar */}
      {!compact && (
        <div className="flex items-center gap-2 px-2 py-1.5 sm:px-3" style={{ background: 'linear-gradient(180deg,#232a35,#12161d)', borderBottom: '1px solid #4a3a1f', boxShadow: '0 4px 14px rgba(0,0,0,0.6)' }}>
          <Btn variant="steel" onClick={() => setPause(true)} title="Pause (Esc)" className="!px-3">☰</Btn>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline gap-2 truncate">
              <span className="mono text-xs" style={{ color: world?.color ?? '#d6a850' }}>{level ? `LV ${level.id}` : 'LAB'}</span>
              <span className="panel-title text-base sm:text-lg truncate">{level?.name ?? 'Sandbox Laboratory'}</span>
            </div>
            <div className="text-[11px] sm:text-xs text-stone-300 truncate">🎯 {goalText}</div>
          </div>
          <div className="flex items-center gap-2 sm:gap-4 mono text-xs sm:text-sm text-amber-100">
            {level && <span title="Goals lit">💡 {snap?.goalsLit ?? 0}/{snap?.goalsTotal ?? 0}</span>}
            {level && <span title="Time">⏱ {fmtTime(snap?.elapsed ?? 0)}</span>}
            <span title="Experiments">🧪 {snap?.experiments ?? 0}</span>
          </div>
        </div>
      )}
      {/* canvas */}
      <div className="relative flex-1 min-h-0">
        <canvas ref={canvasRef} className="absolute inset-0" />
        <div className="vignette" />
        {/* lab note */}
        {note && level && !compact && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-[min(94%,560px)] toast-in" style={{ zIndex: 5 }}>
            <div className="rounded-lg px-3 py-2 text-sm flex gap-2 items-start" style={{ background: 'linear-gradient(180deg,#e9dcb8,#cdbc88)', color: '#2a2012', boxShadow: '0 6px 18px rgba(0,0,0,0.6)' }}>
              <span className="text-lg leading-none">📝</span><span className="flex-1 leading-snug">{level.intro}</span>
              <button className="font-bold opacity-60 hover:opacity-100" onClick={() => setNote(false)}>✕</button>
            </div>
          </div>
        )}
        {/* toasts */}
        <div className="absolute left-1/2 -translate-x-1/2 w-[min(94%,520px)] flex flex-col gap-2 pointer-events-none" style={{ bottom: 8, zIndex: 6 }}>
          {toasts.map((t) => (
            <div key={t.id} className="toast-in rounded-lg px-3 py-2 text-sm leading-snug" style={{
              background: t.kind === 'discover' ? 'linear-gradient(180deg,rgba(60,40,12,0.96),rgba(30,20,6,0.96))' : t.kind === 'bad' ? 'rgba(80,16,12,0.94)' : t.kind === 'good' ? 'rgba(14,60,36,0.94)' : t.kind === 'hint' ? 'rgba(14,44,66,0.95)' : 'rgba(20,24,32,0.94)',
              border: `1px solid ${t.kind === 'discover' ? '#e3b45c' : t.kind === 'bad' ? '#e5594a' : t.kind === 'good' ? '#3fd88a' : t.kind === 'hint' ? '#46d9ff' : '#4a5566'}`,
              boxShadow: t.kind === 'discover' ? '0 0 22px rgba(255,190,80,0.4)' : '0 4px 14px rgba(0,0,0,0.6)',
            }}>
              {t.title && <div className="text-xs font-bold tracking-wider mb-0.5" style={{ color: '#ffd27a' }}>{t.title}</div>}
              {t.kind === 'hint' && <span className="mr-1">💡</span>}{t.text}
            </div>
          ))}
        </div>
        {!compact && <div className="absolute right-2 top-2 text-[10px] text-stone-400 mono hidden md:block text-right leading-4 pointer-events-none">SPACE start/stop · R reset<br />E rotate · T toggle · DEL remove</div>}
      </div>

      {/* bottom panel */}
      <div className="px-2 pt-2 pb-2 sm:px-3" style={{ background: 'linear-gradient(180deg,#171c25,#0c0f14)', borderTop: '1px solid #4a3a1f', boxShadow: '0 -6px 18px rgba(0,0,0,0.6)', paddingBottom: 'max(8px, env(safe-area-inset-bottom))' }}>
        {sandbox && (
          <div className="flex gap-1 mb-2 overflow-x-auto pb-1">
            {families.map((f) => <button key={f} onClick={() => { audio.click(); setFamily(f); }} className={`px-2.5 py-1 rounded-md text-xs font-bold whitespace-nowrap ${family === f ? 'bg-amber-200 text-stone-900' : 'bg-stone-800 text-stone-300'}`}>{f}</button>)}
          </div>
        )}
        <div className="flex flex-wrap gap-2 mb-2 items-end min-h-[70px]" style={{ touchAction: 'none' }}>
          {trayItems.map((t) => {
            const c = CATALOG[t.key]; const nm = keyName(c.name, c.unknown, c.t);
            return (
              <div key={t.key} title={`${nm}: ${c.blurb}`} className={`tray-item ${snap?.armed === t.key ? 'armed' : ''} ${t.n <= 0 ? 'empty' : ''}`}
                onPointerDown={(ev) => { ev.preventDefault(); audio.unlock(); eng.current?.beginTrayDrag(t.key, ev); }}
                onMouseEnter={() => audio.hover()}>
                <img src={iconFor(t.key)} alt={nm} draggable={false} />
                {t.n !== Infinity && <span className="cnt">{t.n}</span>}
                <span className="lbl">{nm}</span>
              </div>
            );
          })}
          {trayItems.length === 0 && <div className="text-xs text-stone-500 italic py-4">Tray empty: everything you have is on the board.</div>}
          {sel && <div className="ml-auto text-xs text-amber-100 mono self-center hidden sm:block">▸ {keyName(sel.name, CATALOG[sel.k].unknown, CATALOG[sel.k].t)}{sel.locked ? ' (fixed)' : ''}</div>}
        </div>
        <div className="flex gap-1.5 sm:gap-2 items-center flex-wrap">
          <Btn variant="go" className={`${snap?.running ? 'stop' : (snap?.experiments ?? 0) === 0 ? 'pulse' : ''} min-w-[110px]`} onClick={act((x) => x.toggleRun())}>{snap?.running ? '■ Stop' : '▶ Start'}</Btn>
          <Btn variant="steel" disabled={!sel?.rotatable} onClick={act((x) => x.rotateSelected())} title="Rotate (E / right-click)">⟳ <span className="hidden sm:inline">Rotate</span></Btn>
          <Btn variant="steel" disabled={!sel?.toggle} onClick={act((x) => x.toggleSelected())} title="Toggle (T)">⏻ {sel?.toggle ?? <span className="hidden sm:inline">Toggle</span>}</Btn>
          <Btn variant="steel" disabled={!sel?.removable} onClick={act((x) => x.removeSelected())} title="Remove (Del)">🗑 <span className="hidden sm:inline">Remove</span></Btn>
          <Btn variant="steel" onClick={act((x) => x.reset())} title="Reset experiment (R)">↺ <span className="hidden sm:inline">Reset</span></Btn>
          {level && <Btn variant="steel" className={snap?.hintGlow ? 'glow-hint' : ''} onClick={act((x) => x.hint())} title="Hint (affects stars)">💡 <span className="hidden sm:inline">Hint</span></Btn>}
          {sandbox && <><Btn variant="steel" onClick={() => setPanel('save')}>💾 <span className="hidden sm:inline">Save</span></Btn><Btn variant="steel" onClick={() => setPanel('load')}>📂 <span className="hidden sm:inline">Load</span></Btn></>}
          {compact && <Btn variant="steel" onClick={onExit} className="ml-auto">Done</Btn>}
          {!compact && <Btn variant="steel" className="ml-auto" onClick={() => setPanel('notebook')} title="Notebook">📓</Btn>}
        </div>
      </div>

      {/* pause */}
      {pause && !panel && (
        <Modal onClose={() => setPause(false)}>
          <div className="p-6 flex flex-col gap-3 items-stretch">
            <h2 className="panel-title text-3xl text-center mb-1">Paused</h2>
            <Btn onClick={() => setPause(false)}>Resume</Btn>
            <Btn variant="steel" onClick={() => { e?.reset(true); setPause(false); }}>Restart puzzle</Btn>
            <Btn variant="steel" onClick={() => setPanel('notebook')}>Notebook</Btn>
            <Btn variant="steel" onClick={() => setPanel('settings')}>Settings</Btn>
            <Btn variant="steel" onClick={() => { audio.transition(); onExit(); }}>Main menu</Btn>
          </div>
        </Modal>
      )}
      {panel === 'settings' && <SettingsPanel onClose={() => setPanel(null)} />}
      {panel === 'notebook' && <Notebook onClose={() => setPanel(null)} />}
      {panel === 'credits' && null}
      {panel === 'save' && (
        <Modal onClose={() => setPanel(null)}>
          <div className="p-5">
            <h2 className="panel-title text-2xl mb-3">Save machine</h2>
            <input value={saveName} onChange={(ev) => setSaveName(ev.target.value)} maxLength={28} placeholder="Name your machine" className="w-full rounded-md px-3 py-2 mb-3 text-stone-900 bg-amber-50 outline-none" style={{ userSelect: 'text' }} />
            <div className="flex gap-2"><Btn onClick={() => { eng.current?.saveSandbox(saveName.trim()); setSaveName(''); setPanel(null); }}>Save</Btn><Btn variant="steel" onClick={() => setPanel(null)}>Cancel</Btn></div>
          </div>
        </Modal>
      )}
      {panel === 'load' && (
        <Modal onClose={() => setPanel(null)}>
          <div className="p-5 scroll-y">
            <h2 className="panel-title text-2xl mb-3">Saved machines</h2>
            {S.sandbox.length === 0 && <p className="text-stone-400 text-sm italic mb-3">Nothing saved yet. Build something, then press Save.</p>}
            <ul className="space-y-2 mb-3">{S.sandbox.map((s, i) => (
              <li key={i} className="flex items-center gap-2 rounded-lg bg-stone-800/70 p-2">
                <div className="flex-1 min-w-0"><div className="font-bold truncate">{s.name}</div><div className="text-xs text-stone-400">{s.pieces.length} parts · {new Date(s.at).toLocaleDateString()}</div></div>
                <Btn onClick={() => { eng.current?.loadSandbox(s); setPanel(null); }} className="!py-1.5 !px-3">Load</Btn>
                <Btn variant="steel" onClick={() => { S.sandbox.splice(i, 1); localStorage.setItem('unfinished-machine-save-v1', JSON.stringify(S)); setPanel(null); setTimeout(() => setPanel('load'), 0); }} className="!py-1.5 !px-3">✕</Btn>
              </li>))}</ul>
            <Btn variant="steel" onClick={() => setPanel(null)}>Close</Btn>
          </div>
        </Modal>
      )}
      {result && <CompleteOverlay r={result} onNext={() => { const n = LEVELS[result.level.id]; if (n && onNext) onNext(n); else onLevels?.(); }} onReplay={() => { setResult(null); eng.current?.loadLevel(result.level); }} onLevels={onLevels} onMenu={onExit} onCredits={onCredits} onSandbox={onSandbox} />}
    </div>
  );
}

function CompleteOverlay({ r, onNext, onReplay, onLevels, onMenu, onCredits, onSandbox }: { r: Result; onNext: () => void; onReplay: () => void; onLevels?: () => void; onMenu: () => void; onCredits?: () => void; onSandbox?: () => void }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const ts: any[] = [];
    for (let i = 0; i < r.stars; i++) ts.push(setTimeout(() => { setShown(i + 1); audio.star(i); }, 500 + i * 550));
    if (r.worldUnlocked) ts.push(setTimeout(() => audio.worldUnlock(), 500 + r.stars * 550 + 200));
    return () => ts.forEach(clearTimeout);
  }, [r]);
  const prev = S.levels[r.level.id]; const world = WORLDS[r.level.world - 1];
  const rating = r.stars === 3 ? 'Master Inventor' : r.stars === 2 ? 'Skilled Tinkerer' : 'Persistent Experimenter';
  return (
    <Modal>
      <div className="p-6 text-center scroll-y relative overflow-hidden">
        <div className="absolute inset-0 shimmer opacity-30 pointer-events-none" />
        <div className="relative">
          <div className="text-xs mono tracking-[0.3em] mb-1" style={{ color: world.color }}>{r.final ? 'WORLD 5 · FINALE' : `LEVEL ${r.level.id} COMPLETE`}</div>
          <h2 className="panel-title text-3xl mb-1" style={{ textShadow: '0 0 20px rgba(255,190,80,0.5)' }}>{r.final ? 'The Machine Awakens' : 'Experiment Successful'}</h2>
          {r.final && <p className="text-sm text-stone-300 italic mb-3 leading-snug">Every gear turns. Every chamber sings. Somewhere deep below, something enormous opens its eyes. It was never unfinished. It was waiting for you.</p>}
          <div className="flex justify-center gap-2 my-3">
            {[0, 1, 2].map((i) => <div key={i} className={i < shown ? 'star-pop' : 'opacity-20'}><Stars n={i < shown ? 1 : 0} max={1} size={54} /></div>)}
          </div>
          <div className="text-amber-200 font-bold mb-3">{rating}</div>
          <div className="grid grid-cols-3 gap-2 mb-3 text-sm">
            <Stat label="Time" value={fmtTime(r.time)} sub={`par ${fmtTime(r.level.par.t)}`} ok={r.time <= r.level.par.t} />
            <Stat label="Experiments" value={String(r.exp)} sub={`par ${r.level.par.e}`} ok={r.exp <= r.level.par.e} />
            <Stat label="Hints" value={String(r.hints)} sub="par 0" ok={r.hints === 0} />
          </div>
          {prev && <div className="text-xs text-stone-400 mb-1 mono">Best: {fmtTime(prev.time)} · {prev.stars}★ {r.newBest ? '· new record!' : ''}</div>}
          {r.worldUnlocked > 0 && <div className="rounded-lg p-2 my-2 font-bold rise-in" style={{ background: 'rgba(255,170,60,0.15)', border: '1px solid #e3b45c', color: '#ffd27a' }}>🔓 New world unlocked: {WORLDS[r.worldUnlocked - 1].name}</div>}
          {r.ach.map((a) => <div key={a} className="text-sm text-green-300">🏅 {achName(a)}</div>)}
          <div className="flex gap-2 justify-center flex-wrap mt-4">
            {!r.final && <Btn onClick={onNext}>Next level ▶</Btn>}
            {r.final && onCredits && <Btn onClick={onCredits}>Credits</Btn>}
            {r.final && onSandbox && <Btn onClick={onSandbox}>Sandbox</Btn>}
            <Btn variant="steel" onClick={onReplay}>Replay</Btn>
            {onLevels && <Btn variant="steel" onClick={onLevels}>Levels</Btn>}
            <Btn variant="steel" onClick={onMenu}>Menu</Btn>
          </div>
        </div>
      </div>
    </Modal>
  );
}
const Stat = ({ label, value, sub, ok }: { label: string; value: string; sub: string; ok: boolean }) => (
  <div className="rounded-lg p-2" style={{ background: 'rgba(0,0,0,0.35)', border: `1px solid ${ok ? '#3fd88a66' : '#4a3a1f'}` }}>
    <div className="text-[10px] uppercase tracking-widest text-stone-400">{label}</div>
    <div className="mono text-xl text-amber-100">{value}</div>
    <div className={`text-[10px] mono ${ok ? 'text-green-400' : 'text-stone-500'}`}>{sub} {ok ? '✓' : ''}</div>
  </div>
);
