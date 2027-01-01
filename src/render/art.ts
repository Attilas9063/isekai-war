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
export const unitSvg = (t: UnitType, size = 64) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${G[t]}</svg>`;
const S: string[] = [ // 東：日出海波；西：斷岩雙峰；南：沙舟棕葉；北：霜星
  `<path d="M12 32a20 20 0 0140 0z" fill="${L}"/><path d="M32 3v7M11 11l5 5M53 11l-5 5M3 28h6M55 28h6" stroke="${L}" stroke-width="3.5"/><path d="M6 40q6.500-6 13 0t13 0 13 0 13 0M10 50q5.500-5 11 0t11 0 11 0 11 0" fill="none" stroke="${L}" stroke-width="4"/>`,
  `<path d="M4 54L22 14l8 15 9-21 21 46z" fill="${L}"/><path d="M22 14l8 15-5 25h-9zM39 8l21 46H42z" fill="${M}"/><path d="M30 29l4 9-3 7 4 9" stroke="${D}" stroke-width="2.500" fill="none"/>`,
  `<path d="M32 60C29 44 30 34 33 25" stroke="${L}" stroke-width="5" fill="none"/><path d="M33 25C25 13 13 13 6 23c10-3 18-2 27 2zM33 25C41 13 53 14 59 25c-10-4-18-3-26 0zM33 25C29 12 20 5 12 7c9 4 15 10 21 18zM33 25C37 12 45 5 53 8c-9 3-14 9-20 17z" fill="${L}"/><path d="M14 60q18-10 38 0z" fill="${M}"/>`,
  `<g stroke="${L}" stroke-width="4" stroke-linecap="round"><path d="M32 4v56M8 18l48 28M56 18L8 46"/><path d="M25 9l7 7 7-7M25 55l7-7 7 7M9 27l9-3-2-9M55 37l-9 3 2 9M55 27l-9-3 2-9M9 37l9 3-2 9" fill="none" stroke-width="3"/></g>`];
export const sealSvg = (n: number, size = 32) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true">${S[n]}</svg>`;

/** 製作者提供的英雄圖，由 tools/make-portraits.py 裁切。換圖時保持檔名即可。 */
const IMG = import.meta.glob<string>('../assets/heroes/*.webp', { eager: true, query: '?url', import: 'default' });
declare const __VERSION__: string;
export const VERSION = typeof __VERSION__ === 'string' ? __VERSION__ : '';
export const heroImg = (h: HeroId, kind: '' | 'face' | 'full' | 'bust' | 'card' | 'defeat' = '') => { const u = IMG[`../assets/heroes/${h}${kind && '-' + kind}.webp`] as string | undefined; return u && !u.startsWith('data:') ? `${u}?v=${VERSION}` : u; };
export const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export function rasterize(svg: string, w: number, h: number): Promise<HTMLCanvasElement> {
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(i, 0, 0, w, h); ok(c); }; i.onerror = no; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
}
