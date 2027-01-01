import { apply, attackable, bestTarget, barred, buildBlock, forecast, friend, heroReady, HEROES, homeOf, income, index, reachable, recruitLevel, RULES, spread, stats, unitsAt, UNITS, used, type Command, type Event, type State, type Unit, type UnitType } from '../core/game';
import { getWorld } from '../core/world';
/** 逐步產生一個 AI 陣營的完整回合，不含 END_TURN。 */
export function* aiTurn(s: State): Generator<Event[]> { try { yield* plan(s, true); } finally { index(null); } }
/** 只替還沒行動的部隊下令，不招募也不建設；玩家可把前線交給指揮官 */
export function* autoMove(s: State): Generator<Event[]> { try { yield* plan(s, false); } finally { index(null); } }
function* plan(s: State, full: boolean): Generator<Event[]> {
  const w = getWorld(s.map), n = s.current, me = s.nations[n], big = s.owner.length > 1000, ch = s.story?.ch; // 佔領城市可能讓劇情進入下一章，之後的盤算就作廢
  const bold = Math.min(1, Math.max(0, (s.turn - 60) / 60)); // 拖得愈久愈敢強攻，避免雙方重兵對峙
  const go = (c: Command) => { const e = apply(s, c); index(s); return e; }; index(s);
  const field = (src: number[]) => spread(w, src), enemy = (o: number) => !friend(s, o, n), open = (i: number) => enemy(s.owner[i]) && !barred(s, n, i);
  const force = s.nations.map(() => 1); for (const u of s.units) force[u.n] += UNITS[u.type].gold;
  // 主要目標：接壤國中相對較弱者；每 8 回合重新評估，避免搖擺
  const len = s.nations.map(() => 0); s.owner.forEach((o, i) => { if (o === n) for (const q of w.adj[i]) if (open(q)) len[s.owner[q]]++; });
  const all = s.nations.map((_, i) => i).filter((m) => s.nations[m].alive && enemy(m)), any = field(s.owner.flatMap((_, i) => open(i) ? [i] : []));
  // 大地圖邊界漫長，只有接壤處夠多的國家才會成為主攻對象；沒有接壤時，選離得最近的
  const foe = all.filter((m) => len[m]).sort((a, b) => force[a] / (len[a] + 6) - force[b] / (len[b] + 6))[0] ?? all.map((m) => { const d = field(s.owner.flatMap((o, i) => o === m && !barred(s, n, i) ? [i] : [])); return [Math.min(...s.owner.flatMap((o, i) => o === n ? [d[i]] : [99])), m]; }).sort((a, b) => a[0] - b[0])[0]?.[1];
  if (foe === undefined) return;
  const goals = w.capitals.filter((c) => s.owner[c] === foe); const city = w.provinces.flatMap((p, i) => p.city && s.owner[i] === foe ? [i] : []);
  const toGoal = field(goals.length ? goals : city.length ? city : s.owner.flatMap((o, i) => o === foe ? [i] : [])), toFoe = field(s.owner.flatMap((o, i) => o === foe ? [i] : []));
  const threat = (p: number) => { let t = 0; for (const q of w.adj[p]) for (const o of unitsAt(s, q)) if (enemy(o.n)) t += UNITS[o.type].atk; return t; };
  const cap = homeOf(s, n), toCap = field(cap < 0 ? [] : [cap]);
  // 敵軍逼近首都時回防；大地圖只調動附近的部隊
  const alarm = cap >= 0 && (s.owner[cap] !== n || s.units.filter((u) => enemy(u.n) && toCap[u.at] <= 3).length >= 2);
  const mine = () => s.units.filter((u) => u.n === n);
  const order = mine().filter((u) => full || (!u.moved && !u.attacked && !u.hero)).sort((a, b) => (b.type === 'archer' ? 1e3 : UNITS[b.type].gold) - (a.type === 'archer' ? 1e3 : UNITS[a.type].gold)).map((u) => u.id);
  const act = function* (id: number): Generator<Event[]> {
    const u = s.units.find((x) => x.id === id); if (!u || (u.moved && u.attacked)) return;
    const st = stats(s, u), hurt = st.hp / st.max, home = u.at, cityKind = w.provinces[home].city, mates = unitsAt(s, home).length, guard = s.owner[home] === n && ((cityKind === 'capital' && mates <= (any[home] <= 4 ? 3 : 1)) || (cityKind === 'city' && any[home] <= 2 && mates === 1)), back = alarm && (!big || toCap[home] <= 12);
    const spots: number[] = [home, ...(guard ? [] : reachable(s, u).keys())]; let best = { v: -1e9, to: home, tgt: null as Unit | null };
    for (const to of spots) {
      const p = w.provinces[to], own = s.owner[to]; let v = -Math.min(any[to], big ? 60 : 9) * .8 - Math.min(toFoe[to], any[to] + 8) * 1.6 - Math.min(toGoal[to], any[to] + 14) * .5 - (back ? Math.min(12, toCap[to]) * 1.6 : 0);
      if (enemy(own)) v += 9 + p.gold + (p.city === 'capital' ? 60 : p.city ? 22 : 0);
      v += RULES.terrainDef[p.terrain] * 6 + (p.city ? 2 : 0) + s.fort[to] + Math.min(3, unitsAt(s, to).filter((x) => x.n === n && x !== u).length) * .8;
      if (any[to] <= 3) { const t = threat(to); v -= Math.max(0, t / st.def - 1.5) * 2 * (2 - hurt) * (1 - bold * .7); if (hurt < .4) v -= t * .4 - (p.city ? 8 : 0);
        if (!u.attacked) for (const a of attackable(s, u, to)) { const t = bestTarget(s, u, a, to); if (!t) continue; const f = forecast(s, u, t, to), hp = stats(s, t).hp; let g = Math.min((f.min + f.max) / 2, hp) / stats(s, t).max * UNITS[t.type].gold * .16 - f.counterMax / st.max * UNITS[u.type].gold * .15 * (1 - bold * .7) + (f.kills ? 14 : 0) + (t.n === foe ? 3 : 0) + (w.provinces[a].city ? 4 : 0); if (f.counterMax >= st.hp) g -= 25 * (1 - bold); if (g > 0 && v + g > best.v) best = { v: v + g, to, tgt: t }; } }
      if (v > best.v) best = { v, to, tgt: null };
    }
    if (best.to !== home) yield go({ type: 'MOVE', unit: id, to: best.to });
    if (best.tgt && s.winner === null && s.story?.ch === ch) yield go({ type: 'ATTACK', unit: id, target: best.tgt.id });
  };
  // 英雄換到同一領地更強、還沒行動的部隊
  const lead = mine().find((u) => u.hero && !u.moved && !u.attacked), better = lead && unitsAt(s, lead.at).filter((u) => u.n === n && !u.hero && !u.moved && UNITS[u.type].gold > UNITS[lead.type].gold).sort((x, y) => UNITS[y.type].gold - UNITS[x.type].gold)[0];
  if (full && lead && better) yield go({ type: 'TRANSFER', unit: lead.id, to: better.id });
  for (const id of order) { yield* act(id); if (s.winner !== null || s.story?.ch !== ch) return; }
  // 戰鬥清出空缺後，還沒動的部隊再判斷一次
  for (const id of order) { const u = s.units.find((x) => x.id === id); if (u && !u.moved && !u.attacked) yield* act(id); if (s.winner !== null || s.story?.ch !== ch) return; }
  if (!full) return;
  const near = (i: number) => any[i], army = mine(), land = s.owner.flatMap((o, i) => o === n ? [i] : []);
  const keep = heroReady(s, n) && s.owner[cap] === n && !land.some((i) => w.provinces[i].city && near(i) <= 2 && threat(i) > 40) ? HEROES[me.hero.id].gold : 0; // 英雄可再招募時先存錢
  if (heroReady(s, n) && me.gold >= HEROES[me.hero.id].gold) { const u = s.owner[cap] === n ? army.filter((x) => !x.hero && x.at === cap).sort((a, b) => stats(s, b).hp - stats(s, a).hp)[0] : undefined; if (u) yield go({ type: 'HERO', unit: u.id }); }
  // 內政：安全地區先開發。工業不足時先蓋工廠，其餘蓋商業；收入高的地方留給商業
  const safe = land.filter((i) => near(i) > 1 && used(s, i) < RULES.slots).sort((a, b) => used(s, a) - used(s, b)), inc = income(s, n), B = RULES.build;
  if (safe.length) {
    const budget = Math.max(0, me.gold - keep * .6) * (s.turn < 15 ? .5 : .3); let gold = budget, ind = me.ind * .6; const f = Math.min(safe.length, Math.floor(gold / B.industry.gold), Math.floor(ind / B.industry.industry));
    if (inc.ind < inc.gold * .35 && f > 0) { const k = Math.ceil(f * .5); yield go({ type: 'DEVELOP', what: 'industry', list: safe.splice(0, k) }); gold -= k * B.industry.gold; ind -= k * B.industry.industry; }
    const c = Math.min(safe.length, Math.floor(gold / B.commerce.gold), Math.floor(ind / B.commerce.industry)); if (c > 0) yield go({ type: 'DEVELOP', what: 'commerce', list: safe.slice(0, c) });
  }
  // 前線城市：有餘裕時升兵營、築堡壘
  const cities = land.filter((i) => recruitLevel(s, i) > 0 && (near(i) <= 12 || i === cap)).sort((a, b) => (threat(b) + (b === cap && alarm ? 200 : 0)) - (threat(a) + (a === cap && alarm ? 200 : 0)) || near(a) - near(b));
  const edge = cities.filter((i) => near(i) <= 5); if (me.gold > 900 && me.ind > 150) { const c = edge.find((i) => !buildBlock(s, i, 'camp')); if (c !== undefined && !edge.some((i) => recruitLevel(s, i) === 3)) yield go({ type: 'BUILD', at: c, what: 'camp' }); }
  if (me.gold > 1200 && me.ind > 150) { const c = edge.find((i) => near(i) <= 2 && s.fort[i] < 2 && !buildBlock(s, i, 'fort')); if (c !== undefined) yield go({ type: 'BUILD', at: c, what: 'fort' }); }
  let tot = army.length; const cnt = (t: UnitType) => army.filter((x) => x.type === t).length, arch = cnt('archer'), cav = cnt('cavalry'); let a = arch, v = cav; const limit = big ? land.length * .3 + 25 : 999;
  for (const c of cities) while (unitsAt(s, c).length < 5 && !unitsAt(s, c).some((u) => u.n !== n)) {
    const lv = recruitLevel(s, c); let t: UnitType = 'infantry'; if (tot >= limit && threat(c) < 20) return;
    if (lv > 2 && me.gold >= 500 && me.ind >= 100) t = 'heavycav'; else if (lv > 1 && me.gold >= 300 && me.ind >= 50) t = 'heavy'; else if (lv > 1 && me.ind >= 50 && threat(c) < 20 && me.gold >= 120) return;
    else if (a < tot * .2 && me.gold >= 150) t = 'archer'; else if (lv > 1 && v < tot * .3 && me.gold >= 180) t = 'cavalry';
    if (me.gold < UNITS[t].gold + keep) return; yield go({ type: 'RECRUIT', at: c, unitType: t }); tot++; if (t === 'archer') a++; if (t === 'cavalry') v++;
  }
}
