import { useState } from 'react';
import { audio } from '../game/audio';
import { ACHIEVEMENTS, ENTRIES, FACTS, LORE } from '../game/data';
import { S, persist, resetSave } from '../game/storage';
import { BLUEPRINT_LEVELS, LEVELS } from '../game/levels';
import { iconFor } from '../game/render';
import { Btn, Modal, entryKnown, keyName } from './common';

export const sessionNew = new Set<string>();

export function SettingsPanel({ onClose, onReset }: { onClose: () => void; onReset?: () => void }) {
  const [, force] = useState(0); const [confirm, setConfirm] = useState(false);
  const a = S.audio; const bump = () => force((n) => n + 1);
  const slider = (label: string, k: 'master' | 'music' | 'sfx') => (
    <label className="block mb-3">
      <div className="flex justify-between text-sm mb-1"><span>{label}</span><span className="mono text-amber-200">{Math.round(a[k] * 100)}%</span></div>
      <input type="range" min={0} max={100} value={Math.round(a[k] * 100)} className="w-full"
        onChange={(e) => { audio.unlock(); audio.setVolume(k, +e.target.value / 100); bump(); }}
        onPointerUp={() => { if (k === 'sfx') audio.place(); }} />
    </label>
  );
  const fs = () => { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch { /* ignore */ } };
  return (
    <Modal onClose={onClose}>
      <div className="p-5 scroll-y">
        <h2 className="panel-title text-2xl mb-4">Settings</h2>
        {slider('Master volume', 'master')}{slider('Music volume', 'music')}{slider('Sound effects volume', 'sfx')}
        <div className="flex gap-2 flex-wrap mb-4">
          <Btn variant="steel" onClick={() => { audio.setMuted(!a.muted); bump(); }}>{a.muted ? '🔇 Muted' : '🔊 Sound on'}</Btn>
          <Btn variant="steel" onClick={fs}>⛶ Fullscreen</Btn>
        </div>
        <h3 className="panel-title text-lg mb-1">Controls</h3>
        <ul className="text-sm text-stone-300 space-y-1 mb-4 leading-snug">
          <li><b className="text-amber-200">Drag</b> components from the tray onto the board, or tap a tray item then tap a cell.</li>
          <li><b className="text-amber-200">Tap</b> a piece to select it. Tap it <i>again</i> to flip levers, power and valves.</li>
          <li><b className="text-amber-200">Rotate:</b> right-click, the rotate button, or <span className="mono">E</span>.</li>
          <li><span className="mono text-amber-200">Space</span> start / stop · <span className="mono text-amber-200">R</span> reset · <span className="mono text-amber-200">Esc</span> pause · <span className="mono text-amber-200">Del</span> remove.</li>
          <li>Drag a piece off the board to return it to the tray.</li>
        </ul>
        <div className="flex gap-2 flex-wrap items-center">
          <Btn onClick={onClose}>Done</Btn>
          {!confirm ? <Btn variant="steel" onClick={() => setConfirm(true)}>Erase progress</Btn>
            : <Btn variant="steel" className="!text-red-300" onClick={() => { resetSave(); setConfirm(false); onReset?.(); onClose(); }}>Really erase everything?</Btn>}
        </div>
      </div>
    </Modal>
  );
}

export function Notebook({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'comp' | 'hist' | 'bp' | 'ach'>('comp'); const [open, setOpen] = useState<string | null>(null);
  const tabs: [typeof tab, string][] = [['comp', 'Components'], ['hist', 'Experiments'], ['bp', 'Blueprints'], ['ach', 'Feats']];
  return (
    <Modal onClose={onClose} wide>
      <div className="flex flex-col min-h-0" style={{ height: 'min(86vh, 720px)' }}>
        <div className="p-4 pb-2 flex items-center justify-between">
          <h2 className="panel-title text-2xl">📓 Laboratory Notebook</h2>
          <Btn variant="steel" onClick={onClose}>Close</Btn>
        </div>
        <div className="px-4 flex gap-1 flex-wrap">
          {tabs.map(([k, l]) => <button key={k} onClick={() => { audio.click(); setTab(k); }} className={`px-3 py-1.5 rounded-t-lg text-sm font-bold tracking-wide ${tab === k ? 'bg-amber-200/90 text-stone-900' : 'bg-stone-800 text-stone-300 hover:bg-stone-700'}`}>{l}</button>)}
        </div>
        <div className="flex-1 min-h-0 scroll-y p-4 m-3 mt-0 rounded-b-lg rounded-tr-lg" style={{ background: 'linear-gradient(180deg,#e9dcb8,#d3c392)', color: '#2a2012', boxShadow: 'inset 0 0 40px rgba(90,60,10,0.35)' }}>
          {tab === 'comp' && (
            <div className="grid gap-3 sm:grid-cols-2">
              {ENTRIES.map((e) => {
                const seen = S.seen.includes(e.id); const found = e.facts.filter((f) => S.facts.includes(f)).length; const nm = keyName(e.name, e.unknown, e.id);
                const isOpen = open === e.id;
                if (!seen && found === 0) return (
                  <div key={e.id} className="rounded-lg p-3 border-2 border-dashed border-stone-500/40 text-stone-500 flex items-center gap-3"><div className="w-12 h-12 rounded bg-stone-500/20 flex items-center justify-center text-2xl">?</div><div><div className="font-bold">Undiscovered</div><div className="text-xs">Keep exploring the laboratory.</div></div></div>
                );
                return (
                  <div key={e.id} className="rounded-lg p-3 border border-stone-700/40 bg-white/25 cursor-pointer" onClick={() => { audio.click(); setOpen(isOpen ? null : e.id); }}>
                    <div className="flex items-center gap-3">
                      <img src={iconFor(e.icon)} className="w-12 h-12 bg-stone-900 rounded-lg p-0.5" alt="" />
                      <div className="flex-1"><div className="font-bold text-lg leading-tight">{nm}</div><div className="text-xs mono">{found} / {e.facts.length} observations</div></div>
                      {e.facts.some((f) => sessionNew.has(f)) && <span className="text-[10px] font-bold bg-amber-600 text-white px-1.5 py-0.5 rounded shimmer">NEW</span>}
                    </div>
                    {isOpen && (
                      <ul className="mt-2 space-y-1.5 text-sm">
                        {found === 0 && e.sealed && <li className="italic text-stone-600">{e.sealed}</li>}
                        {e.facts.map((f) => S.facts.includes(f)
                          ? <li key={f} className="leading-snug">✦ {FACTS[f].text}</li>
                          : <li key={f} className="italic text-stone-500">· ??? <span className="text-xs">({FACTS[f].ask})</span></li>)}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {tab === 'hist' && (
            S.history.length === 0 ? <p className="italic">No experiments recorded yet. Every time you start the machine, the result is written here.</p> :
              <ul className="space-y-2">{S.history.map((h, i) => (
                <li key={i} className="flex gap-2 items-start text-sm border-b border-stone-700/20 pb-1.5">
                  <span className="mono text-xs pt-0.5 w-14 shrink-0">#{h.n}</span>
                  <span className={`font-bold w-14 shrink-0 ${h.result === 'success' ? 'text-green-800' : h.result === 'partial' ? 'text-amber-800' : 'text-red-800'}`}>{h.result === 'success' ? 'SUCCESS' : h.result === 'partial' ? 'PARTIAL' : 'FAILED'}</span>
                  <span className="flex-1 leading-snug"><b>{h.level}</b><br /><span className="text-stone-700">{h.note}</span></span>
                </li>))}</ul>
          )}
          {tab === 'bp' && (
            <div>
              <p className="text-sm mb-3 italic">Ten blueprint fragments are hidden in the laboratory. Faint shimmers on empty floor tiles give them away. Tap them.</p>
              <ul className="space-y-2">
                {BLUEPRINT_LEVELS.map((lv, i) => {
                  const got = S.blueprints.includes(lv);
                  return <li key={lv} className={`rounded-lg p-3 text-sm ${got ? 'bg-sky-100/60 border border-sky-800/40' : 'bg-stone-500/10 border border-dashed border-stone-500/40 text-stone-500'}`}>
                    {got ? <span className="font-semibold leading-snug">📜 {LORE[i]}</span> : <span>🔒 Fragment {i + 1}: hidden in World {LEVELS[lv - 1].world}…</span>}
                  </li>;
                })}
              </ul>
            </div>
          )}
          {tab === 'ach' && (
            <ul className="grid gap-2 sm:grid-cols-2">{ACHIEVEMENTS.map((a) => {
              const got = S.ach.includes(a.id);
              return <li key={a.id} className={`rounded-lg p-3 flex gap-3 items-center ${got ? 'bg-amber-100/70 border border-amber-800/40' : 'bg-stone-500/10 text-stone-500'}`}><span className="text-2xl">{got ? '🏅' : '🔒'}</span><div><div className="font-bold">{a.name}</div><div className="text-xs">{a.desc}</div></div></li>;
            })}</ul>
          )}
        </div>
      </div>
    </Modal>
  );
}

export function Credits({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose}>
      <div className="p-6 text-center scroll-y">
        <h2 className="panel-title text-3xl mb-1">The Unfinished Machine</h2>
        <p className="text-stone-400 text-sm mb-4 italic">Nobody knows who built it. Everyone who finds it feels like they should.</p>
        <p className="text-sm leading-relaxed text-stone-300 mb-4">Design, puzzles, code, animation and every sound in this game were generated procedurally: no image files, no audio files, no libraries beyond the browser itself. Canvas 2D draws the machinery. The Web Audio API plays the music and the clanks.</p>
        <p className="text-xs text-stone-500 mb-5">Thank you for experimenting.</p>
        <Btn onClick={onClose}>Back</Btn>
      </div>
    </Modal>
  );
}

export { persist, entryKnown };
