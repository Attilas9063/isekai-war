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
/** places：須佔領的指定城市 */
export interface Goal { land?: number; capitals?: number[]; hold?: number; places?: string[] }
/** 只在帝國劇情登場的王室與三位大公，接在八國之後；王室首都為艾倫堡 */
export const CROWN = 8;
/** 駐軍：home 在本城，front 依序放在離我方最近的城市 */
export interface Army { home: UnitType[]; front: UnitType[][] }
export interface Opening { era: string; gold: number; /** 各勢力的本城 */ home: Record<string, string>; army: Record<string, Army>; /** 開局堡壘 */ fort: Record<string, number> }
/** foes：本章唯一的交戰對象，其餘各國觀望；tax：交戰對象的收入比例。after：本章完成後的變化 */
export interface Chapter { t: string; goal: Goal; say: string[]; done: string[]; foes?: number[]; tax?: number; army?: Record<string, Army>; /** 交戰對象的兵力至少達到我方的這個比例 */ match?: number; /** 補兵後最多幾支 */ most?: number; after?: { /** 併入我方的勢力 */ annex?: number[]; /** 疆域換成該時期 */ era?: string; /** 之後同陣營的國家 */ ally?: number[][] } }
/** say／done 為對話；開頭寫「英雄代號:」時由該英雄說話，否則是本國英雄 */
export const CAMPAIGNS = C as unknown as { title: string; wip?: boolean; intro: string; map?: string; setup?: Opening; chapters: Chapter[] }[];
export const campaignMap = (n: number) => CAMPAIGNS[n].map ?? 'world_400';
export type Build = 'commerce' | 'industry' | 'camp' | 'fort';
export const BUILDS: Build[] = ['commerce', 'industry', 'camp', 'fort'];
export interface State { saveVersion: 6; mode: Mode; story: Story | null; map: string; rng: number; turn: number; player: number; current: number; owner: number[]; /** 各領地的商業、工廠、兵營、堡壘次數 */ com: number[]; ind: number[]; camp: number[]; fort: number[]; /** 各國所屬陣營；數字相同者互為盟友 */ blocs: number[]; units: Unit[]; nextId: number; nations: Nation[]; winner: number | null }
export type Command =
  | { type: 'MOVE'; unit: number; to: number } | { type: 'ATTACK'; unit: number; target: number }
  | { type: 'RECRUIT'; at: number; unitType: UnitType } | { type: 'HERO'; unit: number } | { type: 'TRANSFER'; unit: number; to: number }
  | { type: 'BUILD'; at: number; what: Build } | /** 一次開發多塊領地，資源用完即停 */ { type: 'DEVELOP'; what: 'commerce' | 'industry'; list: number[] } | { type: 'END_TURN' };
export type Event =
  | { type: 'moved'; unit: number; n: number; path: number[] } | { type: 'captured'; at: number; n: number; from: number }
  | { type: 'hit'; from: number; to: number; unit: number; target: number; dmg: number; counter: number; killed: boolean; lost: boolean; n: number; tn: number }
  | { type: 'heroFell'; n: number; hero: HeroId; at: number; by: number } | { type: 'heroJoined'; n: number; hero: HeroId; at: number }
  | { type: 'healed'; n: number; list: [number, number][] } | { type: 'heroMoved'; n: number; hero: HeroId; at: number } | { type: 'recruited'; at: number; n: number; unitType: UnitType } | { type: 'built'; at: number; what: Build } | { type: 'developed'; n: number; what: Build; count: number }
  | { type: 'eliminated'; n: number } | { type: 'turn'; n: number; turn: number; gold: number; ind: number } | { type: 'chapter'; ch: number } | { type: 'victory'; n: number };

export const DEFAULT_HEROES = N.flatMap((x) => x.hero ? [x.hero] : []) as HeroId[];
export const friend = (s: State, a: number, b: number) => a === b || s.blocs[a] === s.blocs[b];
const setupOf = (s: State) => s.story ? CAMPAIGNS[s.player].setup : undefined;
/** 該國的本城：首都，或劇情指定的城市；攻下艾倫堡後，女大公改以艾倫堡為本城。沒有則為 -1 */
export function homeOf(s: State, n: number) { const w = getWorld(s.map), cap = w.capitals[n === CROWN ? 0 : n] ?? -1, h = setupOf(s)?.home[n]; return h && !(n === s.player && s.owner[cap] === n) ? w.places![h] : cap; }
const blocsOf = (len: number, groups: number[][]) => Array.from({ length: len }, (_, n) => { const g = groups.find((x) => x.includes(n)); return g ? g[0] : n; });
/** 各城依離敵境遠近排序 */
function frontCities(s: State, w: World, n: number, foe?: number) { const d = spread(w, s.owner.flatMap((o, i) => (foe === undefined ? !friend(s, o, n) : o === foe) ? [i] : [])); const home = homeOf(s, n); return w.provinces.flatMap((p, i) => p.city && i !== home && s.owner[i] === n ? [i] : []).sort((a, b) => d[a] - d[b] || a - b); }
export function spread(w: World, src: number[]) { const d = new Array<number>(w.provinces.length).fill(99), q = [...src]; for (const x of src) d[x] = 0; for (const c of q) for (const x of w.adj[c]) if (d[x] === 99) { d[x] = Math.min(98, d[c] + 1); q.push(x); } return d; }
/** 依國土大小配置守軍：本城四支，前線城市輪流分配 */
function muster(s: State, w: World, n: number, big: boolean) {
  const home = homeOf(s, n); if (s.owner[home] === n) (['heavy', 'cavalry', 'archer', 'infantry'] as UnitType[]).forEach((t) => spawn(s, n, t, home));
  const bag: UnitType[][] = [['infantry', 'cavalry'], ['infantry', 'archer'], ['infantry', 'infantry'], ['cavalry'], ['infantry']], cities = frontCities(s, w, n), step = big ? Math.max(1, Math.floor(cities.length / 40)) : 1, front = cities.filter((_, i) => i % step === 0).slice(0, big ? 99 : 6);
  if (!front.length) return; for (let k = 0; k < (w.aid?.[n] ?? 0); k++) spawn(s, n, 'heavy', front[k % front.length]);
  const sets = big ? Math.max(5, Math.round(s.owner.filter((o) => o === n).length / 30)) : 5; for (let k = 0; k < sets; k++) for (const t of [...bag[k % 5], ...(big && k % 3 === 0 ? ['heavy' as const] : [])]) if (unitsAt(s, front[k % front.length]).length < R.stackLimit) spawn(s, n, t, front[k % front.length]);
}
function deploy(s: State, w: World, army: Record<string, Army>) { for (const [k, a] of Object.entries(army)) { const n = Number(k), home = homeOf(s, n); for (const t of a.home) if (unitsAt(s, home).length < R.stackLimit) spawn(s, n, t, home); const l = frontCities(s, w, n, n === s.player ? CAMPAIGNS[s.player].chapters[s.story!.ch].foes?.[0] : s.player); a.front.forEach((g, i) => { if (l[i] !== undefined) for (const t of g) if (unitsAt(s, l[i]).length < R.stackLimit) spawn(s, n, t, l[i]); }); } }
export interface Setup { heroes?: HeroId[]; gold?: number; mode?: Mode; /** 採用三大陣營 */ blocs?: boolean }
export function newGame(map: string, player: number, seed: number, o: Setup = {}): State {
  const heroes = o.heroes ?? DEFAULT_HEROES, w = getWorld(map), open = o.mode === 'story' ? CAMPAIGNS[player].setup : undefined, P = w.provinces.length, len = open ? N.length : w.capitals.length, zero = () => new Array<number>(P).fill(0);
  const s: State = { saveVersion: 6, mode: o.mode ?? 'conquest', story: o.mode === 'story' ? { ch: 0, since: 1 } : null, map, rng: seed | 0, turn: 1, player, current: player, owner: open ? [...w.eras![open.era]] : w.provinces.map((p) => p.owner), com: zero(), ind: zero(), camp: zero(), fort: zero(), blocs: blocsOf(len, o.blocs ? R.blocs.map((b) => b.n) : []), units: [], nextId: 1, winner: null,
    nations: Array.from({ length: len }, (_, n) => { const on = open ? n < CROWN || !!open.home[n] : w.cast.includes(n); return { gold: open && n === player ? open.gold : o.gold ?? R.startGold, ind: R.startIndustry, alive: on, hero: n < CROWN ? { id: heroes[n], state: on && !open ? 'field' as const : 'ready' as const, back: 0 } : { id: heroes[player], state: 'lost' as const, back: 1e9 } }; }) };
  if (open) {
    for (const [k, v] of Object.entries(open.fort)) s.fort[w.places![k] ?? w.capitals[0]] = v;
    deploy(s, w, open.army); const u = s.units.find((x) => x.n === player && x.at === homeOf(s, player))!; u.hero = heroes[player]; s.nations[player].hero.state = 'field'; return s;
  }
  for (const n of w.cast) muster(s, w, n, P > 1000);
  for (const n of w.cast) s.units.find((u) => u.n === n && u.type === 'heavy')!.hero = heroes[n];
  return s;
}
function spawn(s: State, n: number, type: UnitType, at: number, tired = false) { const u: Unit = { id: s.nextId++, n, type, at, dmg: 0, moved: tired, attacked: tired, hero: null }; s.units.push(u); return u; }
function rand(s: State) { s.rng = s.rng + 0x6d2b79f5 | 0; let t = Math.imul(s.rng ^ s.rng >>> 15, 1 | s.rng); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }

export const unitById = (s: State, id: number) => s.units.find((u) => u.id === id);
/** 電腦思考時的查表，避免反覆掃描全部部隊；狀態一有變動（apply）就失效 */
let ix: { s: State; at: Map<number, Unit[]>; heroes: Unit[] } | null = null;
export function index(s: State | null) { if (!s) { ix = null; return; } const at = new Map<number, Unit[]>(); for (const u of s.units) { const l = at.get(u.at); if (l) l.push(u); else at.set(u.at, [u]); } ix = { s, at, heroes: s.units.filter((u) => u.hero) }; }
const NONE: Unit[] = [];
export const unitsAt = (s: State, p: number): Unit[] => ix?.s === s ? ix.at.get(p) ?? NONE : s.units.filter((u) => u.at === p);
export interface Stats { atk: number; def: number; max: number; hp: number; regen: number; auras: HeroId[] }
export function stats(s: State, u: Unit): Stats {
  const b = U[u.type], h = u.hero ? HEROES[u.hero] : null, near = getWorld(s.map).adj[u.at];
  let atk = b.atk + (h?.atk ?? 0), def = b.def + (h?.def ?? 0), max = b.hp + (h?.hp ?? 0), regen = 0; const auras: HeroId[] = [];
  for (const o of ix?.s === s ? ix.heroes : s.units) if (o.hero && o.n === u.n && o.id !== u.id && (o.at === u.at || near.includes(o.at))) { const a = HEROES[o.hero].aura; atk += a.atk ?? 0; def += a.def ?? 0; max += a.hp ?? 0; regen += a.regen ?? 0; auras.push(o.hero); }
  return { atk, def, max, hp: Math.max(1, max - u.dmg), regen, auras };
}
export function income(s: State, n: number) {
  const w = getWorld(s.map); let gold = 0, ind = 0;
  w.provinces.forEach((p, i) => { if (s.owner[i] === n) { gold += p.gold + s.com[i] * R.build.commerce.gain; ind += p.industry + s.ind[i] * R.build.industry.gain; } });
  for (const m of w.members) if (m.every((i) => s.owner[i] === n)) gold += R.stateBonusGold;
  const c = chapter(s); if (c?.tax !== undefined && c.foes?.includes(n)) { gold = Math.round(gold * c.tax); ind = Math.round(ind * c.tax); }
  return { gold, ind };
}
const KEYS = { commerce: 'com', industry: 'ind', camp: 'camp', fort: 'fort' } as const;
export const built = (s: State, at: number, what: Build) => s[KEYS[what]][at];
/** 這塊領地已開發的次數，各種建築合計 */
export const used = (s: State, at: number) => s.com[at] + s.ind[at] + s.camp[at] + s.fort[at];
/** 可招募的兵種等級：本城 3，城市 2，其餘依兵營 */
export const recruitLevel = (s: State, at: number) => { const p = getWorld(s.map).provinces[at]; return p.city === 'capital' || homeOf(s, s.owner[at]) === at ? 3 : Math.min(3, (p.city ? R.cityLevel : 0) + s.camp[at]); };
/** 不能建造的原因；可以則為空字串 */
export function buildBlock(s: State, at: number, what: Build) { if (used(s, at) >= R.slots) return '這塊領地已開發 5 次'; if (what === 'camp' && recruitLevel(s, at) >= 3) return '已能招募全部兵種'; return ''; }
export const defBonus = (s: State, at: number) => { const p = getWorld(s.map).provinces[at]; return Math.min(R.defMax, R.terrainDef[p.terrain] + (p.city ? R.cityDef[p.city] : 0) + s.fort[at] * R.build.fort.def); };

/** 劇情目前的章節 */
export const chapter = (s: State): Chapter | undefined => s.story ? CAMPAIGNS[s.player].chapters[s.story.ch] : undefined;
/** 本章是否參戰；沒有指定交戰對象時全部參戰 */
export const active = (s: State, n: number) => { const f = chapter(s)?.foes; return !f || n === s.player || f.includes(n); };
/** 本章不可進入或攻擊的領地 */
export function barred(s: State, n: number, p: number) { const f = chapter(s)?.foes, o = s.owner[p]; if (!f || o === n) return false; return n === s.player ? !f.includes(o) : o !== s.player; }
/** 可停留的領地 → 路徑（不含起點） */
export function reachable(s: State, u: Unit): Map<number, number[]> {
  const out = new Map<number, number[]>(); if (u.moved || u.attacked) return out;
  const w = getWorld(s.map), mov = U[u.type].move, count = new Map<number, number>(), foe = new Set<number>();
  const ally = new Set<number>();
  for (const o of s.units) { count.set(o.at, (count.get(o.at) ?? 0) + 1); if (o.n !== u.n) (friend(s, o.n, u.n) ? ally : foe).add(o.at); }
  const best = new Map<number, number>([[u.at, 0]]), paths = new Map<number, number[]>([[u.at, []]]); let open = [u.at];
  while (open.length) {
    open.sort((a, b) => best.get(a)! - best.get(b)!); const c = open.shift()!;
    if (c !== u.at && !friend(s, s.owner[c], u.n)) continue; // 進入敵境即停下
    for (const q of w.adj[c]) {
      if (foe.has(q) || barred(s, u.n, q)) continue; let cost = best.get(c)! + Math.max(R.moveCost[w.provinces[q].terrain], w.strait[c].has(q) ? R.straitMove : 0);
      if (c === u.at) cost = Math.min(cost, mov); // 至少能走一步
      if (cost > mov || cost >= (best.get(q) ?? 99)) continue;
      best.set(q, cost); paths.set(q, [...paths.get(c)!, q]); open = open.filter((x) => x !== q); open.push(q);
    }
  }
  for (const [p, path] of paths) if (p !== u.at && (count.get(p) ?? 0) < R.stackLimit && !ally.has(p) && !(s.owner[p] !== u.n && friend(s, s.owner[p], u.n) && w.provinces[p].city)) out.set(p, path); // 可借道盟國，但不進駐盟國城市，也不與盟軍同駐
  return out;
}
export const dist = (w: World, a: number, b: number) => w.near[0][a].includes(b) ? 1 : w.near[1][a].includes(b) ? 2 : 9;
export const inRange = (w: World, t: UnitType, a: number, b: number) => { const d = dist(w, a, b), r = U[t].range; return d >= r[0] && d <= r[1]; };
/** 從某領地能打到的敵軍所在領地 */
export function attackable(s: State, u: Unit, from = u.at) { const w = getWorld(s.map), [lo, hi] = U[u.type].range, r: number[] = []; for (let d = lo; d <= hi; d++) r.push(...w.near[d - 1][from]); return r.filter((p) => { const l = unitsAt(s, p); return l.length > 0 && !friend(s, l[0].n, u.n) && !barred(s, u.n, p); }); }
/** 弓兵以外的攻擊者須先擊破非弓兵的前排 */
export function legalTargets(s: State, u: Unit, at: number) { const l = unitsAt(s, at).filter((o) => !friend(s, o.n, u.n)); if (u.type === 'archer') return l; const f = l.filter((o) => o.type !== 'archer'); return f.length ? f : l; }
function raw(s: State, a: Unit, d: Unit, from: number, hpA: number, flank: boolean) {
  const w = getWorld(s.map), A = stats(s, a), D = stats(s, d);
  const def = D.def * (1 + defBonus(s, d.at));
  let m = .5 + .5 * hpA / A.max; if (w.river[from].has(d.at)) m *= R.riverAttack; if (w.strait[from].has(d.at)) m *= R.straitAttack;
  if (flank) { const k = w.adj[d.at].filter((q) => q !== from && unitsAt(s, q).some((o) => friend(s, o.n, a.n) && o.id !== a.id)).length; m *= 1 + Math.min(R.flankMax, k * R.flankStep); }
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
export interface Progress { text: string; now: number; need: number; unit: string; left?: boolean; /** 目標領地，可在地圖上標示 */ at?: number }
export function goals(s: State, n = s.player): Progress[] {
  const w = getWorld(s.map), caps = (l: number[]) => l.filter((i) => s.owner[w.capitals[i]] === n).length, land = s.owner.filter((o) => o === n).length, side = s.owner.filter((o) => friend(s, o, n)).length;
  if (s.mode === 'conquest') return [{ text: '攻陷各國首都', now: w.cast.filter((i) => friend(s, s.owner[w.capitals[i]], n)).length, need: w.cast.length, unit: '座' }];
  if (s.mode === 'dominion') return [{ text: '統治全部領地', now: side, need: s.owner.length, unit: '塊領地' }];
  if (s.mode === 'annihilate') return [{ text: '殘餘敵軍', now: s.units.filter((u) => !friend(s, u.n, n)).length, need: 0, unit: '支', left: true }];
  const st = s.story!, g = CAMPAIGNS[s.player].chapters[st.ch].goal, out: Progress[] = [];
  if (g.hold) out.push({ text: `守住${w.provinces[w.capitals[n]].name}`, now: Math.min(g.hold, s.turn - st.since), need: g.hold, unit: '回合' });
  for (const q of g.places ?? []) out.push({ text: `攻下${q}`, now: s.owner[w.places![q]] === n ? 1 : 0, need: 1, unit: '', at: w.places![q] });
  if (g.capitals) { const other = g.capitals.filter((i) => i !== n); for (const i of other.length < 5 ? other : []) out.push({ text: `攻下${w.provinces[w.capitals[i]].name}`, now: caps([i]), need: 1, unit: '', at: w.capitals[i] }); if (other.length >= 5) out.push({ text: '攻陷各國首都', now: caps(g.capitals), need: g.capitals.length, unit: '座' }); else if (other.length < g.capitals.length) out.push({ text: `${caps([n]) ? '保有' : '攻下'}${w.provinces[w.capitals[n]].name}`, now: caps([n]), need: 1, unit: '', at: w.capitals[n] }); }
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
  const done = CAMPAIGNS[o].chapters[st.ch];
  if (st.ch + 1 < CAMPAIGNS[o].chapters.length) { st.ch++; st.since = s.turn; s.nations[o].gold += R.chapter.gold; s.nations[o].ind += R.chapter.industry; if (done.after) turnPage(s, done.after, ev); prepare(s); } else { s.winner = o; ev.push({ type: 'victory', n: o }); }
}
/** 新章節的對手：這段期間也在開發領地、擴充軍隊，才不會愈打愈弱 */
function prepare(s: State) {
  const w = getWorld(s.map), c = chapter(s)!, me = s.player, worth = (n: number) => s.units.reduce((a, u) => u.n === n ? a + U[u.type].gold : a, 0); if (c.army) deploy(s, w, c.army);
  const mine = s.owner.flatMap((o, i) => o === me ? [i] : []), avg = (l: number[]) => mine.reduce((a, i) => a + l[i], 0) / Math.max(1, mine.length), com = avg(s.com), ind = avg(s.ind);
  for (const n of c.foes ?? []) {
    const own = s.owner.flatMap((o, i) => o === n ? [i] : []); own.forEach((i, k) => { const f = (k * .618) % 1, room = R.slots - s.camp[i] - s.fort[i]; s.com[i] = Math.max(s.com[i], Math.min(room, Math.floor(com + f))); s.ind[i] = Math.max(s.ind[i], Math.min(room - s.com[i], Math.floor(ind + f))); });
    const inc = income(s, n); s.nations[n].gold = Math.max(s.nations[n].gold, inc.gold * 3); s.nations[n].ind = Math.max(s.nations[n].ind, inc.ind * 3);
    if (!c.match) continue; const home = homeOf(s, n), d = spread(w, mine), key = new Set((c.goal.places ?? []).map((x) => w.places![x]));
    // 補兵的順序：本城與目標城市，再來是前線城市，最後是前線領地
    const spots = own.filter((i) => i === home || key.has(i) || w.provinces[i].city || d[i] <= 3).sort((a, b) => Number(b === home || key.has(b)) - Number(a === home || key.has(a)) || Number(!!w.provinces[b].city) - Number(!!w.provinces[a].city) || d[a] - d[b] || a - b), bag: UnitType[] = ['heavy', 'heavycav', 'archer', 'heavy', 'cavalry']; let need = worth(me) * c.match - worth(n), k = 0, left = (c.most ?? 99) - s.units.filter((u) => u.n === n).length;
    for (let pass = 2; pass <= R.stackLimit && need > 0 && left > 0; pass++) for (const i of spots) { if (need <= 0 || left <= 0) break; while (need > 0 && left > 0 && unitsAt(s, i).length < (i === home || key.has(i) ? R.stackLimit : pass)) { const t = bag[k++ % bag.length]; spawn(s, n, t, i); need -= U[t].gold; left--; } }
  }
}
/** 章節之間的變化：併吞、疆域更替、結盟 */
function turnPage(s: State, a: NonNullable<Chapter['after']>, ev: Event[]) {
  const w = getWorld(s.map), me = s.player, gone = a.annex ?? [];
  for (const n of gone) { s.owner = s.owner.map((v) => v === n ? me : v); s.units = s.units.filter((u) => u.n !== n); const x = s.nations[n]; s.nations[me].gold += x.gold; s.nations[me].ind += x.ind; x.gold = x.ind = 0; x.alive = false; ev.push({ type: 'eliminated', n }); }
  if (a.ally) s.blocs = blocsOf(s.nations.length, a.ally);
  if (!a.era) return;
  s.owner = [...w.eras![a.era]]; s.units = s.units.filter((u) => u.n === me);
  // 我方部隊移防到新國境內：以離敵最近的城市依序安置，女大公回本城
  const room = new Map<number, number>(), home = homeOf(s, me), list = [home, ...frontCities(s, w, me)]; const seat = (from: number) => { const i = list.slice(from).find((p) => (room.get(p) ?? 0) < 3) ?? home; room.set(i, (room.get(i) ?? 0) + 1); return i; };
  for (const u of [...s.units].sort((x, y) => Number(!!y.hero) - Number(!!x.hero))) { u.at = seat(u.hero ? 0 : 1); u.dmg = 0; u.moved = u.attacked = false; }
  for (const n of w.cast) if (n !== me) { s.nations[n].alive = s.owner.includes(n); if (!s.nations[n].alive) continue; muster(s, w, n, true); const u = s.units.find((x) => x.n === n && x.type === 'heavy'), h = s.nations[n].hero; if (u) { u.hero = h.id; h.state = 'field'; } }
}
export const heroReady = (s: State, n: number) => { const h = s.nations[n].hero; return h.state === 'ready' || (h.state === 'lost' && s.turn >= h.back); };
/** 下回合開始時恢復的生命比例：攻擊過或在敵境為 0；只移動 5%；原地休息 10%，在城市 20% */
export function restRate(s: State, u: Unit) { if (u.attacked || !friend(s, s.owner[u.at], u.n)) return 0; return u.moved ? R.rest.moved : getWorld(s.map).provinces[u.at].city ? R.rest.city : R.rest.land; }
/** 驗證並套用指令；不合法時丟出錯誤，且狀態不變。 */
export function apply(s: State, c: Command): Event[] {
  ix = null; const ev: Event[] = [], me = s.nations[s.current], w = getWorld(s.map), bad = (m: string): never => { throw Error(m); };
  const mine = (id: number) => { const u = unitById(s, id); return u && u.n === s.current ? u : bad('這不是你的部隊'); };
  if (c.type === 'MOVE') {
    const u = mine(c.unit), path = reachable(s, u).get(c.to) ?? bad('無法移動到那裡'); const old = u.at;
    u.at = c.to; u.moved = true; ev.push({ type: 'moved', unit: u.id, n: u.n, path: [old, ...path] });
    const from = s.owner[c.to]; if (!friend(s, from, u.n)) { s.owner[c.to] = u.n; ev.push({ type: 'captured', at: c.to, n: u.n, from }); checkFall(s, from, ev); }
  } else if (c.type === 'ATTACK') {
    const u = mine(c.unit), t = unitById(s, c.target) ?? bad('目標不存在'); if (u.attacked) bad('本回合已攻擊過');
    if (friend(s, t.n, u.n) || !inRange(w, u.type, u.at, t.at)) bad('目標不在射程內'); if (barred(s, u.n, t.at)) bad('目前不能攻打那裡'); if (!legalTargets(s, u, t.at).includes(t)) bad('必須先擊破前排');
    const hp = stats(s, t).hp, dmg = Math.max(1, Math.round(raw(s, u, t, u.at, stats(s, u).hp, true) * (.9 + rand(s) * .2))), killed = dmg >= hp; let counter = 0, lost = false;
    const from = u.at, to = t.at;
    if (killed) remove(s, t, ev, u.n); else {
      t.dmg = stats(s, t).max - (hp - dmg);
      if (inRange(w, t.type, t.at, u.at)) { const a = stats(s, u); counter = Math.max(1, Math.round(counterDmg(s, t, u, u.at, hp - dmg) * (.9 + rand(s) * .2))); if (counter >= a.hp) { lost = true; remove(s, u, ev, t.n); } else u.dmg = a.max - (a.hp - counter); }
    }
    u.attacked = true; ev.unshift({ type: 'hit', from, to, unit: u.id, target: t.id, dmg, counter, killed, lost, n: u.n, tn: t.n });
  } else if (c.type === 'RECRUIT') {
    const b = U[c.unitType], l = unitsAt(s, c.at); if (s.owner[c.at] !== s.current || !recruitLevel(s, c.at)) bad('只能在自己的城市或有兵營的領地招募'); if (recruitLevel(s, c.at) < R.campLevel[c.unitType]) bad(`需要 ${R.campLevel[c.unitType]} 級兵營`); if (l.length >= R.stackLimit) bad('這塊領地已有 5 支部隊'); if (l.some((u) => u.n !== s.current)) bad('盟軍正駐紮在這裡'); if (me.gold < b.gold || me.ind < b.industry) bad('資源不足');
    me.gold -= b.gold; me.ind -= b.industry; spawn(s, s.current, c.unitType, c.at, true); ev.push({ type: 'recruited', at: c.at, n: s.current, unitType: c.unitType });
  } else if (c.type === 'HERO') {
    const u = mine(c.unit), h = me.hero, cost = HEROES[h.id].gold; if (u.hero) bad('這支部隊已有英雄'); if (!heroReady(s, s.current)) bad(h.state === 'field' ? '英雄已經出戰' : `英雄要到第 ${h.back} 回合才能回來`); if (u.at !== homeOf(s, s.current) || s.owner[u.at] !== s.current) bad('只能在自己的首都招募英雄'); if (me.gold < cost) bad('金幣不足');
    me.gold -= cost; u.hero = h.id; h.state = 'field'; ev.push({ type: 'heroJoined', n: s.current, hero: h.id, at: u.at });
  } else if (c.type === 'TRANSFER') {
    const u = mine(c.unit), t = mine(c.to); if (!u.hero) bad('這支部隊沒有英雄'); if (t.hero) bad('對方部隊已有英雄'); if (t.at !== u.at || t === u) bad('英雄只能換到同一領地的部隊'); if (u.moved || u.attacked) bad('英雄的部隊本回合已行動，下回合才能換隊');
    t.hero = u.hero; u.hero = null; ev.push({ type: 'heroMoved', n: u.n, hero: t.hero!, at: u.at });
  } else if (c.type === 'BUILD') {
    if (s.owner[c.at] !== s.current) bad('這不是你的領地'); const k = R.build[c.what], no = buildBlock(s, c.at, c.what); if (no) bad(no); if (me.gold < k.gold || me.ind < k.industry) bad('資源不足');
    me.gold -= k.gold; me.ind -= k.industry; s[KEYS[c.what]][c.at]++; ev.push({ type: 'built', at: c.at, what: c.what });
  } else if (c.type === 'DEVELOP') {
    const k = R.build[c.what]; let count = 0; if (!c.list.length || c.list.some((i) => s.owner[i] !== s.current)) bad('這不是你的領地');
    for (const i of c.list) { if (me.gold < k.gold || me.ind < k.industry) break; if (used(s, i) >= R.slots) continue; me.gold -= k.gold; me.ind -= k.industry; s[KEYS[c.what]][i]++; count++; }
    if (!count) bad(c.list.every((i) => used(s, i) >= R.slots) ? '這些領地都已開發 5 次' : '資源不足'); ev.push({ type: 'developed', n: s.current, what: c.what, count });
  } else {
    if (s.winner !== null) return ev; let n = s.current;
    do { n = (n + 1) % s.nations.length; if (n === s.player) s.turn++; } while (!s.nations[n].alive || !active(s, n)); s.current = n;
    const inc = income(s, n); s.nations[n].gold += inc.gold; s.nations[n].ind += inc.ind;
    const healed: [number, number][] = [];
    for (const u of s.units) if (u.n === n) { const t = stats(s, u), heal = Math.min(u.dmg, Math.ceil(t.max * restRate(s, u)) + t.regen); if (heal > 0) { u.dmg -= heal; healed.push([u.at, heal]); } u.moved = u.attacked = false; }
    if (healed.length) ev.push({ type: 'healed', n, list: healed });
    ev.push({ type: 'turn', n, turn: s.turn, ...inc });
  }
  checkWin(s, ev); return ev;
}
/** 0.2.x 存檔每國有四位英雄；已出戰的保留在部隊上，其餘改為各國專屬英雄。 */
function upgrade(s: any): State { if (s?.saveVersion === 1 && Array.isArray(s.nations)) { s.nations.forEach((x: any, n: number) => { const id = DEFAULT_HEROES[n]; x.hero = { id, state: x.heroes?.[id]?.state === 'field' ? 'field' : 'ready' }; delete x.heroes; }); s.saveVersion = 2; } if (s?.saveVersion === 2 && Array.isArray(s.nations)) { for (const x of s.nations) if (x.hero) x.hero.back = x.hero.state === 'lost' ? s.turn + R.heroReturn : 0; s.saveVersion = 3; } /* 0.4 以前只有一種勝利條件；改為統治模式，已判定獲勝的局可繼續 */ if (s?.saveVersion === 3) { s.mode = 'dominion'; s.story = null; s.winner = null; s.saveVersion = 4; } /* 0.7 帝國劇情重寫為六章；舊進度已過篡位，接到後兩章 */ if (s?.saveVersion === 4) { if (s.story) { delete s.story.tips; if (s.player === 0) s.story.ch = s.story.ch >= 3 ? 5 : 4; } s.saveVersion = 5; }
  /* 0.8 每塊領地最多開發 5 次；新增兵營、堡壘與陣營。帝國劇情改在新大陸重寫，舊進度改為征服模式繼續 */
  if (s?.saveVersion === 5 && Array.isArray(s.nations) && Array.isArray(s.owner)) { s.com = s.com?.map((v: number) => Math.min(v, 5)); s.ind = s.ind?.map((v: number, i: number) => Math.min(v, 5 - s.com[i])); s.camp = s.owner.map(() => 0); s.fort = s.owner.map(() => 0); if (s.story && s.player === 0) { s.mode = 'conquest'; s.story = null; s.units = s.units.filter((u: any) => u.n !== CROWN); s.owner = s.owner.map((o: number) => o === CROWN ? 0 : o); s.units = s.units.filter((u: any) => s.owner[u.at] === u.n); s.nations = s.nations.slice(0, CROWN); if (s.current >= CROWN) s.current = 0; s.winner = null; } s.blocs = s.nations.map((_: any, n: number) => n); s.saveVersion = 6; } return s; }
export function parseSave(t: string): State { const s = upgrade(JSON.parse(t)); if (s?.saveVersion !== 6 || !Array.isArray(s.units) || s.owner?.length !== getWorld(s.map).provinces.length) throw Error('存檔格式不符'); const P = s.owner.length, Q = getWorld(s.map).capitals.length, M = s.nations?.length, int = (v: unknown, hi: number) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < hi; const st = s.story, story = s.mode === 'story' ? !!st && int(st.ch, CAMPAIGNS[s.player]?.chapters.length ?? 0) && int(st.since, 1e6) && M === (CAMPAIGNS[s.player].setup ? N.length : Q) && s.map === campaignMap(s.player) : MODES.includes(s.mode) && st === null && M === Q; if (!story || !int(s.turn, 1e6) || !s.owner.every((o) => int(o, M)) || !getWorld(s.map).cast.includes(s.player) || !int(s.current, M) || !s.nations.every((x) => Object.hasOwn(H, x.hero?.id) && ['ready', 'field', 'lost'].includes(x.hero.state)) || [s.com, s.ind, s.camp, s.fort].some((l) => l?.length !== P || !l.every((v) => int(v, R.slots + 1))) || s.blocs?.length !== M || !s.units.every((u) => int(u.at, P) && int(u.n, M) && Object.hasOwn(U, u.type) && (u.hero === null || Object.hasOwn(H, u.hero)))) throw Error('存檔內容有誤'); return s; }
