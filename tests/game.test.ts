import { describe, expect, it } from 'vitest';
import { apply, attackable, forecast, income, legalTargets, newGame, parseSave, reachable, stats, unitsAt, type State, type Unit } from '../src/core/game';
import { getWorld } from '../src/core/world';
import { aiTurn } from '../src/ai/ai';
const maps = ['world_200', 'world_120'];
const add = (s: State, n: number, type: Unit['type'], at: number): Unit => { const u: Unit = { id: s.nextId++, n, type, at, dmg: 0, moved: false, attacked: false, hero: null }; s.units.push(u); return u; };
const clean = (m = 'world_200') => { const s = newGame(m, 0, 7); s.units = []; return s; };
describe.each(maps)('地圖 %s', (m) => {
  const w = getWorld(m);
  it('郡數、州大小、相鄰與錨點正確', () => {
    expect(w.provinces.length).toBe(Number(m.slice(6))); for (const g of w.members) { expect(g.length).toBeGreaterThanOrEqual(5); expect(g.length).toBeLessThanOrEqual(8); }
    w.adj.forEach((a, i) => { expect(a.length).toBeGreaterThan(0); a.forEach((q) => { expect(w.adj[q]).toContain(i); expect(w.river[i].has(q)).toBe(w.river[q].has(i)); }); });
    expect(new Set(w.provinces.map((p) => p.name)).size).toBe(w.provinces.length);
    for (const p of w.provinces) { expect(p.gold).toBeGreaterThanOrEqual(2); expect(p.gold).toBeLessThanOrEqual(5); expect([1, 2]).toContain(p.industry); }
    const seen = new Set([0]), q = [0]; for (const c of q) for (const x of w.adj[c]) if (!seen.has(x)) { seen.add(x); q.push(x); } expect(seen.size).toBe(w.provinces.length);
  });
  it('四國開局兵力相同', () => { const s = newGame(m, 0, 1), c = [0, 1, 2, 3].map((n) => s.units.filter((u) => u.n === n).map((u) => u.type).sort().join()); expect(new Set(c).size).toBe(1); });
});
describe('規則', () => {
  const w = getWorld('world_200');
  it('每郡最多 5 支', () => { const s = clean(), c = w.capitals[0]; s.nations[0].gold = 9999; for (let i = 0; i < 5; i++) apply(s, { type: 'RECRUIT', at: c, unitType: 'infantry' }); expect(() => apply(s, { type: 'RECRUIT', at: c, unitType: 'infantry' })).toThrow(); const nb = w.adj[c][0], u = add(s, 0, 'infantry', nb); expect(reachable(s, u).has(c)).toBe(false); });
  it('弓兵只打距離 2；重裝騎兵打 1～2', () => { const s = clean(), c = w.capitals[0], a = add(s, 0, 'archer', c), h = add(s, 0, 'heavycav', c); add(s, 1, 'infantry', w.near[0][c][0]); add(s, 1, 'infantry', w.near[1][c][0]); expect(attackable(s, a)).toEqual([w.near[1][c][0]]); expect(attackable(s, h).length).toBe(2); });
  it('弓兵受近戰攻擊時不能反擊', () => { const s = clean(), c = w.capitals[0], u = add(s, 0, 'infantry', c), t = add(s, 1, 'archer', w.adj[c][0]); expect(forecast(s, u, t).counterMax).toBe(0); });
  it('前排保護弓兵', () => { const s = clean(), c = w.capitals[0], q = w.adj[c][0], u = add(s, 0, 'infantry', c); add(s, 1, 'archer', q); const f = add(s, 1, 'infantry', q); expect(legalTargets(s, u, q)).toEqual([f]); });
  it('各國英雄不同，數值累加，光環 +5/+5/+10 影響同郡與鄰郡', () => { const s = clean(), c = w.capitals[0], u = add(s, 0, 'infantry', c), v = add(s, 0, 'infantry', w.adj[c][0]), x = add(s, 0, 'infantry', w.near[1][c][0]); expect(s.nations.map((n) => n.hero.id)).toEqual(['duchess', 'pope', 'king', 'saint']); s.nations[0].gold = 4000; apply(s, { type: 'HERO', unit: u.id }); expect(s.nations[0].gold).toBe(3200); expect(stats(s, u)).toMatchObject({ atk: 42, def: 20, max: 100 }); expect(stats(s, v)).toMatchObject({ atk: 17, def: 15, max: 60 }); expect(stats(s, x).max).toBe(50); expect(() => apply(s, { type: 'HERO', unit: v.id })).toThrow(); });
  it('英雄戰敗後永久離場', () => { const s = clean(), c = w.capitals[0], q = w.adj[c][0], u = add(s, 0, 'heavycav', c), t = add(s, 1, 'infantry', q); t.hero = 'pope'; s.nations[1].hero.state = 'field'; t.dmg = stats(s, t).max - 1; const ev = apply(s, { type: 'ATTACK', unit: u.id, target: t.id }); expect(ev).toContainEqual({ type: 'heroFell', n: 1, hero: 'pope', at: q, by: 0 }); expect(s.nations[1].hero.state).toBe('lost'); s.current = 1; s.nations[1].gold = 9999; s.turn = 99; const r = add(s, 1, 'infantry', w.capitals[1]); expect(() => apply(s, { type: 'HERO', unit: r.id })).toThrow(); });
  it('自訂戰役：自選英雄、金幣與開局出戰', () => { const s = newGame('world_120', 2, 1, { heroes: ['king', 'saint', 'pope', 'duchess'], gold: 3000, deploy: true }); expect(s.nations.every((n) => n.gold === 3000 && n.hero.state === 'field')).toBe(true); expect(s.units.filter((u) => u.hero).map((u) => [u.n, u.hero, u.at])).toEqual([0, 1, 2, 3].map((n) => [n, s.nations[n].hero.id, getWorld('world_120').capitals[n]])); });
  it('0.2 版存檔可升級', () => { const s = JSON.parse(JSON.stringify(newGame('world_120', 0, 1))); s.saveVersion = 1; for (const n of s.nations) { delete n.hero; n.heroes = { king: { state: 'field', until: 0 }, duchess: { state: 'ready', until: 0 } }; } s.units[0].hero = 'king'; const r = parseSave(JSON.stringify(s)); expect(r.nations[0].hero).toEqual({ id: 'duchess', state: 'ready' }); expect(r.nations[2].hero.state).toBe('field'); expect(r.units[0].hero).toBe('king'); });
  it('失去生命光環不會直接死亡', () => { const s = clean(), c = w.capitals[0], u = add(s, 0, 'infantry', c); u.dmg = 52; expect(stats(s, u).hp).toBe(1); });
  it('進入空敵郡即佔領，且不能再移動', () => { const s = clean(), i = s.owner.findIndex((o, k) => o === 0 && w.adj[k].some((q) => s.owner[q] !== 0)), q = w.adj[i].find((x) => s.owner[x] !== 0)!, u = add(s, 0, 'cavalry', i); apply(s, { type: 'MOVE', unit: u.id, to: q }); expect(s.owner[q]).toBe(0); expect(reachable(s, u).size).toBe(0); });
  it('商會 5 級、工業 3 級封頂', () => { const s = clean(), c = w.capitals[0]; s.nations[0].gold = 9999; const b = income(s, 0); for (let i = 0; i < 5; i++) apply(s, { type: 'BUILD', at: c, what: 'commerce' }); for (let i = 0; i < 3; i++) apply(s, { type: 'BUILD', at: c, what: 'industry' }); expect(income(s, 0)).toEqual({ gold: b.gold + 10, ind: b.ind + 3 }); expect(() => apply(s, { type: 'BUILD', at: c, what: 'commerce' })).toThrow(); expect(() => apply(s, { type: 'BUILD', at: c, what: 'industry' })).toThrow(); });
  it('持有四座國都且達六成領土即獲勝', () => { const s = clean(), l = w.capitals[1], u = add(s, 0, 'infantry', w.adj[l][0]); s.owner[w.adj[l][0]] = 0; for (const c of [2, 3]) s.owner[w.capitals[c]] = 0; const s2 = parseSave(JSON.stringify(s)); apply(s2, { type: 'MOVE', unit: u.id, to: l }); expect(s2.winner).toBe(null); s.owner = s.owner.map((o, i) => i === l ? 1 : i % 4 ? 0 : o); apply(s, { type: 'MOVE', unit: u.id, to: l }); expect(s.winner).toBe(0); });
  it('存檔還原後，後續結果完全一致', () => { const s = newGame('world_120', 0, 3); const t = parseSave(JSON.stringify(s)); for (const g of [s, t]) for (let k = 0; k < 12; k++) { for (const _ of aiTurn(g)); apply(g, { type: 'END_TURN' }); } expect(JSON.stringify(s)).toBe(JSON.stringify(t)); });
});
describe('AI 完整對局', () => { it.each(maps)('%s 可長時間運行且狀態合法', (m) => {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) { const s = newGame(m, seed % 4, seed); const w = getWorld(m), hist: string[] = []; const t0 = performance.now(); let caps = 0, k = 0, heroes = 0;
    while (s.winner === null && s.turn <= 200) { for (const e of aiTurn(s)) for (const x of e) { if (x.type === 'captured') caps++; if (x.type === 'heroJoined') heroes++; } if (s.winner === null) apply(s, { type: 'END_TURN' }); if (++k % 60 === 0) hist.push([0, 1, 2, 3].map((n) => s.owner.filter((o) => o === n).length).join('/') + ' u' + s.units.length); }
    for (let p = 0; p < w.provinces.length; p++) { const l = unitsAt(s, p); expect(l.length).toBeLessThanOrEqual(5); expect(l.every((u) => u.n === s.owner[p])).toBe(true); }
    expect(caps).toBeGreaterThan(20); console.log(m, seed, '勝', s.winner, '回合', s.turn, '佔領', caps, '英雄', heroes, (performance.now() - t0 | 0) + 'ms', hist.join(' | ')); }
}, 120000); });
