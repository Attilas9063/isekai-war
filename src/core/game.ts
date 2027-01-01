import U from '../data/units.json';
import H from '../data/heroes.json';
import R from '../data/rules.json';
import N from '../data/nations.json';
import C from '../data/campaigns.json';
import { getWorld, type World } from './world';
export type UnitType = keyof typeof U; export type HeroId = keyof typeof H;
export const UNITS = U, HEROES = H as Record<HeroId, { name: string; gold: number; atk: number; def: number; hp: number; aura: { hp?: number; def?: number; atk?: number; regen?: number }; text: string; title: string; story: string }>, RULES = R;
export const UNIT_TYPES = Object.keys(U) as UnitType[], HERO_IDS = Object.keys(H) as HeroId[];
export interface Unit { id: number; n: number; type: UnitType; at: number; dmg: number; moved: boolean; attacked: boolean; hero: HeroId | null }
export interface Nation { gold: number; ind: number; alive: boolean; /** 每國一位英雄；lost 代表戰敗，到第 back 回合才能在首都重新招募 */ hero: { id: HeroId; state: 'ready' | 'field' | 'lost'; back: number } }
/** conquest 攻陷全部首都；dominion 統治全部領地；annihilate 消滅所有敵軍；story 依劇情章節 */
export type Mode = 'conquest' | 'dominion' | 'annihilate' | 'story';
export const MODES: Mode[] = ['conquest', 'dominion', 'annihilate'];
/** 劇情進度：目前章節、本章開始回合 */
export interface Story { ch: number; since: number }
/** states：須全部佔領的省名；gone：須滅亡的國家 */
export interface Goal { land?: number; capitals?: number[]; hold?: number; states?: string[]; gone?: number }
/** 只在帝國劇情登場的王室，接在八國之後；首都與帝國同為艾倫堡 */
export const CROWN = 8;
/** 開局改寫：各省歸屬，以及列出的部隊（帝國原有部隊全部取代） */
export interface Opening { land: Record<string, number>; gold: number; /** 各章依序開放的戰區（省名），累加 */ fronts: string[][]; units: [number, UnitType, string, HeroId?][] }
/** say／done 為對話；開頭寫「英雄代號:」時由該英雄說話，否則是本國英雄 */
export const CAMPAIGNS = C as unknown as { title: string; intro: string; setup?: Opening; chapters: { t: string; goal: Goal; say: string[]; done: string[] }[] }[];
export interface State { saveVersion: 5; mode: Mode; story: Story | null; map: string; rng: number; turn: number; player: number; current: number; owner: number[]; com: number[]; ind: number[]; units: Unit[]; nextId: number; nations: Nation[]; winner: number | null }
export type Command =
  | { type: 'MOVE'; unit: number; to: number } | { type: 'ATTACK'; unit: number; target: number }
  | { type: 'RECRUIT'; at: number; unitType: UnitType } | { type: 'HERO'; unit: number } | { type: 'TRANSFER'; unit: number; to: number }
  | { type: 'BUILD'; at: number; what: 'commerce' | 'industry' } | { type: 'END_TURN' };
export type Event =
  | { type: 'moved'; unit: number; n: number; path: number[] } | { type: 'captured'; at: number; n: number; from: number }
  | { type: 'hit'; from: number; to: number; unit: number; target: number; dmg: number; counter: number; killed: boolean; lost: boolean; n: number; tn: number }
  | { type: 'heroFell'; n: number; hero: HeroId; at: number; by: number } | { type: 'heroJoined'; n: number; hero: HeroId; at: number }
  | { type: 'healed'; n: number; list: [number, number][] } | { type: 'heroMoved'; n: number; hero: HeroId; at: number } | { type: 'recruited'; at: number; n: number; unitType: UnitType } | { type: 'built'; at: number; what: string }
  | { type: 'eliminated'; n: number } | { type: 'turn'; n: number; turn: number; gold: number; ind: number } | { type: 'chapter'; ch: number } | { type: 'victory'; n: number };

export const DEFAULT_HEROES = N.flatMap((x) => x.hero ? [x.hero] : []) as HeroId[];
/** 該國的首都；王室沒有自己的首都，以艾倫堡計 */
export const capitalOf = (w: World, n: number) => w.capitals[n === CROWN ? 0 : n];
export interface Setup { heroes?: HeroId[]; gold?: number; mode?: Mode }
export function newGame(map: string, player: number, seed: number, o: Setup = {}): State {
  const heroes = o.heroes ?? DEFAULT_HEROES;
  const w = getWorld(map);
  const s: State = { saveVersion: 5, mode: o.mode ?? 'conquest', story: o.mode === 'story' ? { ch: 0, since: 1 } : null, map, rng: seed | 0, turn: 1, player, current: player, owner: w.provinces.map((p) => p.owner), com: w.provinces.map(() => 0), ind: w.provinces.map(() => 0), units: [], nextId: 1, winner: null,
    nations: w.capitals.map((_, n) => ({ gold: o.gold ?? R.startGold, ind: R.startIndustry, alive: w.cast.includes(n), hero: { id: heroes[n], state: w.cast.includes(n) ? 'field' as const : 'ready' as const, back: 0 } })) };
  for (const n of w.cast) {
    const cap = w.capitals[n]; (['heavy', 'cavalry', 'archer', 'infantry'] as UnitType[]).forEach((t) => spawn(s, n, t, cap));
    // 各國兵力相同：離敵境最近的六座城市各有守軍
    const front = w.provinces.flatMap((p, i) => p.city === 'city' && p.owner === n ? [i] : []).map((i) => [frontDist(s, w, i), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[1]);
    const bag: UnitType[][] = [['infantry', 'cavalry'], ['infantry', 'archer'], ['infantry', 'infantry'], ['cavalry'], ['infantry']];
    for (let k = 0; k < (w.aid?.[n] ?? 0); k++) spawn(s, n, 'heavy', front[k % front.length]);
    bag.forEach((b, k) => b.forEach((t) => spawn(s, n, t, front[k % front.length])));
  }
  for (const n of w.cast) s.units.find((u) => u.n === n && u.type === 'heavy')!.hero = heroes[n];
  const open = s.story ? CAMPAIGNS[player].setup : undefined; if (open) {
    s.nations[CROWN] = { gold: open.gold, ind: R.startIndustry, alive: true, hero: { id: heroes[player], state: 'lost', back: 1e9 } };
    w.stateOf.forEach((k, i) => { const o = open.land[w.states[k].name]; if (o !== undefined) s.owner[i] = o; }); s.units = s.units.filter((u) => u.n !== player);
    for (const [n, t, at, h] of open.units) spawn(s, n, t, w.provinces.findIndex((p) => p.name === at)).hero = h ?? null;
  }
  return s;
}
function spawn(s: State, n: number, type: UnitType, at: number, tired = false) { const u: Unit = { id: s.nextId++, n, type, at, dmg: 0, moved: tired, attacked: tired, hero: null }; s.units.push(u); return u; }
export function frontDist(s: State, w: World, from: number) { const me = s.owner[from], seen = new Map([[from, 0]]), q = [from]; for (const c of q) { if (s.owner[c] !== me) return seen.get(c)!; for (const x of w.adj[c]) if (!seen.has(x)) { seen.set(x, seen.get(c)! + 1); q.push(x); } } return 99; }
function rand(s: State) { s.rng = s.rng + 0x6d2b79f5 | 0; let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

export const unitById = (s: State, id: number) => s.units.find((u) => u.id === id);
export const unitsAt = (s: State, p: number) => s.units.filter((u) => u.at === p);
export interface Stats { atk: number; def: number; max: number; hp: number; regen: number; auras: HeroId[] }
export function stats(s: State, u: Unit): Stats {
  const b = U[u.type], h = u.hero ? HEROES[u.hero] : null, near = getWorld(s.map).adj[u.at];
  let atk = b.atk + (h?.atk ?? 0), def = b.def + (h?.def ?? 0), max = b.hp + (h?.hp ?? 0), regen = 0; const auras: HeroId[] = [];
  for (const o of s.units) if (o.hero && o.n === u.n && o.id !== u.id && (o.at === u.at || near.includes(o.at))) { const a = HEROES[o.hero].aura; atk += a.atk ?? 0; def += a.def ?? 0; max += a.hp ?? 0; regen += a.regen ?? 0; auras.push(o.hero); }
  return { atk, def, max, hp: Math.max(1, max - u.dmg), regen, auras };
}
export function income(s: State, n: number) {
  const w = getWorld(s.map); let gold = 0, ind = 0;
  w.provinces.forEach((p, i) => { if (s.owner[i] === n) { gold += p.gold + s.com[i] * R.commerce.gain; ind += p.industry + s.ind[i] * R.industry.gain; } });
  for (const m of w.members) if (m.every((i) => s.owner[i] === n)) gold += R.stateBonusGold;
  return { gold, ind };
}
export const buildCost = (s: State, at: number, what: 'commerce' | 'industry') => { const r = R[what], l = (what === 'commerce' ? s.com : s.ind)[at]; return l >= r.max ? null : r.baseCost + r.stepCost * l; };

/** 帝國劇情的內戰期間（前四章）：帝國與王室只在帝國境內交戰，他國不介入 */
export const civilWar = (s: State) => !!s.story && s.nations.length > CROWN && s.story.ch < 4;
/** 內戰目前開放的行省 */
export const fronts = (s: State) => CAMPAIGNS[s.player].setup!.fronts.slice(0, s.story!.ch + 1).flat();
/** 內戰期間不可進入或攻擊的領地；自己的領土一律可通行 */
export function barred(s: State, n: number, p: number) { if (!civilWar(s)) return false; if (s.owner[p] === n) return false; const w = getWorld(s.map), inside = w.provinces[p].owner === s.player; if (n !== s.player && n !== CROWN) return inside; if (!inside || (n === CROWN && s.story!.ch === 0)) return true; return n === s.player && !fronts(s).includes(w.states[w.stateOf[p]].name); }
/** 可停留的領地 → 路徑（不含起點） */
export function reachable(s: State, u: Unit): Map<number, number[]> {
  const out = new Map<number, number[]>(); if (u.moved || u.attacked) return out;
  const w = getWorld(s.map), mov = U[u.type].move, count = new Map<number, number>(), foe = new Set<number>();
  for (const o of s.units) { count.set(o.at, (count.get(o.at) ?? 0) + 1); if (o.n !== u.n) foe.add(o.at); }
  const best = new Map<number, number>([[u.at, 0]]), paths = new Map<number, number[]>([[u.at, []]]); let open = [u.at];
  while (open.length) {
    open.sort((a, b) => best.get(a)! - best.get(b)!); const c = open.shift()!;
    if (c !== u.at && s.owner[c] !== u.n) continue; // 進入敵境即停下
    for (const q of w.adj[c]) {
      if (foe.has(q) || barred(s, u.n, q)) continue; let cost = best.get(c)! + Math.max(R.moveCost[w.provinces[q].terrain], w.strait[c].has(q) ? R.straitMove : 0);
      if (c === u.at) cost = Math.min(cost, mov); // 至少能走一步
      if (cost > mov || cost >= (best.get(q) ?? 99)) continue;
      best.set(q, cost); paths.set(q, [...paths.get(c)!, q]); open = open.filter((x) => x !== q); open.push(q);
    }
  }
  for (const [p, path] of paths) if (p !== u.at && (count.get(p) ?? 0) < R.stackLimit) out.set(p, path);
  return out;
}
export const dist = (w: World, a: number, b: number) => w.near[0][a].includes(b) ? 1 : w.near[1][a].includes(b) ? 2 : 9;
export const inRange = (w: World, t: UnitType, a: number, b: number) => { const d = dist(w, a, b), r = U[t].range; return d >= r[0] && d <= r[1]; };
/** 從某領地能打到的敵軍所在領地 */
export function attackable(s: State, u: Unit, from = u.at) { const w = getWorld(s.map), [lo, hi] = U[u.type].range, r: number[] = []; for (let d = lo; d <= hi; d++) r.push(...w.near[d - 1][from]); const foe = new Set(s.units.filter((o) => o.n !== u.n).map((o) => o.at)); return r.filter((p) => foe.has(p) && !barred(s, u.n, p)); }
/** 弓兵以外的攻擊者須先擊破非弓兵的前排 */
export function legalTargets(s: State, u: Unit, at: number) { const l = s.units.filter((o) => o.at === at && o.n !== u.n); if (u.type === 'archer') return l; const f = l.filter((o) => o.type !== 'archer'); return f.length ? f : l; }
function raw(s: State, a: Unit, d: Unit, from: number, hpA: number, flank: boolean) {
  const w = getWorld(s.map), A = stats(s, a), D = stats(s, d), p = w.provinces[d.at];
  const def = D.def * (1 + R.terrainDef[p.terrain] + (p.city ? R.cityDef[p.city] : 0));
  let m = .5 + .5 * hpA / A.max; if (w.river[from].has(d.at)) m *= R.riverAttack; if (w.strait[from].has(d.at)) m *= R.straitAttack;
  if (flank) { const k = w.adj[d.at].filter((q) => q !== from && s.units.some((o) => o.at === q && o.n === a.n && o.id !== a.id)).length; m *= 1 + Math.min(R.flankMax, k * R.flankStep); }
  return 2 * A.atk * A.atk / (A.atk + def) * m;
}
export interface Forecast { min: number; max: number; counterMin: number; counterMax: number; kills: boolean }
export function forecast(s: State, a: Unit, d: Unit, from = a.at): Forecast {
  const w = getWorld(s.map), x = raw(s, a, d, from, stats(s, a).hp, true), hp = stats(s, d).hp, min = Math.max(1, Math.round(x * .9)), max = Math.max(1, Math.round(x * 1.1));
  const can = inRange(w, d.type, d.at, from); const back = (taken: number) => can && hp > taken ? counterDmg(s, d, a, from, hp - taken) : 0;
  return { min, max, counterMin: Math.round(back(max) * .9), counterMax: Math.round(back(min) * 1.1), kills: min >= hp };
}
function counterDmg(s: State, d: Unit, a: Unit, from: number, hp: number) { const at = a.at; a.at = from; const v = raw(s, d, a, d.at, hp, false) * R.counter; a.at = at; return v; }
export function bestTarget(s: State, u: Unit, at: number, from = u.at) { let b: Unit | null = null, bs = -1e9; for (const t of legalTargets(s, u, at)) { const f = forecast(s, u, t, from), v = Math.min((f.min + f.max) / 2, stats(s, t).hp) - f.counterMax * .6 + (f.kills ? 40 : 0) + (t.hero ? 15 : 0); if (v > bs) { bs = v; b = t; } } return b; }

function remove(s: State, u: Unit, ev: Event[], by: number) { s.units = s.units.filter((x) => x !== u); if (u.hero) { const h = s.nations[u.n].hero; if (h.id === u.hero) { h.state = 'lost'; h.back = s.turn + R.heroReturn; } ev.push({ type: 'heroFell', n: u.n, hero: u.hero, at: u.at, by }); } }
/** 勝利條件與目前進度；全部達成即獲勝（劇情則進入下一章）。left 代表要降到 0 的數量 */
export interface Progress { text: string; now: number; need: number; unit: string; left?: boolean }
export function goals(s: State, n = s.player): Progress[] {
  const w = getWorld(s.map), caps = (l: number[]) => l.filter((i) => s.owner[w.capitals[i]] === n).length, land = s.owner.filter((o) => o === n).length;
  if (s.mode === 'conquest') return [{ text: '攻陷各國首都', now: caps(w.cast), need: w.cast.length, unit: '座' }];
  if (s.mode === 'dominion') return [{ text: '統治全部領地', now: land, need: s.owner.length, unit: '塊領地' }];
  if (s.mode === 'annihilate') return [{ text: '殘餘敵軍', now: s.units.filter((u) => u.n !== n).length, need: 0, unit: '支', left: true }];
  const st = s.story!, g = CAMPAIGNS[s.player].chapters[st.ch].goal, out: Progress[] = [];
  if (g.hold) out.push({ text: `守住${w.provinces[w.capitals[n]].name}`, now: Math.min(g.hold, s.turn - st.since), need: g.hold, unit: '回合' });
  for (const q of g.states ?? []) { const m = w.members[w.states.findIndex((x) => x.name === q)]; out.push({ text: `佔領${q}`, now: m.filter((i) => s.owner[i] === n).length, need: m.length, unit: '塊領地' }); }
  if (g.gone !== undefined) out.push({ text: `消滅${N[g.gone].name}`, now: s.nations[g.gone]?.alive ? 0 : 1, need: 1, unit: '' });
  if (g.capitals) { const other = g.capitals.filter((i) => i !== n); for (const i of other.length < 5 ? other : []) out.push({ text: `攻下${w.provinces[w.capitals[i]].name}`, now: caps([i]), need: 1, unit: '' }); if (other.length >= 5) out.push({ text: '攻陷各國首都', now: caps(g.capitals), need: g.capitals.length, unit: '座' }); else if (other.length < g.capitals.length) out.push({ text: `${caps([n]) ? '保有' : '攻下'}${w.provinces[w.capitals[n]].name}`, now: caps([n]), need: 1, unit: '' }); }
  if (g.land) out.push({ text: '控制領土', now: land, need: g.land, unit: '塊領地' });
  return out;
}
const met = (s: State, n: number) => goals(s, n).every((g) => g.left ? g.now === 0 : g.now >= g.need);
function checkFall(s: State, lost: number, ev: Event[]) {
  if (!s.owner.includes(lost) && s.nations[lost].alive) { s.nations[lost].alive = false; for (const u of s.units.filter((x) => x.n === lost)) remove(s, u, ev, s.current); ev.push({ type: 'eliminated', n: lost }); }
}
function checkWin(s: State, ev: Event[]) {
  const o = s.current; if (s.winner !== null || !s.nations[o].alive) return;
  if (s.mode !== 'story') { if (met(s, o)) { s.winner = o; ev.push({ type: 'victory', n: o }); } return; }
  const st = s.story!; if (o !== s.player) return; if (s.owner[getWorld(s.map).capitals[o]] !== o) st.since = s.turn; if (!met(s, o)) return;
  ev.push({ type: 'chapter', ch: st.ch });
  // 艾倫堡易主：王室國庫歸帝國，守軍散去一半，城市收入也斷了來源
  const crown = s.nations[CROWN]; if (crown && st.ch === 2) { s.nations[o].gold += crown.gold; s.nations[o].ind += crown.ind; crown.gold = crown.ind = 0; let k = 0; s.units = s.units.filter((u) => u.n !== CROWN || k++ % 2 === 1); }
  if (st.ch + 1 < CAMPAIGNS[o].chapters.length) { st.ch++; st.since = s.turn; s.nations[o].gold += R.chapter.gold; s.nations[o].ind += R.chapter.industry; } else { s.winner = o; ev.push({ type: 'victory', n: o }); }
}
export const heroReady = (s: State, n: number) => { const h = s.nations[n].hero; return h.state === 'ready' || (h.state === 'lost' && s.turn >= h.back); };
/** 下回合開始時恢復的生命比例：攻擊過或在敵境為 0；只移動 5%；原地休息 10%，在城市 20% */
export function restRate(s: State, u: Unit) { if (u.attacked || s.owner[u.at] !== u.n) return 0; return u.moved ? R.rest.moved : getWorld(s.map).provinces[u.at].city ? R.rest.city : R.rest.land; }
/** 驗證並套用指令；不合法時丟出錯誤，且狀態不變。 */
export function apply(s: State, c: Command): Event[] {
  const ev: Event[] = [], me = s.nations[s.current], w = getWorld(s.map), bad = (m: string): never => { throw Error(m); };
  const mine = (id: number) => { const u = unitById(s, id); return u && u.n === s.current ? u : bad('這不是你的部隊'); };
  if (c.type === 'MOVE') {
    const u = mine(c.unit), path = reachable(s, u).get(c.to) ?? bad('無法移動到那裡'); const old = u.at;
    u.at = c.to; u.moved = true; ev.push({ type: 'moved', unit: u.id, n: u.n, path: [old, ...path] });
    const from = s.owner[c.to]; if (from !== u.n) { s.owner[c.to] = u.n; ev.push({ type: 'captured', at: c.to, n: u.n, from }); checkFall(s, from, ev); }
  } else if (c.type === 'ATTACK') {
    const u = mine(c.unit), t = unitById(s, c.target) ?? bad('目標不存在'); if (u.attacked) bad('本回合已攻擊過');
    if (t.n === u.n || !inRange(w, u.type, u.at, t.at)) bad('目標不在射程內'); if (barred(s, u.n, t.at)) bad('目前不能攻打那裡'); if (!legalTargets(s, u, t.at).includes(t)) bad('必須先擊破前排');
    const hp = stats(s, t).hp, dmg = Math.max(1, Math.round(raw(s, u, t, u.at, stats(s, u).hp, true) * (.9 + rand(s) * .2))), killed = dmg >= hp; let counter = 0, lost = false;
    const from = u.at, to = t.at;
    if (killed) remove(s, t, ev, u.n); else {
      t.dmg = stats(s, t).max - (hp - dmg);
      if (inRange(w, t.type, t.at, u.at)) { const a = stats(s, u); counter = Math.max(1, Math.round(counterDmg(s, t, u, u.at, hp - dmg) * (.9 + rand(s) * .2))); if (counter >= a.hp) { lost = true; remove(s, u, ev, t.n); } else u.dmg = a.max - (a.hp - counter); }
    }
    u.attacked = true; ev.unshift({ type: 'hit', from, to, unit: u.id, target: t.id, dmg, counter, killed, lost, n: u.n, tn: t.n });
  } else if (c.type === 'RECRUIT') {
    const b = U[c.unitType]; if (s.owner[c.at] !== s.current || !w.provinces[c.at].city) bad('只能在自己的城市或首都招募'); if (unitsAt(s, c.at).length >= R.stackLimit) bad('這塊領地已有 5 支部隊'); if (me.gold < b.gold || me.ind < b.industry) bad('資源不足');
    me.gold -= b.gold; me.ind -= b.industry; spawn(s, s.current, c.unitType, c.at, true); ev.push({ type: 'recruited', at: c.at, n: s.current, unitType: c.unitType });
  } else if (c.type === 'HERO') {
    const u = mine(c.unit), h = me.hero, cost = HEROES[h.id].gold; if (u.hero) bad('這支部隊已有英雄'); if (!heroReady(s, s.current)) bad(h.state === 'field' ? '英雄已經出戰' : `英雄要到第 ${h.back} 回合才能回來`); if (u.at !== w.capitals[s.current] || s.owner[u.at] !== s.current) bad('只能在自己的首都招募英雄'); if (me.gold < cost) bad('金幣不足');
    me.gold -= cost; u.hero = h.id; h.state = 'field'; ev.push({ type: 'heroJoined', n: s.current, hero: h.id, at: u.at });
  } else if (c.type === 'TRANSFER') {
    const u = mine(c.unit), t = mine(c.to); if (!u.hero) bad('這支部隊沒有英雄'); if (t.hero) bad('對方部隊已有英雄'); if (t.at !== u.at || t === u) bad('英雄只能換到同一領地的部隊'); if (u.moved || u.attacked) bad('英雄的部隊本回合已行動，下回合才能換隊');
    t.hero = u.hero; u.hero = null; ev.push({ type: 'heroMoved', n: u.n, hero: t.hero!, at: u.at });
  } else if (c.type === 'BUILD') {
    if (s.owner[c.at] !== s.current) bad('這不是你的領地'); const cost = buildCost(s, c.at, c.what) ?? bad('已升到最高級'); if (me.gold < cost) bad('金幣不足');
    me.gold -= cost; (c.what === 'commerce' ? s.com : s.ind)[c.at]++; ev.push({ type: 'built', at: c.at, what: c.what });
  } else {
    if (s.winner !== null) return ev; let n = s.current;
    do { n = (n + 1) % s.nations.length; if (n === s.player) s.turn++; } while (!s.nations[n].alive); s.current = n;
    const inc = income(s, n); if (n === CROWN && s.story!.ch > 2) { inc.gold = Math.round(inc.gold / 3); inc.ind = Math.round(inc.ind / 3); } s.nations[n].gold += inc.gold; s.nations[n].ind += inc.ind;
    const healed: [number, number][] = [];
    for (const u of s.units) if (u.n === n) { const t = stats(s, u), heal = Math.min(u.dmg, Math.ceil(t.max * restRate(s, u)) + t.regen); if (heal > 0) { u.dmg -= heal; healed.push([u.at, heal]); } u.moved = u.attacked = false; }
    if (healed.length) ev.push({ type: 'healed', n, list: healed });
    ev.push({ type: 'turn', n, turn: s.turn, ...inc });
  }
  checkWin(s, ev); return ev;
}
/** 0.2.x 存檔每國有四位英雄；已出戰的保留在部隊上，其餘改為各國專屬英雄。 */
function upgrade(s: any): State { if (s?.saveVersion === 1 && Array.isArray(s.nations)) { s.nations.forEach((x: any, n: number) => { const id = DEFAULT_HEROES[n]; x.hero = { id, state: x.heroes?.[id]?.state === 'field' ? 'field' : 'ready' }; delete x.heroes; }); s.saveVersion = 2; } if (s?.saveVersion === 2 && Array.isArray(s.nations)) { for (const x of s.nations) if (x.hero) x.hero.back = x.hero.state === 'lost' ? s.turn + R.heroReturn : 0; s.saveVersion = 3; } /* 0.4 以前只有一種勝利條件；改為統治模式，已判定獲勝的局可繼續 */ if (s?.saveVersion === 3) { s.mode = 'dominion'; s.story = null; s.winner = null; s.saveVersion = 4; } /* 0.7 帝國劇情重寫為六章；舊進度已過篡位，接到後兩章 */ if (s?.saveVersion === 4) { if (s.story) { delete s.story.tips; if (s.player === 0) s.story.ch = s.story.ch >= 3 ? 5 : 4; } s.saveVersion = 5; } return s; }
export function parseSave(t: string): State { const s = upgrade(JSON.parse(t)); if (s?.saveVersion !== 5 || !Array.isArray(s.units) || s.owner?.length !== getWorld(s.map).provinces.length) throw Error('存檔格式不符'); const P = s.owner.length, Q = getWorld(s.map).capitals.length, M = s.nations?.length, int = (v: unknown, hi: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < hi; const st = s.story, story = s.mode === 'story' ? !!st && int(st.ch, CAMPAIGNS[s.player]?.chapters.length ?? 0) && int(st.since, 1e6) && (M === Q || (M === CROWN + 1 && !!CAMPAIGNS[s.player].setup)) && s.map === 'world_400' : MODES.includes(s.mode) && st === null && M === Q; if (!story || !int(s.turn, 1e6) || !s.owner.every((o) => int(o, M)) || !getWorld(s.map).cast.includes(s.player) || !int(s.current, M) || !s.nations.every((x) => Object.hasOwn(H, x.hero?.id) && ['ready', 'field', 'lost'].includes(x.hero.state)) || s.com?.length !== P || s.ind?.length !== P || !s.units.every((u) => int(u.at, P) && int(u.n, M) && Object.hasOwn(U, u.type) && (u.hero === null || Object.hasOwn(H, u.hero)))) throw Error('存檔內容有誤'); return s; }
