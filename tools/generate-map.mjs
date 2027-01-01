// 產生原創地圖。用法：node tools/generate-map.mjs
import { Delaunay } from 'd3-delaunay';
import { writeFileSync } from 'node:fs';
const rngOf = (a) => () => { a |= 0; a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h; };
function noise2(seed) {
  const g = (x, y) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ seed; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const sm = (t) => t * t * (3 - 2 * t);
  const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  return (x, y, o = 4) => { let s = 0, a = .5, t = 0; for (let k = 0; k < o; k++) { s += a * n(x, y); t += a; x *= 2.03; y *= 2.03; a *= .5; } return s / t; };
}
const PRE = [ // 東 西 南 北 的地名字根
  '曦青蒼翠竹露霞旭蘭碧汀鶴桐瀾榆萱芷湘清辰',
  '暮赤鐵棘銅岩褐鷹戈焰燼斷磐丹礫狼峻鋒荊石',
  '金炎椰榕沙琥麥陽橙螺珀蕉鹽駝晴葵珊茜蜜棠',
  '霜雪寒玄冰朔銀鴉松凜白幽星岑樺熊嵐夜冽靄'];
const SUF = { plain: '原野川陵田橋里屯', forest: '林森蔭柯', hill: '丘坡岡坪', mountain: '嶺峰岳關', coast: '浦灣津港汀埠' };
const CAP = ['曦都', '暮都', '炎都', '霜都'];

function build({ id, name, N, W, H, seed }) {
  const r = rngOf(seed), nz = noise2(seed), nz2 = noise2(seed + 77);
  const pad = 60, M = Math.round(N / .5);
  let pts = Array.from({ length: M }, () => [pad + r() * (W - 2 * pad), pad + r() * (H - 2 * pad)]);
  let vor;
  for (let k = 0; k < 4; k++) {
    vor = Delaunay.from(pts).voronoi([0, 0, W, H]);
    if (k < 3) pts = pts.map((p, i) => { const c = vor.cellPolygon(i); let x = 0, y = 0; for (const q of c.slice(1)) { x += q[0]; y += q[1]; } const n = c.length - 1, f = k == 2 ? .6 : 1; return [p[0] + (x / n - p[0]) * f, p[1] + (y / n - p[1]) * f]; });
  }
  const border = pts.map((_, i) => vor.cellPolygon(i).some(([x, y]) => x < 2 || y < 2 || x > W - 2 || y > H - 2));
  const elev = pts.map(([x, y], i) => {
    if (border[i]) return -9;
    const u = (x / W - .5) * 2, v = (y / H - .5) * 2, d = Math.pow(Math.abs(u), 2.6) + Math.pow(Math.abs(v), 2.6);
    const inner = Math.exp(-(((u - .06) / .2) ** 2 + ((v + .04) / .25) ** 2)); // 中央內海
    return nz(x / 420, y / 420) * 1.5 - d * .75 - inner * 1.1;
  });
  const nb = pts.map((_, i) => [...vor.neighbors(i)]);
  const order = pts.map((_, i) => i).sort((a, b) => elev[b] - elev[a]);
  // 從最高處往外長，確保大陸相連
  const land = new Set([order[0]]), fr = new Set(nb[order[0]]);
  while (land.size < N) { let b = -1; for (const f of fr) if (!border[f] && (b < 0 || elev[f] > elev[b])) b = f; fr.delete(b); land.add(b); for (const q of nb[b]) if (!land.has(q)) fr.add(q); }
  const cells = [...land].sort((a, b) => pts[a][1] - pts[b][1] || pts[a][0] - pts[b][0]), ix = new Map(cells.map((c, i) => [c, i]));
  // 共用邊界
  const K = (p) => p[0].toFixed(1) + ',' + p[1].toFixed(1), edges = new Map();
  const polysRaw = cells.map((c) => vor.cellPolygon(c).slice(0, -1));
  polysRaw.forEach((poly, i) => poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length], ka = K(a), kb = K(b); if (ka === kb) return; const key = ka < kb ? ka + '|' + kb : kb + '|' + ka; let e = edges.get(key); if (!e) edges.set(key, e = { a: ka < kb ? a : b, b: ka < kb ? b : a, cells: [] }); e.cells.push(i); }));
  for (const [key, e] of edges) {
    const q = rngOf(hash(key) ^ seed), coast = e.cells.length < 2, L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
    e.len = L; let p = [e.a, e.b], amp = L * (coast ? .2 : .15);
    while (Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) > 9) { const o = [p[0]]; for (let k = 1; k < p.length; k++) { const [x0, y0] = p[k - 1], [x1, y1] = p[k], l = Math.hypot(x1 - x0, y1 - y0) || 1, d = (q() - .5) * 2 * amp; o.push([(x0 + x1) / 2 - (y1 - y0) / l * d, (y0 + y1) / 2 + (x1 - x0) / l * d], p[k]); } p = o; amp *= .52; }
    e.path = p.map(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]);
  }
  const ek = (a, b) => { const x = K(a), y = K(b); return x < y ? [x + '|' + y, 0] : [y + '|' + x, 1]; };
  const polys = polysRaw.map((poly) => { const o = []; poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length]; if (K(a) === K(b)) return; const [key, rev] = ek(a, b), p = edges.get(key).path; o.push(...(rev ? [...p].reverse() : p).slice(0, -1)); }); return o; });
  const adj = cells.map(() => new Map());
  for (const e of edges.values()) if (e.cells.length == 2 && e.len >= 12) { const [a, b] = e.cells; adj[a].set(b, e); adj[b].set(a, e); }
  const conn = (set) => { const s = [...set]; if (!s.length) return true; const seen = new Set([s[0]]), st = [s[0]]; while (st.length) for (const q of adj[st.pop()].keys()) if (set.has(q) && !seen.has(q)) { seen.add(q); st.push(q); } return seen.size == set.size; };
  if (!conn(new Set(cells.keys()))) throw Error('地圖不相連');
  const inPoly = (pl, x, y) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const [a, b] = pl[i], [d, e] = pl[j]; if (b > y != e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
  const edgeD = (pl, x, y) => { let m = 1e9; for (const [a, b] of pl) m = Math.min(m, Math.hypot(a - x, b - y)); return m; };
  const anchors = polys.map((pl) => { const xs = pl.map((p) => p[0]), ys = pl.map((p) => p[1]); let best = [0, 0, -1]; for (let x = Math.min(...xs); x < Math.max(...xs); x += 5) for (let y = Math.min(...ys); y < Math.max(...ys); y += 5) if (inPoly(pl, x, y)) { const d = edgeD(pl, x, y); if (d > best[2]) best = [x, y, d]; } return best; });
  // 州：5～8 郡且相連
  let st, K0 = Math.round(N / 6.4);
  outer: for (let tr = 0; ; tr++) {
    if (tr > 4000) throw Error('州分割失敗');
    st = cells.map(() => -1); const seeds = [Math.floor(r() * N)];
    while (seeds.length < K0) { let b = 0, bd = -1; anchors.forEach((p, i) => { const d = Math.min(...seeds.map((s) => Math.hypot(p[0] - anchors[s][0], p[1] - anchors[s][1]))) * (.75 + r() * .5); if (d > bd) { bd = d; b = i; } }); seeds.push(b); }
    const G = seeds.map((s, i) => { st[s] = i; return new Set([s]); });
    for (let left = N - K0; left > 0;) { let did = false; for (const g of G.map((_, i) => i).sort((a, b) => G[a].size - G[b].size)) { let b = -1, bd = 1e9; for (const c of G[g]) for (const q of adj[c].keys()) if (st[q] < 0) { const d = Math.hypot(anchors[q][0] - anchors[seeds[g]][0], anchors[q][1] - anchors[seeds[g]][1]); if (d < bd) { bd = d; b = q; } } if (b >= 0) { st[b] = g; G[g].add(b); left--; did = true; break; } } if (!did) continue outer; }
    for (let k = 0; k < 400; k++) {
      if (G.every((g) => g.size >= 5 && g.size <= 8)) break outer;
      const i = Math.floor(r() * N), a = st[i], t = [...new Set([...adj[i].keys()].map((q) => st[q]))].filter((x) => x != a && G[x].size < G[a].size); if (!t.length) continue;
      const g2 = new Set(G[a]); g2.delete(i); if (!conn(g2)) continue; const b = t[Math.floor(r() * t.length)]; G[a] = g2; G[b].add(i); st[i] = b;
    }
  }
  // 四國
  const S = K0, sadj = Array.from({ length: S }, () => new Set()), sc = Array.from({ length: S }, () => [0, 0, 0]);
  cells.forEach((_, i) => { const c = sc[st[i]]; c[0] += anchors[i][0]; c[1] += anchors[i][1]; c[2]++; for (const q of adj[i].keys()) if (st[q] != st[i]) sadj[st[i]].add(st[q]); });
  const ctr = sc.map((c) => [c[0] / c[2] / W - .5, c[1] / c[2] / H - .5]);
  const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]]; let best = null;
  for (let tr = 0; tr < 3000; tr++) {
    const so = Array(S).fill(-1), sz = [0, 0, 0, 0];
    dir.forEach(([dx, dy], n) => { const o = ctr.map((c, i) => [c[0] * dx + c[1] * dy - Math.abs(c[0] * dy + c[1] * dx) * .7 + r() * .12, i]).filter((v) => so[v[1]] < 0).sort((a, b) => b[0] - a[0]); so[o[0][1]] = n; sz[n] += sc[o[0][1]][2]; });
    let ok = true; for (let left = S - 4; left > 0;) { let did = false; for (const n of [0, 1, 2, 3].sort((a, b) => sz[a] - sz[b])) { const c = []; so.forEach((v, i) => { if (v == n) for (const q of sadj[i]) if (so[q] < 0) c.push(q); }); if (!c.length) continue; const [dx, dy] = dir[n]; c.sort((a, b) => ctr[b][0] * dx + ctr[b][1] * dy - ctr[a][0] * dx - ctr[a][1] * dy); const q = c[Math.floor(r() * Math.min(2, c.length))]; so[q] = n; sz[n] += sc[q][2]; left--; did = true; break; } if (!did) { ok = false; break; } }
    if (!ok) continue;
    const nbs = [0, 1, 2, 3].map((n) => new Set(so.flatMap((v, i) => v == n ? [...sadj[i]].map((q) => so[q]) : []).filter((x) => x != n)).size);
    const score = Math.max(...sz) - Math.min(...sz) + nbs.reduce((a, b) => a + (b < 2 ? 50 : 0), 0);
    if (!best || score < best.score) best = { so, sz, score };
  }
  const own = cells.map((_, i) => best.so[st[i]]);
  const coast = cells.map(() => false); for (const e of edges.values()) if (e.cells.length == 1) coast[e.cells[0]] = true;
  // 州城取州內最寬敞的郡；國都取本國最深處、不臨敵的州城
  const scity = Array.from({ length: S }, (_, s) => cells.map((_, i) => i).filter((i) => st[i] == s).sort((a, b) => anchors[b][2] - anchors[a][2])[0]);
  const bfs = (src) => { const d = cells.map(() => 99), q = [...src]; src.forEach((s) => d[s] = 0); for (const c of q) for (const x of adj[c].keys()) if (d[x] == 99) { d[x] = d[c] + 1; q.push(x); } return d; };
  const caps = [0, 1, 2, 3].map((n) => { const d = bfs(own.flatMap((o, i) => o != n ? [i] : [])); return scity.filter((i) => own[i] == n).sort((a, b) => d[b] - d[a])[0]; });
  const ridge = anchors.map(([x, y]) => 1 - Math.abs(nz2(x / 380, y / 380, 3) - .5) * 2), wet = anchors.map(([x, y]) => noise2(seed + 5)(x / 260, y / 260, 3));
  const isC = new Set(scity), rk = [...ridge.keys()].filter((i) => !isC.has(i)).sort((a, b) => ridge[b] - ridge[a]);
  const ter = cells.map(() => 'plain'); rk.slice(0, N * .12 | 0).forEach((i) => ter[i] = 'mountain'); rk.slice(N * .12 | 0, N * .3 | 0).forEach((i) => ter[i] = 'hill');
  rk.slice(N * .3 | 0).sort((a, b) => wet[b] - wet[a]).slice(0, N * .22 | 0).forEach((i) => ter[i] = 'forest');
  // 河流：沿郡界由山地流向海
  const V = new Map(); for (const e of edges.values()) for (const [p, q] of [[e.a, e.b], [e.b, e.a]]) { const k = K(p); if (!V.has(k)) V.set(k, { o: [], c: false }); V.get(k).o.push([K(q), e]); if (e.cells.length == 1) V.get(k).c = true; }
  const rivers = [], used = new Set(), capSet = new Set();
  const src = [...V.keys()].filter((k) => !V.get(k).c && V.get(k).o.some(([, e]) => e.cells.some((c) => ter[c] == 'mountain')));
  for (let tr = 0; tr < 60 && rivers.length < N / 28; tr++) {
    const s = src[Math.floor(r() * src.length)]; if (used.has(s)) continue;
    const D = new Map([[s, 0]]), P = new Map(), Q = new Set([s]); let end = null;
    while (Q.size) { let u = null; for (const k of Q) if (u === null || D.get(k) < D.get(u)) u = k; Q.delete(u); if (V.get(u).c) { end = u; break; } for (const [w, e] of V.get(u).o) { if (used.has(w) || e.cells.length < 2) continue; const d = D.get(u) + e.len * (1 + (Math.abs(hash(w)) % 100) / 60); if (d < (D.get(w) ?? 1e9)) { D.set(w, d); P.set(w, [u, e]); Q.add(w); } } }
    if (!end) continue; const seg = []; for (let k = end; k != s;) { const [u, e] = P.get(k); seg.unshift([u, e]); k = u; } if (seg.length < 4 || seg.length > 11) continue;
    const pts2 = []; used.add(s); used.add(end); for (const [u, e] of seg) { used.add(u); e.river = true; pts2.push(...(K(e.a) == u ? e.path : [...e.path].reverse())); } rivers.push(pts2);
  }
  // 命名
  const names = new Set(), pick = (n, t) => { for (let k = 0; k < 500; k++) { const s = PRE[n][Math.floor(r() * PRE[n].length)] + SUF[t][Math.floor(r() * SUF[t].length)]; if (s[0] != s[1] && !names.has(s)) { names.add(s); return s; } } throw Error('地名不足'); };
  const sn = new Set(), snames = best.so.map((n) => { for (; ;) { const s = PRE[n][Math.floor(r() * PRE[n].length)] + '州'; if (!sn.has(s)) { sn.add(s); return s; } } });
  const P3 = (i) => 'prov_' + String(i + 1).padStart(3, '0');
  const provinces = cells.map((_, i) => ({
    id: P3(i), name: caps.includes(i) ? CAP[own[i]] : pick(own[i], coast[i] && r() < .55 ? 'coast' : ter[i]), stateId: 'state_' + String(st[i] + 1).padStart(2, '0'), terrain: ter[i], owner: own[i],
    gold: caps.includes(i) ? 5 : ter[i] == 'plain' ? 3 + Math.floor(r() * 3) : 2 + Math.floor(r() * 2), industry: caps.includes(i) || ['hill', 'mountain'].includes(ter[i]) ? 2 : r() < .3 ? 2 : 1,
    city: caps.includes(i) ? 'capital' : isC.has(i) ? 'city' : null, coastal: coast[i], anchor: anchors[i].map((v) => Math.round(v)), polygon: polys[i].map((p) => p.map((v) => Math.round(v * 10) / 10)),
    neighbors: [...adj[i]].map(([q, e]) => ({ id: P3(q), border: e.river ? 'river' : 'normal' })) }));
  const out = { id, name, width: W, height: H, states: snames.map((nm, i) => ({ id: 'state_' + String(i + 1).padStart(2, '0'), name: nm })), rivers, provinces };
  writeFileSync(new URL(`../src/data/${id}.json`, import.meta.url), JSON.stringify(out));
  console.log(id, '郡', N, '州', S, '各國', best.sz, '河', rivers.length, 'KB', JSON.stringify(out).length / 1024 | 0, '平均鄰郡', (adj.reduce((a, m) => a + m.size, 0) / N).toFixed(2));
}
build({ id: 'world_200', name: '四方大陸', N: 200, W: 3200, H: 2000, seed: 20270 });
build({ id: 'world_120', name: '內海諸州', N: 120, W: 2480, H: 1550, seed: 4117 });
