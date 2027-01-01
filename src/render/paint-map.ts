import type { World } from '../core/world';
type C = CanvasRenderingContext2D;
const rng = (a: number) => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t), css = (c: number[], a = 1) => `rgba(${c.map((v) => v | 0).join()},${a})`;
export const pathOf = (pl: [number, number][]) => { const p = new Path2D(); pl.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };
export const inside = (pl: [number, number][], x: number, y: number) => { let c = false; for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const [a, b] = pl[i], [d, e] = pl[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
/** p、q 為領地編號；超過領地數的是不可通行的山脈，q=-1 表示海岸 */
export interface Seg { a: [number, number]; b: [number, number]; p: number; q: number } // q=-1 表示海岸
export function segments(w: World): Seg[] {
  const m = new Map<string, Seg>(); [...w.provinces.map((x) => x.polygon), ...(w.barriers ?? [])].forEach((pl, p) => pl.forEach((a, k) => { const b = pl[(k + 1) % pl.length], A = a.join(), B = b.join(), key = A < B ? A + '|' + B : B + '|' + A, s = m.get(key); if (s) s.q = p; else m.set(key, { a, b, p, q: -1 }); })); return [...m.values()];
}
type Glyph = { x: number; y: number; small?: boolean; f: (g: C) => void };
/** 整張地圖的繪圖資料；大地圖先畫縮圖，再依畫面位置補畫高解析度區塊 */
export class Painter {
  private paths: Path2D[]; private walls: Path2D[]; private box: number[][]; private sm = document.createElement('canvas'); private noise = document.createElement('canvas');
  private waves: number[][] = []; private specks: number[][] = []; private glyphs: Glyph[] = []; private coast = new Map<number, Seg[]>(); private lines = new Map<number, [Seg, boolean][]>();
  constructor(private w: World, segs: Seg[]) {
    const r = rng(99), W = w.width, H = w.height, np = w.provinces.length, all = [...w.provinces.map((p) => p.polygon), ...(w.barriers ?? [])];
    this.paths = w.provinces.map((p) => pathOf(p.polygon)); this.walls = (w.barriers ?? []).map(pathOf); this.box = all.map((l) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of l) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; });
    const isR = new Set(w.rivers.flatMap((p) => p.map((v) => v.join()))), put = <T>(m: Map<number, T[]>, s: Seg, v: T) => { const k = Math.floor(s.a[0] / 600) * 1000 + Math.floor(s.a[1] / 600), l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
    for (const s of segs) { if (s.q < 0) { put(this.coast, s, s); continue; } if (s.p >= np && s.q >= np) continue; if (isR.has(s.a.join()) && isR.has(s.b.join())) continue; put(this.lines, s, [s, s.p >= np || s.q >= np || w.stateOf[s.p] !== w.stateOf[s.q]]); }
    for (let i = 0; i < W * H / 9000; i++) this.waves.push([r() * W, r() * H, 8 + r() * 14]);
    // 陸地底色：縮小後放大，讓地形自然過渡
    const k = 1 / 22, sm = this.sm; sm.width = Math.ceil(W * k); sm.height = Math.ceil(H * k); const q = sm.getContext('2d')!; q.scale(k, k);
    const biome = (x: number, y: number) => { const v = y / H, u = x / W; let c = mix([134, 154, 88], [190, 172, 104], Math.max(0, (v - .5) * 1.9)); c = mix(c, [206, 212, 204], Math.max(0, (.36 - v) * 2.7)); c = mix(c, [172, 130, 88], Math.max(0, (.34 - u) * 1.9)); return w.tint ? mix(c, w.tint.slice(0, 3), w.tint[3]) : c; };
    const tt = { plain: [0, 0, 0, 0], forest: [66, 98, 58, .5], hill: [150, 128, 82, .45], mountain: [128, 118, 106, .6] };
    // 貧瘠平原偏乾黃，肥沃平原偏翠綠
    const ground = (p: World['provinces'][0]) => { const t = tt[p.terrain], c = mix(biome(...p.anchor), t.slice(0, 3), t[3]); return css(p.terrain !== 'plain' ? c : p.gold === 1 ? mix(c, [186, 160, 112], .5) : p.gold > 2 ? mix(c, [116, 158, 74], .38) : c); };
    q.fillStyle = css(biome(W / 2, H / 2)); q.fillRect(0, 0, W, H); w.provinces.forEach((p, i) => { q.fillStyle = q.strokeStyle = ground(p); q.lineWidth = 50; q.fill(this.paths[i]); q.stroke(this.paths[i]); }); w.provinces.forEach((p, i) => { q.fillStyle = ground(p); q.fill(this.paths[i]); });
    for (const b of this.walls) { q.fillStyle = q.strokeStyle = '#6a6058'; q.lineWidth = 26; q.fill(b); q.stroke(b); }
    const n = this.noise; n.width = n.height = 256; const ng = n.getContext('2d')!, id = ng.createImageData(256, 256); for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 20; } ng.putImageData(id, 0, 0);
    for (let i = 0; i < W * H / 1500; i++) this.specks.push([r() * W, r() * H, r() < .5 ? 1 : 0, 10 + r() * 34, 4 + r() * 12, r() * 3]);
    // 地貌圖案
    const gl = this.glyphs;
    w.provinces.forEach((p, i) => {
      const [x0, y0, x1, y1] = this.box[i], put: [number, number][] = [], dry = p.terrain === 'plain' && p.gold === 1, want = dry ? 4 : { plain: p.gold > 2 ? 9 : 7, forest: 34, hill: 11, mountain: 10 }[p.terrain], gap = { plain: 24, forest: 11, hill: 22, mountain: 24 }[p.terrain], mar = { plain: 9, forest: 8, hill: 14, mountain: 15 }[p.terrain];
      for (let t = 0; t < 300 && put.length < want; t++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0); if (Math.hypot((x - p.anchor[0]) * .9, y - p.anchor[1] - 4) < (p.city ? 42 : 31) || put.some((o) => Math.hypot(o[0] - x, o[1] - y) < gap) || !inside(p.polygon, x, y) || p.polygon.some((o) => Math.hypot(o[0] - x, o[1] - y) < mar)) continue; put.push([x, y]); }
      const north = p.anchor[1] / H < .3, south = p.anchor[1] / H > .7;
      for (const [x, y] of put) { const z = .8 + r() * .5, e = r(); gl.push({ x, y, small: p.terrain === 'plain' || p.terrain === 'forest', f: (g) => p.terrain === 'mountain' ? mountain(g, x, y + 8, 15 * z, north) : p.terrain === 'hill' ? hill(g, x, y, 12 * z) : p.terrain === 'forest' ? tree(g, x, y, 7.5 * z, north, south, e) : dry ? (e < .7 ? shrub(g, x, y, 6 * z) : tree(g, x, y, 4.5, north, true, e)) : e < (p.gold > 2 ? .7 : .5) ? field(g, x, y, 9 * z, e) : e < (p.gold > 2 ? .88 : .68) ? hut(g, x, y) : tree(g, x, y, 5.5, north, south, e) }); }
    });
    // 屏障山脈：密集的高山，越界一點以連成山脊
    (w.barriers ?? []).forEach((b, i) => { const [x0, y0, x1, y1] = this.box[np + i], put: number[][] = []; for (let t = 0; t < 400 && put.length < 15; t++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0) + 8; if (!inside(b, x, y - 8) || put.some((o) => Math.hypot(o[0] - x, (o[1] - y) * 1.5) < 23)) continue; put.push([x, y]); const z = 21 + r() * 13; gl.push({ x, y: y + 6, f: (g) => mountain(g, x, y + 8, z, true) }); } });
    gl.sort((a, b) => a.y - b.y);
  }
  /** 畫出指定範圍（地圖座標），回傳畫布 */
  paint(scale: number, X = 0, Y = 0, WW = this.w.width, HH = this.w.height) {
    const w = this.w, W = w.width, H = w.height, cv = document.createElement('canvas'); cv.width = Math.round(WW * scale); cv.height = Math.round(HH * scale); const g = cv.getContext('2d')!; g.scale(cv.width / WW, cv.height / HH); g.translate(-X, -Y); g.lineJoin = g.lineCap = 'round';
    const on = (x: number, y: number, m: number) => x > X - m && x < X + WW + m && y > Y - m && y < Y + HH + m, near = <T>(m: Map<number, T[]>) => { const o: T[] = []; for (const [k, l] of m) { const x = Math.floor(k / 1000) * 600, y = (k % 1000) * 600; if (x < X + WW + 130 && x + 600 > X - 130 && y < Y + HH + 130 && y + 600 > Y - 130) for (const v of l) o.push(v); } return o; };
    const land = new Path2D(), coast = new Path2D(); [...this.paths, ...this.walls].forEach((p, i) => { const b = this.box[i]; if (b[0] < X + WW + 20 && b[2] > X - 20 && b[1] < Y + HH + 20 && b[3] > Y - 20) land.addPath(p); }); for (const s of near(this.coast)) { coast.moveTo(...s.a); coast.lineTo(...s.b); }
    const sea = g.createRadialGradient(W * .5, H * .48, 100, W * .5, H * .5, W * .62); sea.addColorStop(0, '#3c7f84'); sea.addColorStop(.6, '#2a636b'); sea.addColorStop(1, '#16404a'); g.fillStyle = sea; g.fillRect(X, Y, WW, HH);
    // 海浪刻線
    g.strokeStyle = 'rgba(205,232,224,.13)'; g.lineWidth = 1.6; for (const [x, y, l] of this.waves) if (on(x, y, 50)) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 6, x + l, y); g.quadraticCurveTo(x + l * 1.5, y - 6, x + l * 2, y); g.stroke(); }
    for (const [lw, a] of [[92, .07], [66, .09], [42, .12], [22, .2]]) { g.strokeStyle = `rgba(150,214,200,${a})`; g.lineWidth = lw; g.stroke(coast); }
    g.save(); g.translate(5, 9); g.fillStyle = 'rgba(8,24,30,.45)'; g.fill(land); g.restore();
    g.strokeStyle = '#e7dcae'; g.lineWidth = 9; g.stroke(coast);
    g.save(); g.clip(land); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(this.sm, 0, 0, this.sm.width * 22, this.sm.height * 22);
    // 紙張顆粒與筆觸
    g.fillStyle = g.createPattern(this.noise, 'repeat')!; g.fillRect(X, Y, WW, HH); if (scale > .6) for (const [x, y, c, a, b, t] of this.specks) if (on(x, y, 45)) { g.fillStyle = c ? 'rgba(255,248,214,.07)' : 'rgba(48,40,20,.06)'; g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); }
    // 河流
    const riv = (c: string, a: number, b: number) => { for (const pts of w.rivers) for (let i = 1; i < pts.length; i++) { if (!on(pts[i][0], pts[i][1], 60)) continue; const t = i / pts.length; g.strokeStyle = c; g.lineWidth = a + (b - a) * t; g.beginPath(); g.moveTo(...pts[i - 1]); g.lineTo(...pts[i]); g.stroke(); } };
    riv('#2f5f63', 5, 13); riv('#62a6a6', 2.5, 9); g.restore();
    // 領地界、行省界
    const pb = new Path2D(), sb = new Path2D(); for (const [s, big] of near(this.lines)) { const t = big ? sb : pb; t.moveTo(...s.a); t.lineTo(...s.b); }
    g.strokeStyle = 'rgba(50,38,22,.42)'; g.lineWidth = 1.5; g.stroke(pb); g.strokeStyle = 'rgba(244,232,196,.35)'; g.lineWidth = 6; g.stroke(sb); g.strokeStyle = 'rgba(50,34,20,.8)'; g.lineWidth = 2.8; g.stroke(sb);
    g.strokeStyle = '#473a26'; g.lineWidth = 2.4; g.stroke(coast);
    // 海峽航線
    const boats: Glyph[] = []; w.provinces.forEach((a, i) => { for (const q of w.strait[i]) if (i < q) { const b = w.provinces[q]; g.save(); g.setLineDash([13, 11]); g.lineCap = 'butt'; const x = (a.anchor[0] + b.anchor[0]) / 2, y = (a.anchor[1] + b.anchor[1]) / 2; for (const [c, l] of [['rgba(8,34,42,.75)', 7], ['#f2e6bd', 3.5]] as [string, number][]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(...a.anchor); g.lineTo(...b.anchor); g.stroke(); } g.restore(); boats.push({ x, y, f: (c) => boat(c, x, y) }); } });
    // 縮圖上看不清的小圖案只畫一部分，加快開圖
    const skip = scale < .6; let n = 0; for (const v of this.glyphs) if (on(v.x, v.y, 60) && !(skip && v.small && n++ % 2)) v.f(g); for (const v of boats) if (on(v.x, v.y, 60)) v.f(g);
    w.provinces.forEach((p) => p.city && on(p.anchor[0], p.anchor[1], 70) && city(g, p.anchor[0] - 21, p.anchor[1] - 6, p.city === 'capital' ? 1.5 : 1));
    compass(g, W - 150, H - 150);
    const vg = g.createRadialGradient(W / 2, H / 2, H * .5, W / 2, H / 2, W * .66); vg.addColorStop(0, 'rgba(10,20,24,0)'); vg.addColorStop(1, 'rgba(6,18,22,.5)'); g.fillStyle = vg; g.fillRect(X, Y, WW, HH);
    for (const [x0, y0, x1, y1] of [[0, 0, 170, 0], [W, 0, W - 170, 0], [0, 0, 0, 150], [0, H, 0, H - 150]]) { const e = g.createLinearGradient(x0, y0, x1, y1); e.addColorStop(0, '#113740'); e.addColorStop(.1, '#113740'); e.addColorStop(1, 'rgba(17,55,64,0)'); g.fillStyle = e; g.fillRect(X, Y, WW, HH); }
    return cv;
  }
}
const poly = (g: C, f: string, ...p: number[]) => { g.fillStyle = f; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); };
function mountain(g: C, x: number, y: number, s: number, snow: boolean) { g.fillStyle = 'rgba(40,30,20,.25)'; g.beginPath(); g.ellipse(x + 4, y, s * 1.1, s * .25, 0, 0, 7); g.fill(); poly(g, '#b3a488', x - s, y, x - s * .35, y - s * .9, x, y - s * 1.6, x + s * .1, y - s * .7, x - s * .1, y); poly(g, '#6d6253', x, y - s * 1.6, x + s * .5, y - s * .75, x + s, y, x - s * .1, y, x + s * .1, y - s * .7); if (snow || s > 16) { poly(g, '#f3f0e6', x, y - s * 1.6, x - s * .36, y - s * .92, x - s * .14, y - s * 1.02, x + s * .06, y - s * .85); poly(g, '#c9cfd0', x, y - s * 1.6, x + s * .33, y - s * 1.02, x + s * .06, y - s * .85); } g.strokeStyle = 'rgba(48,38,26,.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - s, y); g.lineTo(x - s * .35, y - s * .9); g.lineTo(x, y - s * 1.6); g.lineTo(x + s * .5, y - s * .75); g.lineTo(x + s, y); g.stroke(); }
function hill(g: C, x: number, y: number, s: number) { g.fillStyle = '#a8935c'; g.beginPath(); g.ellipse(x, y, s, s * .75, 0, Math.PI, 0); g.fill(); g.fillStyle = 'rgba(70,54,28,.35)'; g.beginPath(); g.moveTo(x + s, y); g.quadraticCurveTo(x + s * .8, y - s * .8, x, y - s * .75); g.quadraticCurveTo(x + s * .4, y - s * .3, x + s * .3, y); g.fill(); g.strokeStyle = 'rgba(66,50,28,.75)'; g.lineWidth = 1.3; g.beginPath(); g.ellipse(x, y, s, s * .75, 0, Math.PI, 0); g.stroke(); }
function tree(g: C, x: number, y: number, s: number, n: boolean, so: boolean, e: number) { g.fillStyle = 'rgba(28,32,16,.28)'; g.beginPath(); g.ellipse(x + 2, y + 1, s * .8, s * .3, 0, 0, 7); g.fill(); if (n) { poly(g, '#3f6152', x, y - s * 2.1, x - s * .75, y, x + s * .75, y); poly(g, '#2b4740', x, y - s * 2.1, x + s * .1, y, x + s * .75, y); poly(g, 'rgba(238,242,236,.85)', x, y - s * 2.1, x - s * .3, y - s * 1.25, x + s * .12, y - s * 1.35); return; } const a = so ? ['#7e8a3d', '#5b672e'] : e < .5 ? ['#587a3f', '#3d5a30'] : ['#6a8a45', '#486538']; g.fillStyle = '#4c3721'; g.fillRect(x - 1, y - s * .6, 2, s * .6); g.fillStyle = a[1]; g.beginPath(); g.arc(x, y - s * 1.05, s * .8, 0, 7); g.fill(); g.fillStyle = a[0]; g.beginPath(); g.arc(x - s * .18, y - s * 1.2, s * .58, 0, 7); g.fill(); }
function shrub(g: C, x: number, y: number, s: number) { g.strokeStyle = 'rgba(112,88,48,.75)'; g.lineWidth = 1.3; g.beginPath(); for (const d of [-.9, -.35, .3, .85]) { g.moveTo(x, y); g.lineTo(x + d * s, y - s * (1.1 - Math.abs(d) * .4)); } g.stroke(); }
function field(g: C, x: number, y: number, s: number, e: number) { g.save(); g.translate(x, y); g.rotate(e * 2 - .5); g.fillStyle = e < .25 ? 'rgba(206,178,88,.6)' : 'rgba(112,134,62,.5)'; g.fillRect(-s, -s * .55, s * 2, s * 1.1); g.strokeStyle = 'rgba(70,56,24,.4)'; g.lineWidth = .9; for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(-s, i * s * .22); g.lineTo(s, i * s * .22); g.stroke(); } g.restore(); }
function boat(g: C, x: number, y: number) { g.fillStyle = 'rgba(6,26,34,.45)'; g.beginPath(); g.ellipse(x, y + 9, 24, 5, 0, 0, 7); g.fill(); poly(g, '#6b4326', x - 22, y + 1, x + 22, y + 1, x + 14, y + 11, x - 14, y + 11); poly(g, '#f3e9cf', x - 1, y - 27, x - 1, y - 2, x - 18, y - 2); poly(g, '#d5c59b', x + 2, y - 24, x + 2, y - 2, x + 16, y - 2); g.strokeStyle = '#3a2616'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - 30); g.lineTo(x, y + 1); g.stroke(); }
function hut(g: C, x: number, y: number) { g.fillStyle = '#e4d6b2'; g.fillRect(x - 4, y - 5, 9, 6); poly(g, '#8a4630', x - 6, y - 5, x, y - 11, x + 7, y - 5); g.fillStyle = '#4b3422'; g.fillRect(x - 1, y - 3, 2.5, 4); }
function city(g: C, x: number, y: number, z: number) { g.save(); g.translate(x, y); g.scale(z, z); g.fillStyle = 'rgba(30,22,12,.35)'; g.beginPath(); g.ellipse(2, 12, 23, 6, 0, 0, 7); g.fill(); const tw = (a: number, b: number, ww: number, h: number, roof: string) => { g.fillStyle = '#e6dcc2'; g.fillRect(a - ww / 2, b - h, ww / 2, h); g.fillStyle = '#b6a88a'; g.fillRect(a, b - h, ww / 2, h); poly(g, roof, a - ww / 2 - 2, b - h, a, b - h - ww * 1.05, a + ww / 2 + 2, b - h); g.strokeStyle = '#40311f'; g.lineWidth = 1; g.strokeRect(a - ww / 2, b - h, ww, h); g.fillStyle = '#40311f'; g.fillRect(a - 1, b - h * .7, 2, 3.5); }; tw(0, 4, 11, 19, '#8d3a2c'); tw(-8, 7, 8, 12, '#a24834'); tw(9, 7, 8, 13, '#a24834'); g.fillStyle = '#d8ccb0'; g.fillRect(-16, 3, 32, 9); for (let i = 0; i < 6; i++) g.fillRect(-16 + i * 5.7, 0, 3.4, 4); g.strokeStyle = '#40311f'; g.strokeRect(-16, 3, 32, 9); tw(-16, 12, 7, 12, '#8d3a2c'); tw(16, 12, 7, 12, '#8d3a2c'); g.fillStyle = '#3b2a1a'; g.beginPath(); g.arc(0, 9, 3, Math.PI, 0); g.fillRect(-3, 9, 6, 3); g.fill(); g.restore(); }
function compass(g: C, x: number, y: number) { g.save(); g.translate(x, y); g.strokeStyle = 'rgba(232,222,184,.5)'; g.lineWidth = 2; for (const s of [70, 62]) { g.beginPath(); g.arc(0, 0, s, 0, 7); g.stroke(); } for (let i = 0; i < 8; i++) { const l = i % 2 ? 46 : 84; poly(g, 'rgba(238,228,194,.78)', 0, 0, -9, -13, 0, -l); poly(g, 'rgba(24,56,62,.85)', 0, 0, 9, -13, 0, -l); g.rotate(Math.PI / 4); } g.restore(); }
