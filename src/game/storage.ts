import { PDef } from './sim';
import { ACHIEVEMENTS } from './data';
import { LEVELS, BLUEPRINT_LEVELS } from './levels';

export interface LevelRec { stars: number; time: number; exp: number; hints: number }
export interface HistItem { n: number; level: string; result: 'success' | 'fail' | 'partial'; note: string; at: number }
export interface Slot { name: string; at: number; pieces: PDef[]; w?: number; h?: number }
export interface Save {
  unlocked: number; levels: Record<number, LevelRec>; facts: string[]; seen: string[]; blueprints: number[]; ach: string[];
  totalExp: number; history: HistItem[]; sandbox: Slot[]; finalDone: boolean; last: number; tutorial: boolean;
  audio: { master: number; music: number; sfx: number; muted: boolean };
}
const KEY = 'unfinished-machine-save-v1';
const fresh = (): Save => ({
  unlocked: 1, levels: {}, facts: [], seen: [], blueprints: [], ach: [], totalExp: 0, history: [], sandbox: [], finalDone: false, last: 1, tutorial: false,
  audio: { master: 0.8, music: 0.6, sfx: 0.8, muted: false },
});
function load(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...fresh(), ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return fresh();
}
export const S: Save = load();
export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* ignore */ }
}
export function resetSave() {
  Object.assign(S, fresh()); persist();
}
export const knownFacts = () => new Set(S.facts);
export function addFacts(keys: string[]) {
  for (const k of keys) if (!S.facts.includes(k)) S.facts.push(k);
  persist();
}
export function addSeen(ids: string[]) {
  let ch = false;
  for (const k of ids) if (!S.seen.includes(k)) { S.seen.push(k); ch = true; }
  if (ch) persist();
}
export function totalStars() { return Object.values(S.levels).reduce((a, r) => a + r.stars, 0); }
export function worldDone(w: number) {
  return LEVELS.filter((l) => l.world === w).every((l) => S.levels[l.id]);
}
export function pushHistory(h: HistItem) {
  S.history.unshift(h); if (S.history.length > 60) S.history.length = 60; persist();
}

export function checkAchievements(): string[] {
  const got: string[] = [];
  const give = (id: string, ok: boolean) => { if (ok && !S.ach.includes(id)) { S.ach.push(id); got.push(id); } };
  give('spark', !!S.levels[1]);
  give('tinker', S.totalExp >= 50);
  give('curious', S.facts.length >= 15);
  give('scholar', S.facts.length >= 30);
  give('gears', worldDone(2));
  give('pressure', worldDone(3));
  give('unknown', worldDone(4));
  give('collector', S.blueprints.length >= 5);
  give('cartographer', S.blueprints.length >= BLUEPRINT_LEVELS.length);
  give('perfect', Object.values(S.levels).some((r) => r.stars >= 3 && r.hints === 0));
  give('stars', totalStars() >= 30);
  give('awake', S.finalDone);
  if (got.length) persist();
  return got;
}
export const achName = (id: string) => ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id;
