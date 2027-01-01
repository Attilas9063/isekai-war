import 'pixi.js/unsafe-eval';
import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import NATIONS from '../data/nations.json';
import { HERO_IDS, stats, UNIT_TYPES, type HeroId, type State } from '../core/game';
import type { World } from '../core/world';
import { heroImg, loadImage, rasterize, sealSvg, unitSvg } from './art';
import { inside, paintMap, segments, type Seg } from './paint-map';
export const SERIF = '"IW Serif","Noto Serif TC","Noto Serif CJK TC","Songti TC",serif';
/** 英雄所屬國家，沒有圖片時用該國國徽 */
const HOME = Object.fromEntries(NATIONS.map((n, i) => [n.hero, i])) as Record<HeroId, number>;
const hex = (n: number) => parseInt(NATIONS[n].color.slice(1), 16);
export class View {
  app = new Application(); root = new Container(); speed = 1; /** 右側面板占用寬度 */ inset = 60; onClick: (p: number) => void = () => { }; onHover: (p: number, x: number, y: number) => void = () => { }; onMove: () => void = () => { };
  private tex: Texture[][] = []; private htex: Record<HeroId, Texture>[] = []; private w!: World; private segs: Seg[] = []; private base?: Sprite; private pol = new Graphics(); private hi = new Graphics(); private fl = new Graphics(); private toks = new Container(); private labs = new Container(); private sts = new Container(); private fx = new Container(); private tk = new Map<number, { c: Container; key: string }>(); private ok = '';
  async init(host: HTMLElement) {
    await this.app.init({ resizeTo: host, background: '#113740', antialias: true, preference: 'webgl', resolution: Math.min(2, devicePixelRatio || 1), autoDensity: true }); host.append(this.app.canvas);
    this.root.addChild(this.pol, this.fl, this.hi, this.sts, this.labs, this.toks, this.fx); this.toks.sortableChildren = true; this.app.stage.addChild(this.root);
    const bust = {} as Record<HeroId, HTMLImageElement | null>; for (const h of HERO_IDS) { const u = heroImg(h, 'bust'); bust[h] = u ? await loadImage(u) : null; }
    const mark = await Promise.all(NATIONS.map((_, n) => rasterize(sealSvg(n, 256), 256, 256)));
    for (let n = 0; n < NATIONS.length; n++) { this.tex[n] = []; for (const t of UNIT_TYPES) this.tex[n].push(Texture.from(await this.disc(n, unitSvg(t, n, 256)))); this.htex[n] = {} as Record<HeroId, Texture>; for (const h of HERO_IDS) this.htex[n][h] = Texture.from(this.medal(n, bust[h], mark[HOME[h]])); }
    const el = this.app.canvas; let d: { x: number; y: number; rx: number; ry: number; go: boolean } | null = null;
    el.addEventListener('pointerdown', (e) => { if (e.button !== 2) { d = { x: e.clientX, y: e.clientY, rx: this.root.x, ry: this.root.y, go: false }; el.setPointerCapture(e.pointerId); } });
    el.addEventListener('pointermove', (e) => { if (d) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) d.go = true; if (d.go) { this.root.position.set(d.rx + e.clientX - d.x, d.ry + e.clientY - d.y); this.clamp(); this.onHover(-1, 0, 0); return; } } this.onHover(this.pick(e), e.clientX, e.clientY); });
    el.addEventListener('pointerup', (e) => { const c = d && !d.go; d = null; if (c) this.onClick(this.pick(e)); }); el.addEventListener('pointercancel', () => d = null); el.addEventListener('pointerleave', () => this.onHover(-1, 0, 0));
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (e.deltaMode ? .04 : .0013)), e.offsetX, e.offsetY); }, { passive: false });
    this.app.renderer.on('resize', () => this.w && this.clamp());
  }
  private async disc(n: number, svg: string) { const s = 160, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d')!, col = NATIONS[n].color; const m = g.createLinearGradient(0, 0, s, s); m.addColorStop(0, '#f4e7bf'); m.addColorStop(.45, '#a88a4f'); m.addColorStop(1, '#54401f'); g.fillStyle = '#1b1712'; g.beginPath(); g.arc(80, 80, 79, 0, 7); g.fill(); g.fillStyle = m; g.beginPath(); g.arc(80, 80, 76, 0, 7); g.fill(); g.fillStyle = '#1b1712'; g.beginPath(); g.arc(80, 80, 66, 0, 7); g.fill(); g.fillStyle = col; g.beginPath(); g.arc(80, 80, 63, 0, 7); g.fill(); const h = g.createRadialGradient(58, 48, 6, 80, 80, 66); h.addColorStop(0, 'rgba(255,255,255,.34)'); h.addColorStop(.6, 'rgba(255,255,255,0)'); h.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = h; g.fill(); const i = await rasterize(svg, 184, 184); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 5; g.shadowOffsetY = 3; g.drawImage(i, 34, 34, 92, 92); return c; }
  /** 英雄旗牌：金框半身像，頭部突破上緣。220×300。 */
  private medal(n: number, bust: HTMLImageElement | null, mark: HTMLCanvasElement) {
    const c = document.createElement('canvas'); c.width = 220; c.height = 300; const g = c.getContext('2d')!, col = NATIONS[n].color;
    const shape = (m: number, top = 66) => { const p = new Path2D(); p.moveTo(12 + m, top + m); p.lineTo(208 - m, top + m); p.lineTo(208 - m, 268 - m * .6); p.lineTo(110, 297 - m * 1.1); p.lineTo(12 + m, 268 - m * .6); p.closePath(); return p; };
    const gold = g.createLinearGradient(0, 60, 220, 300); gold.addColorStop(0, '#fff1bd'); gold.addColorStop(.45, '#dca93f'); gold.addColorStop(1, '#7a5418');
    g.fillStyle = '#17120c'; g.fill(shape(-4)); g.fillStyle = gold; g.fill(shape(0)); g.fillStyle = '#17120c'; g.fill(shape(9)); g.fillStyle = col; g.fill(shape(12));
    const lit = g.createRadialGradient(110, 120, 10, 110, 150, 150); lit.addColorStop(0, 'rgba(255,246,214,.55)'); lit.addColorStop(.5, 'rgba(255,246,214,0)'); lit.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = lit; g.fill(shape(12));
    g.save(); const clip = new Path2D(); clip.addPath(shape(12)); clip.rect(24, 0, 172, 90); g.clip(clip); g.imageSmoothingQuality = 'high'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 8; if (bust) g.drawImage(bust, -4, 6, 228, 285); else g.drawImage(mark, 38, 92, 144, 144); g.restore();
    return c;
  }
  load(w: World) {
    this.w = w; this.segs = segments(w); this.base?.destroy({ texture: true, textureSource: true }); const gl = (this.app.renderer as unknown as { gl?: WebGL2RenderingContext }).gl, lim = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) as number : 4096;
    const t = Texture.from(paintMap(w, Math.min(1.6, 5900 / w.width, lim / w.width), this.segs)); t.source.autoGenerateMipmaps = true; t.source.scaleMode = 'linear'; this.base = new Sprite(t); this.base.setSize(w.width, w.height); this.root.addChildAt(this.base, 0);
    for (const c of [this.toks, this.labs, this.sts, this.fx]) c.removeChildren().forEach((x) => x.destroy({ children: true })); this.tk.clear(); this.ok = ''; this.hi.clear();
    for (const p of w.provinces) { const l = new Text({ text: p.name, style: { fontFamily: SERIF, fontWeight: '700', fontSize: p.city === 'capital' ? 21 : p.city ? 17 : 14, fill: '#fbf3dc', stroke: { color: '#2a2017', width: 4, join: 'round' } }, resolution: 2 }); l.anchor.set(.5, 0); l.position.set(p.anchor[0], p.anchor[1] + 21); this.labs.addChild(l); }
    w.states.forEach((s, i) => { const m = w.members[i], x = m.reduce((a, q) => a + w.provinces[q].anchor[0], 0) / m.length, y = m.reduce((a, q) => a + w.provinces[q].anchor[1], 0) / m.length, l = new Text({ text: s.name, style: { fontFamily: SERIF, fontWeight: '700', fontSize: 38, letterSpacing: 10, fill: '#fff6dd', stroke: { color: '#2a2017', width: 6, join: 'round' } }, resolution: 1 }); l.anchor.set(.5); l.position.set(x, y + 44); l.alpha = .85; this.sts.addChild(l); });
    this.fit();
  }
  get z() { return this.root.scale.x; }
  private minZ() { const s = this.app.screen; return Math.max(.2, Math.min(s.width / this.w.width, (s.height - 60) / this.w.height)); }
  fit() { this.root.scale.set(this.minZ()); this.focusXY(this.w.width / 2, this.w.height / 2); }
  zoom(f: number, x = this.app.screen.width / 2, y = this.app.screen.height / 2) { const z = Math.min(2.2, Math.max(this.minZ(), this.z * f)), k = z / this.z; this.root.position.set(x - (x - this.root.x) * k, y - (y - this.root.y) * k); this.root.scale.set(z); this.clamp(); }
  pan(x: number, y: number) { this.root.x += x; this.root.y += y; this.clamp(); }
  focusXY(x: number, y: number) { const s = this.app.screen; this.root.position.set(s.width / 2 - x * this.z, s.height / 2 - y * this.z); this.clamp(); }
  focus(p: number, z?: number) { if (z) this.root.scale.set(Math.max(this.z, z)); this.focusXY(...this.w.provinces[p].anchor); }
  visible(p: number) { const a = this.w.provinces[p].anchor, x = a[0] * this.z + this.root.x, y = a[1] * this.z + this.root.y, s = this.app.screen; return x > 60 && y > 80 && x < s.width - this.inset && y < s.height - 90; }
  rect() { const s = this.app.screen; return [-this.root.x / this.z, -this.root.y / this.z, s.width / this.z, s.height / this.z]; }
  private clamp() { const s = this.app.screen, W = this.w.width * this.z, H = this.w.height * this.z, m = 260, c = (v: number, a: number, b: number) => W < 0 ? v : Math.min(Math.max(v, Math.min(a, b)), Math.max(a, b)); this.root.x = W + m < s.width ? (s.width - W) / 2 : c(this.root.x, s.width - W - m, m / 3); this.root.y = H + 120 < s.height ? (s.height - H) / 2 : c(this.root.y, s.height - H - 90, 80); this.labs.visible = this.z > .72; this.sts.visible = !this.labs.visible; const k = Math.min(1.45, Math.max(1, .78 / this.z)); for (const v of this.tk.values()) v.c.scale.set(k); this.onMove(); }
  private pick(e: PointerEvent) { const r = this.app.canvas.getBoundingClientRect(), x = (e.clientX - r.left - this.root.x) / this.z, y = (e.clientY - r.top - this.root.y) / this.z; return this.w ? this.w.provinces.findIndex((p) => inside(p.polygon, x, y)) : -1; }
  sync(s: State) {
    const ok = s.owner.join(''); if (ok !== this.ok) { this.ok = ok; this.pol.clear(); this.fl.clear(); this.w.provinces.forEach((p, i) => this.pol.poly(p.polygon.flat()).fill({ color: hex(s.owner[i]), alpha: [.5, .46, .5, .56, .5, .5, .54, .58, .56][s.owner[i]] }));
      const fr = this.segs.filter((g) => g.q >= 0 && g.p < s.owner.length && g.q < s.owner.length && s.owner[g.p] !== s.owner[g.q]);
      for (let n = 0; n < s.nations.length; n++) { let any = false; for (const g of fr) for (const [o, d] of [[g.p, 1], [g.q, -1]]) if (s.owner[o] === n) { const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], l = Math.hypot(dx, dy) || 1, sgn = this.inw(g) * d, ox = -dy / l * 4.5 * sgn, oy = dx / l * 4.5 * sgn; this.fl.moveTo(g.a[0] + ox, g.a[1] + oy).lineTo(g.b[0] + ox, g.b[1] + oy); any = true; } if (any) this.fl.stroke({ color: hex(n), width: 8, alpha: .9, cap: 'round' }); }
      for (const g of fr) this.fl.moveTo(...g.a).lineTo(...g.b); if (fr.length) this.fl.stroke({ color: 0x1d1712, width: 2.6, cap: 'round' }); }
    const at = new Map<number, State['units']>(); for (const u of s.units) at.set(u.at, [...(at.get(u.at) ?? []), u]);
    for (const [p, t] of this.tk) if (!at.has(p)) { t.c.destroy({ children: true }); this.tk.delete(p); }
    for (const [p, l] of at) {
      const rank = (u: State['units'][0]) => UNIT_TYPES.indexOf(u.type) + (u.hero ? 9 : 0), top = [...l].sort((a, b) => rank(b) - rank(a))[0]; let hp = 0, mx = 0; for (const u of l) { const t = stats(s, u); hp += t.hp; mx += t.max; }
      const mine = l[0].n === s.player && s.current === s.player, ready = mine && l.some((u) => !u.moved && !u.attacked), half = mine && !ready && l.some((u) => !u.attacked), hero = l.filter((u) => u.hero).length, key = [l[0].n, top.type, l.length, Math.round(hp / mx * 30), ready, half, hero, top.hero].join(), old = this.tk.get(p); if (old?.key === key) continue; old?.c.destroy({ children: true });
      const c = new Container(), g = new Graphics(), a = this.w.provinces[p]; c.position.set(a.anchor[0] + (a.city ? 19 : 0), a.anchor[1] - 2);
      g.ellipse(2, 20, top.hero ? 27 : 21, 7).fill({ color: 0, alpha: .35 }); const glow = ready ? { color: 0xfff1b8, alpha: .9 } : half ? { color: 0xd9744c, alpha: .8 } : null; if (glow) { if (top.hero) g.poly([-31, -48, 31, -48, 31, 13, 0, 24, -31, 13]).fill(glow); else g.circle(0, 0, 25).fill(glow); } c.addChild(g);
      const im = (x: number, y: number) => { const q = new Sprite(top.hero ? this.htex[l[0].n][top.hero] : this.tex[l[0].n][UNIT_TYPES.indexOf(top.type)]); if (top.hero) { q.anchor.set(.5, 1); q.setSize(60, 82); y += 21; } else { q.anchor.set(.5); q.setSize(42); } q.position.set(x, y); if (mine && !ready && !half) q.tint = 0xa8a8a8; c.addChild(q); }; if (!top.hero) { if (l.length > 2) im(5, -5); if (l.length > 1) im(2.5, -2.5); } im(0, 0);
      const o = new Graphics(), bw = top.hero ? 50 : 36, bx = top.hero ? 26 : 16, by = top.hero ? -41 : -14; o.roundRect(-bw / 2 - 1, 17, bw + 2, 6, 2).fill(0x17130e).rect(-bw / 2, 18, bw * hp / mx, 4).fill(hp / mx > .6 ? 0x8fbf5a : hp / mx > .3 ? 0xe0ab3d : 0xd24a35); o.circle(bx, by, 8).fill(0x17130e).circle(bx, by, 7).fill(0xf3ead6);
      c.addChild(o); const n = new Text({ text: String(l.length), style: { fontFamily: SERIF, fontWeight: '700', fontSize: 12, fill: '#1d1712' }, resolution: 3 }); n.anchor.set(.5); n.position.set(bx, by - .5); c.zIndex = a.anchor[1]; c.addChild(n); c.scale.set(Math.min(1.45, Math.max(1, .78 / this.z))); this.toks.addChild(c); this.tk.set(p, { c, key });
    }
  }
  private ic = new WeakMap<Seg, number>();
  private inw(g: Seg) { let v = this.ic.get(g); if (v === undefined) { const mx = (g.a[0] + g.b[0]) / 2, my = (g.a[1] + g.b[1]) / 2, dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], l = Math.hypot(dx, dy) || 1; v = inside(this.w.provinces[g.p].polygon, mx - dy / l * 1.2, my + dx / l * 1.2) ? 1 : -1; this.ic.set(g, v); } return v; }
  highlight(sel: number, move: Iterable<number>, atk: Iterable<number>, aura: Iterable<number> = []) {
    const P = this.w.provinces, h = this.hi.clear(); for (const p of aura) h.poly(P[p].polygon.flat()).fill({ color: 0xf0c34e, alpha: .16 }); for (const p of move) h.poly(P[p].polygon.flat()).fill({ color: 0xfff6cf, alpha: .25 }).stroke({ color: 0xfffbe6, width: 2.5, alpha: .8 }); for (const p of atk) h.poly(P[p].polygon.flat()).fill({ color: 0xd1261a, alpha: .42 }).stroke({ color: 0xff8a66, width: 4 }); if (sel >= 0) { h.poly(P[sel].polygon.flat()).stroke({ color: 0x1d1712, width: 8, join: 'round' }); h.poly(P[sel].polygon.flat()).stroke({ color: 0xffe08a, width: 4.5, join: 'round' }); }
  }
  private tween(ms: number, f: (t: number) => void) { return new Promise<void>((ok) => { const t0 = performance.now(), d = ms / this.speed; const step = () => { const t = Math.min(1, (performance.now() - t0) / d); f(t); if (t < 1) requestAnimationFrame(step); else ok(); }; step(); }); }
  async march(n: number, type: string, path: number[], hero: HeroId | null = null) { const q = new Sprite(hero ? this.htex[n][hero] : this.tex[n][UNIT_TYPES.indexOf(type as never)]); if (hero) { q.anchor.set(.5, .74); q.setSize(60, 82); } else { q.anchor.set(.5); q.setSize(42); } this.fx.addChild(q); for (let i = 1; i < path.length; i++) { const a = this.w.provinces[path[i - 1]].anchor, b = this.w.provinces[path[i]].anchor; await this.tween(210, (t) => { const e = t * t * (3 - 2 * t); q.position.set(a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e - Math.sin(t * Math.PI) * 9); }); } q.destroy(); }
  pop(p: number, text: string, color: string, dx = 0) { const a = this.w.provinces[p].anchor, l = new Text({ text, style: { fontFamily: SERIF, fontWeight: '700', fontSize: 27, fill: color, stroke: { color: '#1d1210', width: 5, join: 'round' } }, resolution: 2 }); l.anchor.set(.5); this.fx.addChild(l); void this.tween(950, (t) => { l.position.set(a[0] + dx, a[1] - 22 - 34 * Math.sqrt(t)); l.alpha = t < .6 ? 1 : (1 - t) / .4; }).then(() => l.destroy()); }
  async strike(from: number, to: number, dmg: number, counter: number, killed: boolean, far: boolean) {
    const a = this.w.provinces[from].anchor, b = this.w.provinces[to].anchor, g = new Graphics(), an = Math.atan2(b[1] - a[1], b[0] - a[0]); this.fx.addChild(g);
    if (far) await this.tween(300, (t) => { g.clear(); for (let i = -1; i < 2; i++) { const u = Math.max(0, t - Math.abs(i) * .08), x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u - Math.sin(u * Math.PI) * 55 + i * 9; g.moveTo(x - 9 * Math.cos(an), y - 9 * Math.sin(an)).lineTo(x + 9 * Math.cos(an), y + 9 * Math.sin(an)); } g.stroke({ color: 0xfff4d0, width: 3.5 }); });
    else await this.tween(170, (t) => { g.clear().moveTo(a[0], a[1]).lineTo(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t).stroke({ color: 0xffe2a0, width: 7 * (1 - t) + 2, alpha: .85 }); });
    this.pop(to, killed ? `−${dmg} 擊破` : `−${dmg}`, '#ffd9a0'); if (counter) this.pop(from, `−${counter}`, '#ff9a86');
    await this.tween(240, (t) => { g.clear(); for (let i = 0; i < 9; i++) { const q = i * .7 + an, r0 = 8 + 20 * t, r1 = 16 + 34 * t; g.moveTo(b[0] + r0 * Math.cos(q), b[1] + r0 * Math.sin(q)).lineTo(b[0] + r1 * Math.cos(q), b[1] + r1 * Math.sin(q)); } g.stroke({ color: killed ? 0xff6a3c : 0xffe7a8, width: 5 * (1 - t) + .5, alpha: 1 - t * .7 }); }); g.destroy();
  }
}
