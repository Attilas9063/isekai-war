// 為全部地圖產生西式譯名（原創拼組，同一張地圖不重複）。用法：node tools/rename-places.mjs
// 每國一種語感：帝國日耳曼、教廷拉丁、王國英格蘭、聖域北歐、蠻族斯拉夫、部落凱爾特、城邦義大利、罪域自創的粗礪音。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const S = (t) => t.trim().split(/\s+/);
export const CAPITALS = ['艾倫堡', '聖奧瑞安', '洛恩斯頓', '伊瑟海姆', '拉茲戈羅德', '鄧卡隆', '波托維拉', '德拉莫克'];
// 語幹｜平原｜森林｜丘陵｜山地｜海岸｜省名字尾
export const LANG = [
  ['布蘭 克萊 德雷 艾森 法爾 格倫 哈根 凱瑟 蘭德 默倫 諾伊 奧登 里特 羅森 施瓦 塔倫 烏爾 瓦倫 沃姆 林登 貝倫 齊格 英格 霍恩 魯德 維特', '菲爾德 豪森 多夫 施泰特 勒本', '瓦爾德 霍爾茨 海因', '貝格 比爾 勞', '施泰因 費爾斯 斯皮茨', '哈芬 明德 奧爾 布呂克', '馬克 蘭 高'],
  ['阿奎 貝內 卡西 多米 費利 格拉 朱利 盧西 馬塞 奧古 保利 昆提 羅維 薩維 特倫 維吉 安布 埃米 賽維 弗拉 阿爾巴 瓦雷 圖利 尼科 克雷 莫德', '提亞 尼亞 拉諾 維亞', '西爾瓦 盧科 博斯', '科利 蒙塔 切洛', '蒙特 阿爾佩 羅卡', '波圖 里瓦 馬雷', '利亞 提烏姆 納托'],
  ['阿什 布萊 卡特 達利 埃文 費爾 格蘭 哈特 金斯 蘭利 梅爾 諾斯 奧克 潘利 雷文 斯坦 索恩 韋克 沃爾 威洛 赫里 布里 克羅 惠特 萊德 霍爾', '頓 福德 漢姆 菲爾德 頓利', '伍德 赫斯特 格羅夫', '希爾 唐斯 利', '克拉格 皮克 里奇', '茅斯 波特 貝', '夏爾 蘭 塞克斯'],
  ['阿斯 比約 達格 埃里 弗雷 古德 哈爾 英格 約倫 卡爾 雷夫 奧拉 拉格 西格 托爾 烏爾 維達 索爾 赫爾 希爾 伊瓦 斯諾 斯文 弗洛 阿恩 布倫', '海姆 斯塔德 托夫特 加德', '斯科格 倫德 維德', '霍爾姆 豪格 巴肯', '菲耶爾 滕德 克萊夫', '維克 桑德 尼斯 峽灣', '蘭 馬克 海德'],
  ['博格 切爾 德拉 戈爾 伊茲 卡拉 柯斯 洛維 米爾 奧斯 佩爾 拉多 斯維 塔爾 烏拉 沃洛 雅羅 扎戈 茲維 貝洛 格羅 魯薩 托姆 維爾 布列 多布', '斯克 諾沃 維采 夫卡', '列索 博爾 杜布', '戈爾卡 霍爾姆 赫爾姆', '戈拉 卡緬 維爾赫', '布列格 莫爾 奧斯特羅', '維尼亞 夫諾 斯基亞'],
  ['阿倫 布雷 卡隆 康納 德文 芬恩 格溫 凱爾 羅南 梅芙 奧林 里安 塔拉 莫雷 洛根 艾斯 布里安 凱恩 弗林 希恩 達拉 基蘭 埃文 歐文 菲奧 尼亞', '登 利斯 納格 摩爾', '科伊德 達羅 伍爾', '布萊 德魯姆 諾克', '本恩 克雷格 托爾', '洛赫 因沃 基爾', '納赫 瓦爾 摩恩'],
  ['阿馬 貝利 卡波 多納 埃斯 費拉 加埃 伊莫 拉文 米拉 納瓦 奧維 佩斯 里米 薩沃 托雷 烏迪 維羅 扎諾 帕爾 洛雷 馬里 科爾 布里 曼托 基奧', '內拉 蒂諾 齊亞 維拉', '博斯科 塞爾瓦 皮內', '科萊 波焦 切洛', '蒙特 羅卡 皮佐', '波托 里瓦 利多 馬里納', '尼亞 雷塔 拉諾'],
  ['格里姆 德拉 斯卡 莫爾 克拉 瓦克 祖爾 烏格 內克 拉茲 戈斯 赫克 巴爾 茲拉 沃格 科爾 斯洛 格拉 伊克 摩格 杜爾 納茲 卡茲 西爾 布拉 萊克', '加斯 莫克 拉什 霍德', '索恩 維爾 納克', '布萊特 巴羅 圖恩', '克拉格 法恩 斯派爾', '萊斯 戴克 索爾特', '加爾 霍爾姆 拉斯']
].map((l) => l.map(S));
// 劇情會提到的地名固定
const FIXED = { world_400: { state: { 0: ['科恩菲爾德', '韋斯特蘭', '蘇德蘭', '諾德馬克', '哈根瓦爾德', '施瓦茲馬克', '布萊肯塔爾', '克朗蘭'] } } };
const rng = (a) => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const KEY = { plain: 1, forest: 2, hill: 3, mountain: 4 }, hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261);
export function rename(d) {
  const r = rng(hash(d.id)), used = new Set(CAPITALS), pick = (l) => l[Math.floor(r() * l.length)];
  const make = (n, k) => { for (let t = 0; t < 4000; t++) { const a = pick(LANG[n][0]), b = pick(LANG[n][t > 2500 ? 1 + Math.floor(r() * 5) : k]); if (a.at(-1) === b[0] || a === b) continue; const v = a + b; if (!used.has(v)) { used.add(v); return v; } } throw Error('地名不足'); };
  const own = new Map(); for (const p of d.provinces) if (!own.has(p.stateId)) own.set(p.stateId, p.owner); const fix = FIXED[d.id]?.state ?? {}, at = {};
  for (const l of Object.values(fix)) l.forEach((x) => used.add(x));
  for (const s of d.states) { const n = own.get(s.id), i = at[n] = (at[n] ?? -1) + 1; s.name = fix[n]?.[i] ?? make(n, 6); }
  for (const p of d.provinces) p.name = p.city === 'capital' ? CAPITALS[p.owner] : make(p.owner, p.coastal && r() < .5 ? 5 : KEY[p.terrain]);
  return d;
}
if (process.argv[1]?.endsWith('rename-places.mjs')) { const dir = new URL('../src/data/', import.meta.url); for (const f of readdirSync(dir).filter((x) => x.startsWith('world_'))) { const u = new URL(f, dir), d = rename(JSON.parse(readFileSync(u, 'utf8'))); writeFileSync(u, JSON.stringify(d)); console.log(d.id, d.provinces.slice(0, 6).map((p) => p.name).join(' ')); } }
