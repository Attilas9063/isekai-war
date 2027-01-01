import NATIONS from '../data/nations.json';
import type { HeroId, UnitType } from '../core/game';
/** 全部為本專案原創向量圖。64×64，淺色主體、深色陰影。 */
const L = '#f3ead6', M = '#c9bd9f', D = '#3a3128';
const horse = (arm: boolean) => `<path d="M17 59C15 41 19 27 29 17L30 7l7 8c9 4 15 13 20 22 2 5-2 9-7 8l-9-4c-1 3-3 5-6 6 5 4 7 8 7 12z" fill="${L}"/><path d="M17 59C15 41 19 27 29 17l1-6c-13 6-20 21-20 35 0 5 1 9 2 13z" fill="${M}"/><path d="M14 30l8 3M12 39l8 2M12 48l7 1" stroke="${D}" stroke-width="2"/>${arm ? `<path d="M31 15l7 1c8 5 13 12 17 20l-8 1C41 30 35 24 31 15z" fill="#8f9aa0" stroke="${D}" stroke-width="1.6"/><path d="M33 13C31 5 38 1 45 3c-4 2-4 6-7 12z" fill="#e2b85a"/><path d="M20 58c1-7 8-10 20-9l2 10z" fill="#8f9aa0" stroke="${D}" stroke-width="1.6"/><circle cx="26" cy="54" r="1.6" fill="${D}"/><circle cx="34" cy="53" r="1.6" fill="${D}"/>` : `<path d="M30 33l12 8M43 30l-5 11" stroke="${D}" stroke-width="2"/>`}<circle cx="39" cy="25" r="2.3" fill="${D}"/><circle cx="53" cy="39" r="1.4" fill="${D}"/>`;
const G: Record<UnitType, string> = {
  infantry: `<path d="M49 60V17" stroke="${M}" stroke-width="3.6"/><path d="M49 3l5.5 13-5.5 5-5.5-5z" fill="${L}"/><path d="M49 3l5.5 13-5.5 5z" fill="${M}"/><circle cx="26" cy="36" r="20" fill="${L}"/><path d="M26 16a20 20 0 010 40z" fill="${M}"/><circle cx="26" cy="36" r="15.5" fill="none" stroke="${D}" stroke-width="2"/><path d="M26 21v30M11 36h30" stroke="${D}" stroke-width="2"/><circle cx="26" cy="36" r="5.5" fill="${L}" stroke="${D}" stroke-width="2"/>`,
  cavalry: horse(false),
  archer: `<path d="M20 5c26 7 26 47 0 54" fill="none" stroke="${L}" stroke-width="5.5" stroke-linecap="round"/><path d="M26 10c17 10 17 34 0 44" fill="none" stroke="${M}" stroke-width="2"/><path d="M20 5L13 32l7 27" fill="none" stroke="${L}" stroke-width="1.6"/><path d="M8 32h44" stroke="${L}" stroke-width="3"/><path d="M61 32l-12-6.5 3 6.5-3 6.5z" fill="${L}"/><path d="M5 26l8 6-8 6M11 26l7 6-7 6" fill="none" stroke="${M}" stroke-width="2.4"/>`,
  heavy: `<path d="M14 24C14 11 22 5 32 5s18 6 18 19v22c-4 7-11 11-18 13-7-2-14-6-18-13z" fill="${L}"/><path d="M32 5c10 0 18 6 18 19v22c-4 7-11 11-18 13z" fill="${M}"/><path d="M32 7v50M14 28h36" stroke="#8f8164" stroke-width="5"/><path d="M17 28.500h12M35 28.500h12" stroke="${D}" stroke-width="3.6"/><path d="M21 39v9M26 41v10M38 41v10M43 39v9" stroke="${D}" stroke-width="2"/>`,
  heavycav: horse(true)
};
/** 兵種圖案；n 為國家編號，會把淺色主體染成該國色調 */
export const unitSvg = (t: UnitType, n: number, size = 64) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${G[t].replaceAll(L, NATIONS[n].light).replaceAll(M, NATIONS[n].text)}</svg>`;
const S: string[] = [ // 帝國：羽翼與直劍；教廷：日輪十字；王國：三塔臨水；聖域：光環與八芒星
  `<path d="M28 24C20 12 11 9 3 10c1 6 4 9 8 11-3 0-5 0-7-1 2 6 6 9 11 10-2 1-4 1-6 1 4 6 11 9 19 7zM36 24C44 12 53 9 61 10c-1 6-4 9-8 11 3 0 5 0 7-1-2 6-6 9-11 10 2 1 4 1 6 1-4 6-11 9-19 7z" fill="${M}"/><path d="M32 61l-4-8V21h8v32z" fill="${L}"/><path d="M32 61l4-8V21h-4z" fill="${M}"/><path d="M22 18h20v4H22z" fill="${L}"/><path d="M30 7h4v11h-4z" fill="${L}"/><circle cx="32" cy="6" r="3.500" fill="#b5342f"/>`,
  `<g stroke="${M}" stroke-width="3.500" stroke-linecap="round"><path d="M32 3v6M32 55v6M3 32h6M55 32h6M11.500 11.500l4 4M48.500 48.500l4 4M52.500 11.500l-4 4M15.500 48.500l-4 4"/></g><circle cx="32" cy="32" r="18.500" fill="none" stroke="${L}" stroke-width="3.500"/><path d="M29 18h6v10h10v6H35v12h-6V34H19v-6h10z" fill="${L}"/>`,
  `<path d="M25 13h3v4h3v-4h3v4h3v-4h3v33H25z" fill="${L}"/><path d="M32.500 17H37v-4h3v33h-7.500z" fill="${M}"/><path d="M8 25h3v3h3v-3h3v3h3v-3h3v21H8zM42 25h3v3h3v-3h3v3h3v-3h3v21H42z" fill="${L}"/><path d="M30 46v-8a2.500 2.500 0 015 0v8z" fill="${D}"/><path d="M14 33h3v5h-3zM48 33h3v5h-3z" fill="${D}"/><path d="M6 53q6.500-5 13 0t13 0 13 0 13 0M14 60q6-4 12 0t12 0 12 0" fill="none" stroke="${L}" stroke-width="3.200"/>`,
  `<circle cx="32" cy="32" r="24" fill="none" stroke="${L}" stroke-width="2.800" stroke-dasharray="11 7.850"/><path d="M32 4l5.500 22.500L60 32l-22.500 5.500L32 60l-5.500-22.500L4 32l22.500-5.500z" fill="${L}"/><path d="M32 4l5.500 22.500L60 32H32z" fill="${M}"/><path d="M19 19l10 6-4 4zM45 19l-10 6 4 4zM19 45l10-6-4-4zM45 45l-10-6 4-4z" fill="${L}"/><circle cx="32" cy="32" r="4" fill="#6b4fa0"/>`,
  // 蠻族：戰鎚；部落：三葉枝；城邦：羅盤；罪域：劈開的王冠
  `<path d="M29 30h6v31h-6z" fill="${M}"/><path d="M27 52h10v4H27zM27 44h10v4H27z" fill="${L}"/><path d="M9 8l7-3h32l7 3v8l-3 3 3 3v8l-7 3H16l-7-3v-8l3-3-3-3z" fill="${L}"/><path d="M32 5h16l7 3v8l-3 3 3 3v8l-7 3H32z" fill="${M}"/><path d="M20 9v20M44 9v20M26 14l6 5-6 5M38 14l-6 5 6 5" fill="none" stroke="${D}" stroke-width="2.4"/>`,
  `<path d="M32 61V28" stroke="${M}" stroke-width="4" stroke-linecap="round"/><path d="M32 4c11 9 11 21 0 31C21 25 21 13 32 4z" fill="${L}"/><path d="M29 48C15 50 6 42 5 28c14 0 23 7 24 20zM35 48c14 2 23-6 24-20-14 0-23 7-24 20z" fill="${L}"/><path d="M32 9v24M12 34l17 14M52 34L35 48" stroke="${M}" stroke-width="2.200"/>`,
  `<circle cx="32" cy="35" r="24" fill="none" stroke="${L}" stroke-width="4.500"/><path d="M27 2h10v8H27z" fill="${L}"/><path d="M32 15l6 14 14 6-14 6-6 14-6-14-14-6 14-6z" fill="${L}"/><path d="M32 15l6 14 14 6H32zM32 55l-6-14-14-6h20z" fill="${M}"/><circle cx="32" cy="35" r="3.500" fill="${D}"/>`,
  `<path d="M30 52H9L4 16l12 12L27 8l3 7-4 9 6 9-5 8z" fill="${L}"/><path d="M36 52h19l5-36-12 12L37 8l-3 4 4 12-4 9 5 9z" fill="${M}"/><path d="M8 56h21l-1 5H8zM36 56h20v5H35z" fill="${L}"/><circle cx="5" cy="13" r="3" fill="${L}"/><circle cx="59" cy="13" r="3" fill="${M}"/>`,
  // 王室：未破的王冠
  `<path d="M10 46L5 18l14 11L32 9l13 20 14-11-5 28z" fill="${D}"/><path d="M10 50h44v7H10z" fill="${D}"/><circle cx="5" cy="15" r="3.500" fill="${D}"/><circle cx="59" cy="15" r="3.500" fill="${D}"/><circle cx="32" cy="7" r="4" fill="${D}"/><circle cx="32" cy="38" r="4" fill="#a5322b"/>`];
export const sealSvg = (n: number, size = 32) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${S[n]}</svg>`;

/** 製作者提供的英雄圖，由 tools/make-portraits.py 裁切。換圖時保持檔名即可。 */
const IMG = import.meta.glob<string>('../assets/heroes/*.webp', { eager: true, query: '?url', import: 'default' });
declare const __VERSION__: string;
export const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : '';
export const heroImg = (h: HeroId, kind: '' | 'face' | 'full' | 'bust' | 'card' | 'cover' | 'defeat' | 'victory' = '') => { const u = IMG[`../assets/heroes/${h}${kind && '-' + kind}.webp`] as string | undefined; return u && !u.startsWith('data:') ? `${u}?v=${VERSION}` : u; };
export const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export function rasterize(svg: string, w: number, h: number): Promise<HTMLCanvasElement> {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(i, 0, 0, w, h); ok(c); }; i.onerror = no; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
}
