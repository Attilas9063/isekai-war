import w200 from '../data/world_200.json';
import w400 from '../data/world_400.json';
import ring from '../data/world_ring.json';
import isles from '../data/world_isles.json';
import twin from '../data/world_twin.json';
import cross from '../data/world_cross.json';
import three from '../data/world_three.json';
import duel from '../data/world_duel.json';
import corridor from '../data/world_corridor.json';
import center from '../data/world_center.json';
import L from '../data/continent.json';
export type Terrain = 'plain' | 'forest' | 'hill' | 'mountain';
export interface Province { id: string; name: string; stateId: string; terrain: Terrain; owner: number; gold: number; industry: number; city: 'capital' | 'city' | null; coastal: boolean; anchor: [number, number]; polygon: [number, number][]; neighbors: { id: string; border: 'river' | 'normal' | 'strait' }[] }
export interface WorldData { id: string; name: string; width: number; height: number; states: { id: string; name: string }[]; rivers: [number, number][][]; /** 不可通行的山脈 */ barriers?: [number, number][][]; /** 各國開局額外重裝兵數，補償地理劣勢 */ aid?: number[]; /** 陸地色調 [r,g,b,比例] */ tint?: number[]; provinces: Province[]; /** 疆域編輯器的區號 */ zone?: number[]; /** 劇情用的各時期疆域與指定城市 */ eras?: Record<string, number[]>; places?: Record<string, number> }
export interface World extends WorldData { adj: number[][]; river: Set<number>[]; strait: Set<number>[]; near: [number[][], number[][]]; stateOf: number[]; members: number[][]; /** 依國家編號；沒有參戰的國家為 -1 */ capitals: number[]; /** 參戰國家編號 */ cast: number[] }
const pairs = (l: number[]) => { const o: [number, number][] = []; for (let i = 0; i < l.length; i += 2) o.push([l[i], l[i + 1]]); return o; };
/** 新大陸：同一份地形，依時期換上不同疆域。當時不存在的國家，其首都只是普通城市 */
const ERAS = Object.fromEntries(Object.entries(L.eras).map(([k, v]) => [k, [...v].map((c) => parseInt(c, 36))]));
const LAND = { rivers: L.rivers as [number, number][][], barriers: L.barriers.map(pairs), states: L.states.map((name, i) => ({ id: 's' + i, name })), polygon: L.polygon.map(pairs), anchor: pairs(L.anchor) };
const TERRAIN = { p: 'plain', f: 'forest', h: 'hill', m: 'mountain' } as Record<string, Terrain>, BORDER = ['normal', 'river', 'strait'] as const;
const CAPS = [...L.city].flatMap((c, i) => c === 'C' ? [i] : []).map((i) => [i, ERAS.now[i]] as const);
const continent = (id: string, name: string, era: string): WorldData => { const own = ERAS[era]; return { id, name, width: L.width, height: L.height, states: LAND.states, rivers: LAND.rivers, barriers: LAND.barriers, zone: L.zone, eras: ERAS, places: L.places,
  provinces: L.name.map((n, i) => ({ id: 'p' + i, name: n, stateId: 's' + L.state[i], terrain: TERRAIN[L.terrain[i]], owner: own[i], gold: Number(L.gold[i]), industry: Number(L.industry[i]), city: L.city[i] === 'C' ? (CAPS.some(([c, o]) => c === i && o === own[i]) ? 'capital' : 'city') : L.city[i] === 'c' ? 'city' : null, coastal: L.coastal[i] === '1', anchor: LAND.anchor[i], polygon: LAND.polygon[i], neighbors: L.link[i].map((v) => ({ id: 'p' + v % 10000, border: BORDER[Math.floor(v / 10000)] })) })) }; };
/** 劇情戰役與「今日」共用的新大陸 */
export const CONTINENT = 'world_now';
/** 全部地圖，順序即自訂戰役的選單順序 */
export const RAW = Object.fromEntries([continent(CONTINENT, '中土・今日', 'now'), continent('world_ten', '中土・十年前', 'ten'), continent('world_fall', '中土・百年前', 'fall'), continent('world_old', '中土・四百年前', 'old'), w400, w200, ring, isles, twin, cross, three, duel, corridor, center].map((d) => [d.id, d as unknown as WorldData]));
const cache = new Map<string, World>();
/** 讀取地圖並建立相鄰、射程等查表。near[0]=距離1，near[1]=距離剛好2 */
export function getWorld(id: string): World {
  let w = cache.get(id); if (w) return w;
  const d = Object.hasOwn(RAW, id) ? RAW[id] : undefined; if (!d) throw Error('找不到地圖 ' + id);
  const ix = new Map(d.provinces.map((p, i) => [p.id, i])), sx = new Map(d.states.map((s, i) => [s.id, i]));
  const adj = d.provinces.map((p) => p.neighbors.map((n) => ix.get(n.id)!));
  const river = d.provinces.map((p) => new Set(p.neighbors.filter((n) => n.border === 'river').map((n) => ix.get(n.id)!)));
  const strait = d.provinces.map((p) => new Set(p.neighbors.filter((n) => n.border === 'strait').map((n) => ix.get(n.id)!)));
  const two = adj.map((a, i) => [...new Set(a.flatMap((q) => adj[q]))].filter((q) => q !== i && !a.includes(q)));
  const stateOf = d.provinces.map((p) => sx.get(p.stateId)!), members: number[][] = d.states.map(() => []); stateOf.forEach((s, i) => members[s].push(i));
  const capitals = Array.from({ length: d.provinces.reduce((a, p) => Math.max(a, p.owner), 0) + 1 }, (_, n) => d.provinces.findIndex((p) => p.city === 'capital' && p.owner === n));
  w = { ...d, adj, river, strait, near: [adj, two], stateOf, members, capitals, cast: capitals.flatMap((c, n) => c < 0 ? [] : [n]) }; cache.set(id, w); return w;
}
