import { useEffect, useRef, useState } from "react";
import { LEVELS, LevelDef, WORLDS } from "../game/levels";
import { S, totalStars } from "../game/storage";
import { audio } from "../game/audio";
import { Btn, GearIcon, MenuBg, Stars, fmtTime } from "./common";
import { GameScreen } from "./GameScreen";
import type { Engine } from "../game/engine";

export function Menu({
  onPlay,
  onContinue,
  onLevels,
  onSandbox,
  onNotebook,
  onHow,
  onSettings,
  onCredits,
}: Record<string, () => void>) {
  const title = ["UNFINISHED", "MACHINE"];
  const hasProgress = Object.keys(S.levels).length > 0;
  return (
    <div className="fixed inset-0 flex flex-col items-center justify-center screen-in overflow-hidden">
      <MenuBg />
      <div className="relative z-10 flex flex-col items-center px-4 w-full max-h-full overflow-y-auto scroll-y py-6">
        <div className="title-wrap text-center select-none">
          <div className="flex items-center justify-center gap-3 mb-1">
            <GearIcon size={34} className="spin-slow" color="#a8742a" />
            <span
              className="panel-title text-xl sm:text-2xl tracking-[0.5em]"
              style={{ color: "#e3b45c" }}
            >
              THE
            </span>
            <GearIcon size={34} className="spin-rev" color="#a8742a" />
          </div>
          {title.map((w, wi) => (
            <div
              key={w}
              className="font-black leading-none"
              style={{
                fontSize: "clamp(38px, 11vw, 112px)",
                letterSpacing: "0.04em",
                fontFamily: "Palatino, Georgia, serif",
              }}
            >
              {w.split("").map((ch, i) => (
                <span
                  key={i}
                  className="title-letter"
                  style={{ animationDelay: `${(wi * 10 + i) * 0.35}s` }}
                >
                  {ch}
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="mt-8 grid gap-2.5 w-[min(86vw,340px)]">
          {hasProgress ? (
            <Btn onClick={onContinue} className="!py-3.5 !text-lg">
              Continue · Level {S.last}
            </Btn>
          ) : (
            <Btn onClick={onPlay} className="!py-2.5 !text-lg">
              Play
            </Btn>
          )}
          {hasProgress && (
            <Btn variant="steel" onClick={onPlay}>
              New Game / Level 1
            </Btn>
          )}
          <Btn variant="steel" onClick={onLevels}>
            Level Select
          </Btn>
          <Btn variant="steel" onClick={onSandbox}>
            Sandbox Laboratory
          </Btn>
          <div className="grid grid-cols-2 gap-2.5">
            <Btn variant="steel" onClick={onNotebook}>
              📓 Notebook
            </Btn>
            <Btn variant="steel" onClick={onHow}>
              How to Play
            </Btn>
            <Btn variant="steel" onClick={onSettings}>
              Settings
            </Btn>
            <Btn variant="steel" onClick={onCredits}>
              Credits
            </Btn>
          </div>
        </div>
        {/* <div className="mt-5 text-xs mono text-stone-400 flex gap-4"><span>★ {totalStars()}/75</span><span>📜 {S.blueprints.length}/10</span><span>✦ {S.facts.length} observations</span></div> */}
      </div>
    </div>
  );
}

export function LevelSelect({
  onPick,
  onBack,
}: {
  onPick: (l: LevelDef) => void;
  onBack: () => void;
}) {
  return (
    <div className="fixed inset-0 flex flex-col screen-in">
      <MenuBg dim={0.55} />
      <div className="relative z-10 flex items-center gap-3 p-3 sm:p-4">
        <Btn variant="steel" onClick={onBack}>
          ◀ Menu
        </Btn>
        <h2 className="panel-title text-2xl sm:text-3xl flex-1">
          Level Select
        </h2>
        <div className="mono text-sm text-amber-200 flex gap-3">
          <span>★ {totalStars()}/75</span>
          <span>📜 {S.blueprints.length}/10</span>
        </div>
      </div>
      <div className="relative z-10 flex-1 min-h-0 scroll-y px-3 sm:px-6 pb-8">
        <div className="max-w-4xl mx-auto grid gap-4">
          {WORLDS.map((w) => {
            const lv = LEVELS.filter((l) => l.world === w.id);
            const locked = lv[0].id > S.unlocked;
            const done = lv.filter((l) => S.levels[l.id]).length;
            return (
              <div
                key={w.id}
                className="panel p-3 sm:p-4"
                style={{
                  borderColor: locked ? "#2a2f38" : w.color + "88",
                  opacity: locked ? 0.7 : 1,
                }}
              >
                <div className="flex items-baseline gap-3 mb-3 flex-wrap">
                  <span className="mono text-xs" style={{ color: w.color }}>
                    WORLD {w.id}
                  </span>
                  <span className="panel-title text-xl">{w.name}</span>
                  <span className="text-xs text-stone-400 italic flex-1">
                    {w.sub}
                  </span>
                  <span className="mono text-xs text-stone-300">
                    {locked ? "🔒 locked" : `${done}/5 complete`}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2 sm:gap-3">
                  {lv.map((l) => {
                    const rec = S.levels[l.id];
                    const lk = l.id > S.unlocked;
                    return (
                      <button
                        key={l.id}
                        disabled={lk}
                        onMouseEnter={() => !lk && audio.hover()}
                        onClick={() => {
                          audio.unlock();
                          audio.select();
                          onPick(l);
                        }}
                        className="lvl-btn rounded-xl py-2 px-1 flex flex-col items-center gap-0.5 relative"
                        style={{
                          background: lk
                            ? "linear-gradient(180deg,#1b2029,#10131a)"
                            : rec
                              ? `linear-gradient(180deg,${w.color}55,#1a1f27)`
                              : "linear-gradient(180deg,#3a4352,#1d232d)",
                          border: `1px solid ${lk ? "#252a33" : rec ? w.color : "#6a5a3a"}`,
                          boxShadow: lk
                            ? "none"
                            : "0 3px 10px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.12)",
                          cursor: lk ? "not-allowed" : "pointer",
                        }}
                        title={
                          lk
                            ? "Locked: finish the previous level"
                            : `${l.name}${rec ? ` · best ${fmtTime(rec.time)}` : ""}`
                        }
                      >
                        <span
                          className="mono text-xl sm:text-2xl font-bold"
                          style={{ color: lk ? "#4a5260" : "#ffe7ad" }}
                        >
                          {lk ? "🔒" : l.id}
                        </span>
                        <Stars n={rec?.stars ?? 0} size={14} />
                        <span className="text-[9px] sm:text-[10px] text-stone-300 leading-tight text-center h-5 overflow-hidden">
                          {lk ? "" : l.name}
                        </span>
                        {rec && (
                          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-green-500 text-green-950 text-[11px] font-black flex items-center justify-center border border-green-900">
                            ✓
                          </span>
                        )}
                        {S.blueprints.includes(l.id) && (
                          <span className="absolute -top-1.5 -left-1.5 text-xs">
                            📜
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const TUTORIAL: LevelDef = {
  id: 0,
  world: 1,
  name: "Tutorial Bench",
  goal: "Light the receiver.",
  intro: "",
  w: 6,
  h: 4,
  walls: [],
  fixed: [
    { k: "gen_a", x: 0, y: 1, r: 3, locked: true, rot: true },
    { k: "recv", x: 2, y: 3, a: { goal: true, min: 40, need: -1 } },
  ],
  tray: { pipe: 2, elbow: 1 },
  solution: [
    { k: "gen_a", x: 0, y: 1, r: 0 },
    { k: "pipe", x: 1, y: 1, r: 0 },
    { k: "elbow", x: 2, y: 1, r: 2 },
    { k: "pipe", x: 2, y: 2, r: 1 },
  ],
  hints: ["", ""],
  par: { t: 99, e: 9 },
};

export function HowTo({ onBack }: { onBack: () => void }) {
  const eng = useRef<Engine | null>(null);
  const [done, setDone] = useState([false, false, false, false]);
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const iv = setInterval(() => {
      const e = eng.current;
      if (!e) return;
      const b = e.board;
      const gen = b.pieces.find((p) => p.t === "gen");
      const placed = b.pieces.filter((p) => !p.locked).length;
      setDone([
        placed > 0,
        !!gen && gen.r === 0,
        placed >= 3,
        e.experiments > 0 && e.completed,
      ]);
    }, 300);
    return () => clearInterval(iv);
  }, []);
  const steps = [
    [
      "Drag",
      "Drag a pipe from the tray onto the board. (Or tap a tray item, then tap an empty cell.) Drag it off the board to put it back.",
    ],
    [
      "Rotate",
      "Tap the generator to select it, then press ⟳ Rotate (or right-click, or E) until its nozzle faces the pipe. Selected pieces show a dashed outline.",
    ],
    [
      "Connect",
      "Pipes carry energy only between open ends that face each other. Fit a straight pipe, an elbow, and another pipe to carry it to the receiver.",
    ],
    [
      "Simulate",
      "Press ▶ Start (or Space). Energy flows, the receiver charges and lights. Stop and reset (R) as often as you like. Experiments are free.",
    ],
  ];
  const tips = [
    [
      "🎯 Objectives",
      "Each level shows its goal at the top: light receivers, spin gear receivers the right way, fill chambers, or open doors. Numbers on receivers show what they need. “≥50” means at least 50; a “!” means no impurities.",
    ],
    [
      "🔍 Discovery",
      "Nothing is fully explained. Run the machine and watch. Whenever you learn something new, it is written in your 📓 Notebook. Unknown components have secrets: try them in different spots.",
    ],
    [
      "⚙ Gears",
      "Gears must touch. Each mesh reverses direction. Small gears spin faster than large ones. Two motors that disagree will jam the train.",
    ],
    [
      "⏻ Levers",
      "Select a generator, switch, clutch, or chamber, then tap it again (or press Toggle) to flip it.",
    ],
    [
      "☆ Stars",
      "Three stars come from: finishing quickly, using few experiments, and using no hints.",
    ],
    [
      "🧪 Sandbox",
      "The Sandbox Laboratory gives you every component with no limits. Save your creations and reload them later.",
    ],
  ];
  return (
    <div
      className="fixed inset-0 flex flex-col md:flex-row screen-in"
      style={{ background: "#06080b" }}
    >
      <div
        className="md:w-[380px] shrink-0 p-3 scroll-y max-h-[44vh] md:max-h-none"
        style={{
          background: "linear-gradient(180deg,#1a1f28,#0d1015)",
          borderRight: "1px solid #4a3a1f",
        }}
      >
        <div className="flex items-center gap-2 mb-2">
          <Btn variant="steel" onClick={onBack}>
            ◀ Back
          </Btn>
          <h2 className="panel-title text-2xl">How to Play</h2>
        </div>
        <ol className="space-y-2 mb-3">
          {steps.map(([t, d], i) => (
            <li
              key={t}
              className="rounded-lg p-2.5 text-sm leading-snug"
              style={{
                background: done[i]
                  ? "rgba(30,90,55,0.35)"
                  : "rgba(255,255,255,0.05)",
                border: `1px solid ${done[i] ? "#3fd88a" : "#3a3f4a"}`,
              }}
            >
              <div className="font-bold mb-0.5 text-amber-200">
                {done[i] ? "✔" : `${i + 1}.`} {t}
              </div>
              <div className="text-stone-300">{d}</div>
            </li>
          ))}
        </ol>
        <div className="flex gap-1 flex-wrap mb-2">
          {tips.map((t, i) => (
            <button
              key={t[0]}
              onClick={() => {
                audio.click();
                setTip(i);
              }}
              className={`px-2 py-1 rounded text-xs font-bold ${tip === i ? "bg-amber-200 text-stone-900" : "bg-stone-800 text-stone-300"}`}
            >
              {t[0]}
            </button>
          ))}
        </div>
        <div className="rounded-lg p-2.5 text-sm text-stone-300 bg-white/5 leading-snug">
          {tips[tip][1]}
        </div>
      </div>
      <div className="flex-1 min-h-0 min-w-0">
        <GameScreen
          level={TUTORIAL}
          compact
          onExit={onBack}
          onEngine={(e) => (eng.current = e)}
        />
      </div>
    </div>
  );
}
