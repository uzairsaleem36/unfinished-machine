import { ReactNode, useEffect, useRef } from 'react';
import { audio } from '../game/audio';
import { drawMenuScene } from '../game/render';
import { ENTRIES, FACTS } from '../game/data';
import { S } from '../game/storage';

export function Btn({ children, onClick, className = '', variant = 'brass', disabled, title, sound = true, ...rest }: {
  children: ReactNode; onClick?: () => void; className?: string; variant?: 'brass' | 'steel' | 'go'; disabled?: boolean; title?: string; sound?: boolean; [k: string]: any;
}) {
  const cls = variant === 'brass' ? 'brass-btn' : variant === 'steel' ? 'steel-btn' : 'go-btn';
  return (
    <button
      {...rest}
      title={title}
      disabled={disabled}
      className={`${cls} ${className}`}
      onMouseEnter={() => !disabled && audio.hover()}
      onClick={() => { if (disabled) return; audio.unlock(); if (sound) audio.click(); onClick?.(); }}
    >{children}</button>
  );
}

export function Stars({ n, size = 18, max = 3 }: { n: number; size?: number; max?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${n} of ${max} stars`}>
      {Array.from({ length: max }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24">
          <path d="M12 2l2.9 6.6 7.1.7-5.4 4.7 1.6 7L12 17.3 5.8 21l1.6-7L2 9.3l7.1-.7z" fill={i < n ? '#ffd45c' : '#2a2f38'} stroke={i < n ? '#a8741a' : '#1a1e25'} strokeWidth="1.2" />
        </svg>
      ))}
    </span>
  );
}

export function GearIcon({ size = 60, className = '', color = '#d6a850' }: { size?: number; className?: string; color?: string }) {
  const teeth = 12; const pts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2; const s = (Math.PI * 2) / teeth;
    for (const [da, r] of [[-0.27, 38], [-0.13, 47], [0.13, 47], [0.27, 38]] as [number, number][]) { const an = a + da * s * 1.8; pts.push(`${50 + Math.cos(an) * r},${50 + Math.sin(an) * r}`); }
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className}>
      <polygon points={pts.join(' ')} fill={color} stroke="#3a2208" strokeWidth="2" />
      <circle cx="50" cy="50" r="26" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="2" />
      {[0, 1, 2, 3, 4, 5].map((i) => <circle key={i} cx={50 + Math.cos(i * 1.047) * 20} cy={50 + Math.sin(i * 1.047) * 20} r="5" fill="#0b0e13" />)}
      <circle cx="50" cy="50" r="9" fill="#2a2018" stroke="#3a2208" strokeWidth="2" />
    </svg>
  );
}

export function MenuBg({ dim = 0 }: { dim?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!; const c = cv.getContext('2d')!; let raf = 0; let t = 0; let last = performance.now();
    const resize = () => { const d = Math.min(window.devicePixelRatio || 1, 1.5); cv.width = innerWidth * d; cv.height = innerHeight * d; c.setTransform(d, 0, 0, d, 0, 0); };
    resize(); window.addEventListener('resize', resize);
    const loop = (n: number) => { raf = requestAnimationFrame(loop); t += Math.min(0.1, (n - last) / 1000); last = n; drawMenuScene(c, innerWidth, innerHeight, t); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); };
  }, []);
  return (<>
    <canvas ref={ref} className="fixed inset-0 w-full h-full" />
    {dim > 0 && <div className="fixed inset-0" style={{ background: `rgba(5,7,10,${dim})` }} />}
  </>);
}

export function Modal({ children, onClose, wide = false }: { children: ReactNode; onClose?: () => void; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3" style={{ background: 'rgba(3,5,8,0.72)', backdropFilter: 'blur(3px)' }} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className={`panel rise-in w-full ${wide ? 'max-w-3xl' : 'max-w-md'} max-h-[92vh] flex flex-col`}>{children}</div>
    </div>
  );
}

export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const entryKnown = (id: string) => (ENTRIES.find((e) => e.id === id)?.facts ?? []).some((k) => S.facts.includes(k));
export const keyName = (name: string, unknown?: boolean, t?: string) => (unknown && t && !entryKnown(t) ? '???' : name);
export const factTitle = (k: string) => ENTRIES.find((e) => e.id === FACTS[k]?.entry)?.name ?? 'Observation';
