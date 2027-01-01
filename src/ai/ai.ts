import { apply, attackable, bestTarget, buildCost, barred, capitalOf, forecast, heroReady, HEROES, reachable, RULES, stats, unitsAt, UNITS, type Command, type Event, type State, type Unit, type UnitType } from '../core/game';
import { getWorld } from '../core/world';
/** 逐步產生一個 AI 陣營的完整回合，不含 END_TURN。 */
export function* aiTurn(s: State): Generator<Event[]> {
  const w = getWorld(s.map), n = s.current, me = s.nations[n];
  const go = (c: Command) => apply(s, c);
  const field = (src: number[]) => { const d = s.owner.map(() => 99), q = [...src]; src.forEach((x) => d[x] = 0); for (const c of q) for (const x of w.adj[c]) if (d[x] === 99) { d[x] = d[c] + 1; q.push(x); } return d; };
  const power = (m: number) => s.units.reduce((a, u) => u.n === m ? a + UNITS[u.type].gold : a, 0) + 1;
  // 主要目標：接壤國中相對較弱者；每 8 回合重新評估，避免搖擺
  const len = s.nations.map(() => 0); s.owner.forEach((o, i) => { if (o === n) for (const q of w.adj[i]) if (!barred(s, n, q)) len[s.owner[q]]++; }); len[n] = 0;
  const all = s.nations.map((_, i) => i), foe = all.filter((m) => len[m]).sort((a, b) => power(a) / (len[a] + 6) - power(b) / (len[b] + 6))[0] ?? all.find((m) => m !== n && s.nations[m].alive);
  if (foe === undefined) return;
  const any = field(s.owner.flatMap((o, i) => o !== n && !barred(s, n, i) ? [i] : []));
  const goals = w.capitals.filter((c) => s.owner[c] === foe); const city = w.provinces.flatMap((p, i) => p.city && s.owner[i] === foe ? [i] : []);
  const toGoal = field(goals.length ? goals : city.length ? city : s.owner.flatMap((o, i) => o === foe ? [i] : [])), toFoe = field(s.owner.flatMap((o, i) => o === foe ? [i] : []));
  const threat = (p: number) => { let t = 0; for (const q of w.adj[p]) for (const o of s.units) if (o.at === q && o.n !== n) t += UNITS[o.type].atk; return t; };
  const cap = capitalOf(w, n), toCap = field([cap]);
  // 敵軍逼近首都時全軍回防
  const alarm = s.owner[cap] !== n || s.units.filter((u) => u.n !== n && toCap[u.at] <= 3).length >= 2;
  const mine = () => s.units.filter((u) => u.n === n);
  const order = mine().sort((a, b) => (b.type === 'archer' ? 1e3 : UNITS[b.type].gold) - (a.type === 'archer' ? 1e3 : UNITS[a.type].gold)).map((u) => u.id);
  const act = function* (id: number): Generator<Event[]> {
    const u = s.units.find((x) => x.id === id); if (!u || (u.moved && u.attacked)) return;
    const st = stats(s, u), hurt = st.hp / st.max, home = u.at, cityKind = w.provinces[home].city, mates = unitsAt(s, home).length, guard = (cityKind === 'capital' && mates <= (any[home] <= 4 ? 3 : 1)) || (cityKind === 'city' && any[home] <= 2 && mates === 1);
    const spots: number[] = [home, ...(guard ? [] : reachable(s, u).keys())]; let best = { v: -1e9, to: home, tgt: null as Unit | null };
    for (const to of spots) {
      const p = w.provinces[to], own = s.owner[to]; let v = -Math.min(any[to], 9) * .8 - toFoe[to] * 1.6 - toGoal[to] * .5 - (alarm ? Math.min(12, toCap[to]) * 1.6 : 0);
      if (own !== n) v += 9 + p.gold + (p.city === 'capital' ? 60 : p.city ? 22 : 0);
      v += RULES.terrainDef[p.terrain] * 6 + (p.city ? 2 : 0) + Math.min(3, unitsAt(s, to).filter((x) => x.n === n && x !== u).length) * .8;
      v -= Math.max(0, threat(to) / st.def - 1.5) * 2 * (2 - hurt); if (hurt < .4) v -= threat(to) * .4 - (p.city ? 8 : 0);
      if (!u.attacked) for (const a of attackable(s, u, to)) { const t = bestTarget(s, u, a, to); if (!t) continue; const f = forecast(s, u, t, to), hp = stats(s, t).hp; let g = Math.min((f.min + f.max) / 2, hp) / stats(s, t).max * UNITS[t.type].gold * .16 - f.counterMax / st.max * UNITS[u.type].gold * .15 + (f.kills ? 14 : 0) + (t.n === foe ? 3 : 0) + (w.provinces[a].city ? 4 : 0); if (f.counterMax >= st.hp) g -= 25; if (g > 0 && v + g > best.v) best = { v: v + g, to, tgt: t }; }
      if (v > best.v) best = { v, to, tgt: null };
    }
    if (best.to !== home) yield go({ type: 'MOVE', unit: id, to: best.to });
    if (best.tgt && s.winner === null) yield go({ type: 'ATTACK', unit: id, target: best.tgt.id });
  };
  // 英雄換到同一領地更強、還沒行動的部隊
  const lead = mine().find((u) => u.hero && !u.moved && !u.attacked), better = lead && unitsAt(s, lead.at).filter((u) => u.n === n && !u.hero && !u.moved && UNITS[u.type].gold > UNITS[lead.type].gold).sort((x, y) => UNITS[y.type].gold - UNITS[x.type].gold)[0];
  if (lead && better) yield go({ type: 'TRANSFER', unit: lead.id, to: better.id });
  for (const id of order) { yield* act(id); if (s.winner !== null) return; }
  // 戰鬥清出空缺後，還沒動的部隊再判斷一次
  for (const id of order) { const u = s.units.find((x) => x.id === id); if (u && !u.moved && !u.attacked) yield* act(id); if (s.winner !== null) return; }
  const near = (i: number) => any[i], army = mine();
  const save = s.turn % 20 >= 12 && heroReady(s, n) && !w.provinces.some((p, i) => p.city && s.owner[i] === n && threat(i) > 40);
  if (heroReady(s, n) && me.gold >= HEROES[me.hero.id].gold) { const u = s.owner[cap] === n ? army.filter((x) => !x.hero && x.at === cap).sort((a, b) => stats(s, b).hp - stats(s, a).hp)[0] : undefined; if (u) yield go({ type: 'HERO', unit: u.id }); }
  // 內政：安全地區先升級便宜的商會
  let budget = me.gold * (s.turn < 25 ? .4 : .25);
  for (; ;) { let b = -1, bc = 1e9; s.owner.forEach((o, i) => { if (o === n && near(i) > 1) { const c = buildCost(s, i, 'commerce'); if (c !== null && c < bc) { bc = c; b = i; } } }); if (b < 0 || bc > budget) break; budget -= bc; yield go({ type: 'BUILD', at: b, what: 'commerce' }); }
  if (me.ind < 50 && me.gold > 200 && s.turn % 3 === 0) { const i = s.owner.findIndex((o, k) => o === n && near(k) > 1 && s.ind[k] === 0); if (i >= 0) yield go({ type: 'BUILD', at: i, what: 'industry' }); }
  if (save) return;
  const cities = w.provinces.flatMap((p, i) => p.city && s.owner[i] === n ? [i] : []).sort((a, b) => (threat(b) + (b === cap && alarm ? 200 : 0)) - (threat(a) + (a === cap && alarm ? 200 : 0)) || near(a) - near(b));
  for (const c of cities) while (unitsAt(s, c).length < 5) {
    const cnt = (t: UnitType) => mine().filter((x) => x.type === t).length, tot = mine().length; let t: UnitType = 'infantry';
    if (me.gold >= 500 && me.ind >= 100) t = 'heavycav'; else if (me.gold >= 300 && me.ind >= 50) t = 'heavy'; else if (me.ind >= 50 && threat(c) < 20 && me.gold >= 120) return;
    else if (cnt('archer') < tot * .2 && me.gold >= 150) t = 'archer'; else if (cnt('cavalry') < tot * .3 && me.gold >= 180) t = 'cavalry';
    if (me.gold < UNITS[t].gold) return; yield go({ type: 'RECRUIT', at: c, unitType: t });
  }
}
