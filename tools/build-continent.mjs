// 由 map-source/continent_3000 產生 src/data/continent.json（行省、城市、肥沃度、地名、各時期疆域）。用法：node tools/build-continent.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { CAPITALS, LANG } from './rename-places.mjs';
const dir = new URL('../map-source/continent_3000/', import.meta.url), read = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const W = read('world.json'), T = read('territories.json'), P = W.provinces, N = P.length, A = P.map((_, i) => i);
const rngOf = (a) => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, r = rngOf(20270102);
const ix = new Map(P.map((p, i) => [p.id, i])), adj = P.map((p) => new Map(p.neighbors.map((n) => [ix.get(n.id), n.border]))), zone = P.map((p) => Number(p.stateId.slice(1)) + 1), at = P.map((p) => p.anchor), dst = (a, b) => Math.hypot(at[a][0] - at[b][0], at[a][1] - at[b][1]);
// ── 海峽：西方大島與大陸、東北小島 ──
const comp = A.map(() => -1); let nc = 0; for (const i of A) if (comp[i] < 0) { const s = [i]; comp[i] = nc; for (const c of s) for (const q of adj[c].keys()) if (comp[q] < 0) { comp[q] = nc; s.push(q); } nc++; }
const pool = []; for (const a of A) if (P[a].coastal) for (const b of A) if (a < b && comp[a] !== comp[b] && P[b].coastal && dst(a, b) < 900) pool.push([dst(a, b), a, b]); pool.sort((x, y) => x[0] - y[0]);
const straits = []; for (const [, a, b] of pool) { const small = comp.filter((c) => c === comp[a]).length < 5 || comp.filter((c) => c === comp[b]).length < 5; if (straits.filter((s) => comp[s[0]] + comp[s[1]] === comp[a] + comp[b]).length >= (small ? 1 : 4) || straits.some((s) => s.some((x) => dst(x, a) < 700 || dst(x, b) < 700))) continue; straits.push([a, b]); adj[a].set(b, 'strait'); adj[b].set(a, 'strait'); }
// ── 疆域：合併勢力代號，並把漏塗的零星領地併入周圍 ──
const ORDER = ['empire', 'church', 'kingdom', 'sanctum', 'horde', 'tribe', 'city', 'outlaw', 'crown', 'grand_ne', 'grand_sw', 'grand_se'], code = T.factions.map((f) => f.id === 'grand_nw' ? 0 : ORDER.indexOf(f.id));
const era = (k) => { const o = [...T.eras[k].own].map((c) => c === '.' ? -1 : code[parseInt(c, 36)]), seen = new Set(); const fixed = [...o]; for (const i of A) if (!seen.has(i)) { const s = [i]; seen.add(i); for (const c of s) for (const [q, b] of adj[c]) if (b !== 'strait' && !seen.has(q) && o[q] === o[i]) { seen.add(q); s.push(q); } if (s.length > 4 || (adj[i].size === 1 && o[i] >= 0)) continue; const c = {}; for (const u of s) for (const q of adj[u].keys()) if (!s.includes(q) && o[q] >= 0) c[o[q]] = (c[o[q]] ?? 0) + 1; const b = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; if (b) for (const u of s) fixed[u] = Number(b[0]); } return fixed; };
const E = { old: era(0), fall: era(1), ten: era(3), dukes: era(4), now: era(5) };
// 政變後：捨棄中土、東北遭蠻族深入；其餘同十年前
const near = (src, lim) => { const d = A.map(() => 99), q = [...src]; src.forEach((i) => d[i] = 0); for (const c of q) if (d[c] < lim) for (const [x] of adj[c]) if (d[x] === 99) { d[x] = d[c] + 1; q.push(x); } return d; };
E.coup = E.ten.map((o, i) => o === 0 && E.now[i] !== 0 ? E.now[i] : o); const raid = near(A.filter((i) => E.ten[i] === 4 && [10, 19, 20, 30, 9].includes(zone[i])), 3); A.forEach((i) => { if (E.dukes[i] === 9 && [29, 30, 40].includes(zone[i]) && raid[i] <= 3) E.coup[i] = 4; });
// ── 行省：每省 5～8 塊，盡量不跨越現在與四大公爵時期的國界 ──
const sig = A.map((i) => E.now[i] * 20 + E.dukes[i]), K0 = Math.round(N / 6.4), of = A.map(() => -1), G = [], landN = A.map((i) => [...adj[i]].filter(([, b]) => b !== 'strait' || comp[i] !== comp[0] && comp.filter((c) => c === comp[i]).length < 5 || comp.filter((c) => c === comp[[...adj[i].keys()][0]]).length < 5).map(([q]) => q));
A.forEach((i) => landN[i].forEach((q) => { if (!landN[q].includes(i)) landN[q].push(i); }));
const conn = (S) => { const f = S.values().next().value, s = [f], v = new Set(s); for (const c of s) for (const q of landN[c]) if (S.has(q) && !v.has(q)) { v.add(q); s.push(q); } return v.size === S.size; };
{ const sg = new Map(); for (const i of A) if (!sg.has(i)) { const s = [i]; sg.set(i, 1); const c = [i]; for (const x of s) for (const q of landN[x]) if (!sg.has(q) && sig[q] === sig[i]) { sg.set(q, 1); s.push(q); c.push(q); }
  const k = Math.max(1, Math.round(c.length / 6.4)), sd = [c[Math.floor(r() * c.length)]]; while (sd.length < k) { let b = 0, bd = -1; for (const x of c) { const d = Math.min(...sd.map((y) => dst(x, y))) * (.75 + r() * .5); if (d > bd) { bd = d; b = x; } } sd.push(b); }
  const g0 = G.length; for (const x of sd) { of[x] = G.length; G.push(new Set([x])); } for (let left = c.length - k; left > 0;) { let did = false; for (const g of sd.map((_, j) => g0 + j).sort((a, b) => G[a].size - G[b].size)) { let b = -1, bd = 1e9; for (const x of G[g]) for (const q of landN[x]) if (of[q] < 0 && sig[q] === sig[i]) { const d = dst(q, sd[g - g0]); if (d < bd) { bd = d; b = q; } } if (b >= 0) { of[b] = g; G[g].add(b); left--; did = true; break; } } if (!did) break; } } }
const size = (g) => G[g].size, nbG = (g) => [...new Set([...G[g]].flatMap((i) => landN[i].map((q) => of[q])))].filter((x) => x !== g);
const move = (i, b) => { G[of[i]].delete(i); G[b].add(i); of[i] = b; };
for (let t = 0; t < 400000; t++) { const badG = G.flatMap((g, j) => g.size && (g.size < 5 || g.size > 8) ? [j] : []); if (!badG.length) break; const g = badG[Math.floor(r() * badG.length)];
  if (size(g) < 5) { // 先試合併，再向鄰省要一塊
    const l = nbG(g), same = (b) => sig[[...G[g]][0]] === sig[[...G[b]][0]] ? 0 : 1, m = l.filter((b) => size(b) + size(g) <= 8).sort((a, b) => same(a) - same(b))[0]; if (m !== undefined && (size(g) < 3 || r() < .3)) { for (const i of [...G[g]]) move(i, m); continue; }
    const c = [...G[g]].flatMap((i) => landN[i].filter((q) => of[q] !== g)).filter((q) => { const s = new Set(G[of[q]]); s.delete(q); return s.size && (s.size >= 5 || r() < .15) && conn(s); }).sort((a, b) => (sig[a] === sig[[...G[g]][0]] ? 0 : 1) - (sig[b] === sig[[...G[g]][0]] ? 0 : 1)); if (c.length) move(c[Math.floor(r() * Math.min(3, c.length))], g); else if (l.length) { const m2 = l.sort((a, b) => size(a) - size(b))[0]; for (const i of [...G[g]]) move(i, m2); }
  } else { const c = [...G[g]].filter((i) => { const s = new Set(G[g]); s.delete(i); return conn(s) && landN[i].some((q) => of[q] !== g); }), i = c[Math.floor(r() * c.length)]; const to = landN[i].map((q) => of[q]).filter((x) => x !== g).sort((a, b) => size(a) - size(b))[0]; if (size(g) >= 10) { // 對半切
      const a = [...G[g]], x = a[0], y = a.sort((p, q) => dst(q, x) - dst(p, x))[0], n = G.length; G.push(new Set()); const s1 = new Set([x]), s2 = new Set([y]); let more = true; while (more) { more = false; for (const s of [s1, s2].sort((p, q) => p.size - q.size)) { const q = [...s].flatMap((c) => landN[c]).find((c) => of[c] === g && !s1.has(c) && !s2.has(c)); if (q !== undefined) { s.add(q); more = true; break; } } } for (const c of s2) move(c, n); } else move(i, to); } }
const groups = G.filter((g) => g.size).sort((a, b) => Math.min(...a) - Math.min(...b)); if (groups.some((g) => g.size < 5 || g.size > 8 || !conn(g))) throw Error('行省大小不符 ' + groups.map((g) => g.size).filter((x) => x < 5 || x > 8)); groups.forEach((g, j) => g.forEach((i) => of[i] = j));
// ── 首都與劇情城市 ──
const river = A.map((i) => [...adj[i].values()].includes('river')), mid = (z) => { const m = A.filter((i) => zone[i] === z); return [m.reduce((a, i) => a + at[i][0], 0) / m.length, m.reduce((a, i) => a + at[i][1], 0) / m.length]; };
const city = A.map(() => null), fixed = new Map(), taken = new Set();
const pickAt = (z, ok, [dx, dy] = [0, 0]) => { const c = mid(z); return A.filter((i) => zone[i] === z && !taken.has(of[i]) && P[i].terrain !== 'mountain' && ok(i)).sort((a, b) => Math.hypot(at[a][0] - c[0] - dx, at[a][1] - c[1] - dy) - Math.hypot(at[b][0] - c[0] - dx, at[b][1] - c[1] - dy) - (river[a] ? 60 : 0) + (river[b] ? 60 : 0))[0]; };
const set = (i, name, kind) => { if (i === undefined) throw Error('找不到位置 ' + name); city[i] = kind; fixed.set(i, name); taken.add(of[i]); return i; };
const always = (n) => (i) => [E.old, E.fall, E.ten, E.now].every((e) => e[i] === n || (n > 5 && e !== E.ten && e !== E.now));
const ZCAP = [38, 42, 52, 4, 7, 11, 60, 56], caps = ZCAP.map((z, n) => set(pickAt(z, (i) => always(n)(i) && (n !== 6 || P[i].coastal)), CAPITALS[n], 'capital'));
const own = (e, n) => (i) => E[e][i] === n, places = {
  瓦倫菲爾德: pickAt(26, own('dukes', 0)), 奧登費爾斯: pickAt(15, own('dukes', 4), [0, 250]), 里特斯皮茨: pickAt(14, own('dukes', 4), [150, 200]),
  法爾肯海姆: pickAt(35, own('dukes', 10)), 施泰因瓦赫: pickAt(29, own('dukes', 9), [-150, 150]), 澤布呂克: pickAt(47, own('dukes', 11), [250, 0]),
  卡波馬里納: pickAt(49, (i) => E.coup[i] === 6 && P[i].coastal), 里瓦洛雷: pickAt(50, (i) => E.coup[i] === 6 && P[i].coastal),
  格倫明德: pickAt(19, own('coup', 4)), 齊格菲爾德: pickAt(20, own('coup', 4)), 諾德哈芬: pickAt(10, (i) => E.coup[i] === 4 && P[i].coastal && at[i][1] < 1500),
  貝倫豪森: pickAt(25, own('coup', 4)), 林登布呂克: pickAt(34, own('coup', 1)) };
for (const [n, i] of Object.entries(places)) set(i, n, 'city');
groups.forEach((g, j) => { if (taken.has(j)) return; const c = [...g], x = c.reduce((a, i) => a + at[i][0], 0) / c.length, y = c.reduce((a, i) => a + at[i][1], 0) / c.length; city[c.sort((a, b) => score(b) - score(a))[0]] = 'city'; function score(i) { return -Math.hypot(at[i][0] - x, at[i][1] - y) / 60 + (river[i] ? 1.2 : 0) + (P[i].coastal ? .8 : 0) + { plain: 2, forest: 0, hill: .5, mountain: -3 }[P[i].terrain]; } });
// ── 肥沃度：河邊與沿海平原肥沃，中土與山區貧瘠 ──
const DRY = new Set([14, 16, 24, 25, 26, 34, 35]), gold = A.map((i) => { const t = P[i].terrain, wet = river[i] || P[i].coastal, dry = DRY.has(zone[i]); if (t === 'mountain' || t === 'hill') return wet && !dry && t === 'hill' ? 2 : 1; if (dry) return river[i] && t === 'plain' ? 2 : 1; if (wet) return t === 'plain' ? 3 : 2; return t === 'plain' && landN[i].some((q) => river[q]) ? 2 : 1; });
for (const c of caps) gold[c] = 3;
const industry = A.map((i) => P[i].terrain === 'hill' || P[i].terrain === 'mountain' ? 2 : 1);
// ── 地名：沿用最早的主人，所以被奪走的帝國土地仍是帝國地名 ──
const MORE = { 0: [['阿爾', '貝爾', '布倫', '達爾', '埃格', '埃伯', '法肯', '弗里', '蓋斯', '戈特', '哈爾', '海登', '赫爾', '希爾', '伊門', '卡爾', '凱瑞', '克羅', '勞恩', '利希', '馬林', '梅澤', '內卡', '奧斯', '普倫', '拉文', '萊恩', '薩爾', '施拉', '托爾', '特勞', '烏芬', '維瑟', '沃爾', '文德', '策勒'], ['海姆', '貝克', '霍夫', '洛特', '魯厄', '維勒', '基興', '阿赫'], ['羅德', '哈特'], ['霍厄', '比希'], ['霍恩', '埃克'], ['薩特', '韋德'], ['加特', '瑙']] };
for (const [n, l] of Object.entries(MORE)) l.forEach((x, k) => LANG[n][k].push(...x));
const lang = A.map((i) => E.old[i] !== 0 ? E.old[i] : [6, 7].includes(E.now[i]) ? E.now[i] : 0), used = new Set([...CAPITALS, ...Object.keys(places)]), PRE = ['', '', '新', '舊', '上', '下'], KEY = { plain: 1, forest: 2, hill: 3, mountain: 4 }, pick = (l) => l[Math.floor(r() * l.length)];
const make = (n, k) => { for (let t = 0; t < 9000; t++) { const a = pick(LANG[n][0]), b = pick(LANG[n][t > 300 ? 1 + Math.floor(r() * 5) : k]); if (a.at(-1) === b[0] || a === b) continue; const v = (t > 300 || r() < .04 ? pick(PRE) : '') + a + b; if (!used.has(v)) { used.add(v); return v; } } throw Error('地名不足'); };
const stName = (g) => { const n = lang[g.values().next().value]; for (let t = 0; t < 9000; t++) { const a = pick(LANG[n][0]), b = pick(LANG[n][6]), v = (t > 20 ? pick(['', '東', '西', '南', '北', '上', '下']) : '') + a + b; if (a.at(-1) !== b[0] && !used.has(v)) { used.add(v); return v; } } throw Error('省名不足'); };
const states = groups.map(stName), names = A.map((i) => fixed.get(i) ?? make(lang[i], P[i].coastal && r() < .5 ? 5 : KEY[P[i].terrain]));
const enc = (e) => e.map((v) => { if (v < 0) throw Error('有無主領地'); return v.toString(36); }).join('');
const out = { width: W.width, height: W.height, rivers: W.rivers, barriers: W.barriers.map((b) => b.flat()), states, eras: Object.fromEntries(Object.entries(E).map(([k, v]) => [k, enc(v)])), places: { ...places, 艾倫堡: caps[0] },
  name: names, state: of, zone, terrain: P.map((p) => 'pfhm'[['plain', 'forest', 'hill', 'mountain'].indexOf(p.terrain)]).join(''), gold: gold.join(''), industry: industry.join(''), city: city.map((c) => c === 'capital' ? 'C' : c ? 'c' : '.').join(''), coastal: P.map((p) => p.coastal ? 1 : 0).join(''), anchor: at.flat(), polygon: P.map((p) => p.polygon.flat()), link: adj.map((m) => [...m].map(([q, b]) => b === 'normal' ? q : b === 'river' ? q + 10000 : q + 20000)) };
writeFileSync(new URL('../src/data/continent.json', import.meta.url), JSON.stringify(out));
const cnt = (e) => E[e].reduce((m, o) => (m[o] = (m[o] ?? 0) + 1, m), {}); console.log('行省', groups.length, '海峽', straits.map(([a, b]) => zone[a] + '-' + zone[b]).join(' '), '肥沃度', gold.reduce((m, g) => (m[g]++, m), { 1: 0, 2: 0, 3: 0 })); for (const k in E) console.log(k, JSON.stringify(cnt(k)));
const d = near([caps[0]], 99); console.log('離帝都', Object.entries(places).map(([n, i]) => n + d[i]).join(' ')); console.log(names.slice(0, 12).join(' '), states.slice(0, 8).join(' '), names.filter((_, i) => zone[i] === 60).slice(0, 8).join(' '));
