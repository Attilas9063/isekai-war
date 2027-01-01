import w200 from '../data/world_200.json';
import w120 from '../data/world_120.json';
import w400 from '../data/world_400.json';
export type Terrain = 'plain' | 'forest' | 'hill' | 'mountain';
export interface Province { id: string; name: string; stateId: string; terrain: Terrain; owner: number; gold: number; industry: number; city: 'capital' | 'city' | null; coastal: boolean; anchor: [number, number]; polygon: [number, number][]; neighbors: { id: string; border: 'river' | 'normal' | 'strait' }[] }
export interface WorldData { id: string; name: string; width: number; height: number; states: { id: string; name: string }[]; rivers: [number, number][][]; /** 不可通行的山脈 */ barriers?: [number, number][][]; /** 各國開局額外重裝兵數，補償地理劣勢 */ aid?: number[]; provinces: Province[] }
export interface World extends WorldData { adj: number[][]; river: Set<number>[]; strait: Set<number>[]; near: [number[][], number[][]]; stateOf: number[]; members: number[][]; capitals: number[] }
const raw: Record<string, WorldData> = { world_200: w200 as unknown as WorldData, world_120: w120 as unknown as WorldData, world_400: w400 as unknown as WorldData };
const cache = new Map<string, World>();
/** 讀取地圖並建立相鄰、射程等查表。near[0]=距離1，near[1]=距離剛好2 */
export function getWorld(id: string): World {
  let w = cache.get(id); if (w) return w;
  const d = raw[id]; if (!d) throw Error('找不到地圖 ' + id);
  const ix = new Map(d.provinces.map((p, i) => [p.id, i])), sx = new Map(d.states.map((s, i) => [s.id, i]));
  const adj = d.provinces.map((p) => p.neighbors.map((n) => ix.get(n.id)!));
  const river = d.provinces.map((p) => new Set(p.neighbors.filter((n) => n.border === 'river').map((n) => ix.get(n.id)!)));
  const strait = d.provinces.map((p) => new Set(p.neighbors.filter((n) => n.border === 'strait').map((n) => ix.get(n.id)!)));
  const two = adj.map((a, i) => [...new Set(a.flatMap((q) => adj[q]))].filter((q) => q !== i && !a.includes(q)));
  const stateOf = d.provinces.map((p) => sx.get(p.stateId)!), members = d.states.map((_, s) => stateOf.flatMap((v, i) => v === s ? [i] : []));
  const capitals = Array.from({ length: Math.max(...d.provinces.map((p) => p.owner)) + 1 }, (_, n) => d.provinces.findIndex((p) => p.city === 'capital' && p.owner === n));
  w = { ...d, adj, river, strait, near: [adj, two], stateOf, members, capitals }; cache.set(id, w); return w;
}
