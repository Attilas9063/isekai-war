"""把英雄原圖裁成各種立繪。用法：python3 tools/make-portraits.py [英雄代號…]（需 Pillow、numpy、scipy）
原圖放在 art-source/heroes/：{代號}.png 立繪、{代號}-victory.png 勝利、{代號}-defeat.png 戰敗，皆為 1024×1024 透明底。
換圖後依新構圖調整 FACE 與下方各方框（x0,y0,x1,y1，原圖座標）。"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
# 名稱: 兩眼中間 x, 眼睛 y, 旗牌取景倍率（高帽要放大範圍）, 背景中心色, 背景邊緣色, 身體中線；各種裁切都由此推算，讓八人眼睛高度一致
FACE = {'duchess': (522, 327, 1, '#7d7582', '#19151c', 520), 'king': (511, 305, 1.04, '#6f95c9', '#172c50', 512), 'pope': (508, 347, 1.2, '#b99a5f', '#3e2d11', 512), 'saint': (529, 345, 1.2, '#b6a0dd', '#3d2f60', 529),
        'khan': (522, 285, 1, '#b4655a', '#33100e', 525), 'captain': (495, 303, 1, '#c98a9c', '#3f1a28', 515), 'warden': (545, 335, 1.04, '#7fa878', '#15290f', 525), 'castellan': (530, 303, 1, '#9aa1a6', '#1f2427', 500)}
# 去背時漏掉的白底：披風破洞、髮絲與光環之間
HOLES = {
    'castellan': [(312, 785, 372, 855), (650, 770, 685, 820), (712, 825, 738, 865)], 'duchess': [(440, 405, 478, 442), (588, 398, 618, 428), (725, 600, 788, 692)], 'pope': [(575, 400, 612, 462), (403, 400, 432, 462)],
    'warden': [(638, 412, 674, 465), (316, 452, 347, 498), (632, 785, 690, 852)], 'king': [(362, 362, 394, 398)], 'khan': [(350, 328, 394, 374), (328, 762, 360, 818), (702, 766, 732, 808)],
    'saint': [(165, 110, 365, 410), (365, 40, 722, 262), (365, 262, 405, 322), (662, 262, 722, 322), (322, 540, 352, 605), (338, 685, 385, 775)],
    'castellan-victory': [(330, 488, 360, 528)], 'duchess-victory': [(565, 285, 598, 338)], 'captain-victory': [(598, 318, 636, 368)], 'warden-victory': [(396, 383, 424, 418), (686, 528, 718, 563)],
    'saint-victory': [(155, 110, 355, 405), (355, 40, 712, 262), (355, 262, 395, 322), (652, 262, 712, 322), (318, 520, 350, 612), (332, 685, 376, 778)],
    'khan-victory': [(443, 298, 480, 348), (698, 343, 738, 432), (303, 702, 333, 748), (733, 760, 764, 802)],
    'castellan-defeat': [(793, 635, 832, 670)], 'duchess-defeat': [(516, 442, 550, 482), (785, 325, 880, 400)], 'captain-defeat': [(412, 305, 447, 385), (402, 432, 437, 498)], 'pope-defeat': [(322, 790, 388, 824)],
    'warden-defeat': [(358, 472, 398, 512), (722, 652, 778, 722)], 'saint-defeat': [(55, 200, 500, 355), (55, 355, 260, 520), (55, 520, 190, 612), (40, 710, 262, 935), (262, 765, 330, 880)], 'khan-defeat': [(220, 482, 252, 522)]}
# 權杖上的寶珠（x, y, 半徑），不可挖空
ORB = {'saint': [(290, 256, 23), (302, 366, 17)], 'saint-victory': [(280, 255, 21), (293, 367, 17)], 'saint-defeat': [(172, 815, 18), (286, 842, 17)]}
# 要清掉輪廓邊小白點的英雄，以及本來就是白色或金屬、不可清的範圍
SPOTS = {'khan': [(430, 240, 610, 380), (540, 120, 900, 400), (600, 350, 770, 530), (130, 440, 330, 530), (320, 370, 420, 470), (380, 780, 680, 1000), (440, 440, 600, 520)], 'khan-victory': [(160, 40, 500, 480), (480, 270, 680, 420), (600, 395, 780, 550), (360, 360, 480, 480), (330, 700, 700, 1000), (230, 870, 540, 1010)],
         'warden': [(280, 80, 470, 220), (440, 280, 650, 370), (360, 480, 690, 610), (725, 740, 780, 870)], 'warden-victory': [(620, 120, 810, 250), (440, 300, 620, 430), (340, 380, 720, 560), (160, 480, 220, 590)],
         'castellan': [(440, 270, 630, 400), (300, 395, 460, 700), (270, 640, 540, 800), (590, 560, 670, 680), (700, 360, 780, 440)], 'castellan-victory': [(370, 390, 560, 520), (270, 530, 420, 730)],
         'captain': [(300, 60, 380, 380), (410, 270, 590, 380)], 'captain-victory': [(660, 40, 850, 420), (400, 270, 590, 390), (510, 740, 840, 1010)]}
# 弓弦兩端
STRING = {'warden': (752, 264, 650, 864), 'warden-victory': (465, 121, 240, 613)}
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def load(k):
    """讀原圖並清掉殘留白底與白邊，回傳 RGBA"""
    im = np.asarray(Image.open(f'art-source/heroes/{k}.png').convert('RGBA')).astype(float); a = im[..., 3] / 255; lo = im[..., :3].min(2); sp = im[..., :3].max(2) - lo; Y, X = np.mgrid[:a.shape[0], :a.shape[1]]
    orb = np.zeros(a.shape, bool)
    for x, y, r in ORB.get(k, []): orb |= np.hypot(X - x, Y - y) < r
    w = np.zeros(a.shape, bool)
    for x0, y0, x1, y1 in HOLES.get(k, []): w[y0:y1, x0:x1] = True
    pale = np.clip((250 - lo) / 95, 0, 1); light = (sp < 20) & ~orb
    veil = k in ('saint', 'saint-victory') and np.where((X > 315) & (X < 390) & (Y > 500), 247, 228); core = w & light & (lo > (veil if k.startswith('saint') and k != 'saint-defeat' else 228)); near = nd.binary_dilation(core, iterations=2) & w & light
    a = np.where(core, 0, np.where(near, np.minimum(a, pale), a))
    for _ in range(3): a = np.where(nd.binary_dilation(a < .08) & light & (lo > 236), 0, a)      # 輪廓線外的白邊
    if k == 'captain-defeat': a[860:965, 462:640] = im[860:965, 462:640, 3] / 255          # 波浪刃本身很亮，不可當白邊
    a = np.where(nd.binary_dilation(a < .08) & light & (lo > 150), np.minimum(a, pale), a)
    if k.split('-')[0] in SPOTS and not k.endswith('defeat'):                                # 靠近輪廓的小白點
        q, n = nd.label((a > .5) & (sp < 16) & (lo > 225)); dist = nd.distance_transform_edt(a > .08); z = np.bincount(q.ravel()); near = nd.minimum(dist, q, range(n + 1)); ok = (z >= 4) & (z < 400) & (near < 12); ok[0] = False; spot = ok[q]
        for x0, y0, x1, y1 in SPOTS[k.split('-')[0]] if '-' not in k else SPOTS.get(k, []): spot[y0:y1, x0:x1] = False
        a = np.where(nd.binary_dilation(spot, iterations=2) & (lo > 120) & (sp < 30), np.minimum(a, np.where(spot, 0, pale)), a)
    dark = nd.minimum_filter(np.where(a > .9, lo, 255), 5); mix = nd.binary_dilation(a < .08, iterations=2) & (dark < 110) & (lo > dark + 25) & (sp < 50) & ~orb   # 深色輪廓線與白底混色的鋸齒，依比例轉透明
    a = np.where(mix, np.minimum(a, np.clip((255 - lo) / np.maximum(255 - dark, 1), 0, 1)), a)
    if k == 'pope-victory': a = np.where((a < .8) & (Y < 480), a * np.clip((285 - np.hypot(X - 508, Y - 330)) / 110, 0, 1), a)   # 聖光邊緣柔化
    if k == 'saint-victory': soft = nd.label(a > .02)[0]; n = soft.max() + 1; m = nd.maximum(im[..., :3].max(2) * a, soft, range(n)); z = np.bincount(soft.ravel()); a = np.where((z[soft] < 2500) & (nd.mean(a, soft, range(n))[soft] < .6), 0, a)
    q, _ = nd.label(a > .1); z = np.bincount(q.ravel()); z[0] = 0; a = np.where((a > .1) & (z[q] < 14), 0, a)
    base = np.where((a > .02) & (a < im[..., 3] / 255) & (k != 'pope-victory'), 1, 0)[..., None]; A = np.maximum(a[..., None], .02); col = np.where(base == 1, np.clip((im[..., :3] - 255 * (1 - A)) / A, 0, 255), im[..., :3])
    if k in STRING:                                                                          # 原圖的弓弦去背後斷成虛線，補成實線
        x0, y0, x1, y1 = STRING[k]; L = np.hypot(x1 - x0, y1 - y0); d = np.abs((x1 - x0) * (Y - y0) - (y1 - y0) * (X - x0)) / L; along = ((X - x0) * (x1 - x0) + (Y - y0) * (y1 - y0)) / L
        ln = np.clip(1.6 - d, 0, 1) * (along > 0) * (along < L); arm = (k == 'warden-victory') & (Y > 325) & (Y < 430); fix = (ln > 0) & ~(arm & (a > .9))
        col = np.where(fix[..., None], (198, 186, 158) * ln[..., None] + col * (1 - ln[..., None]) * (a[..., None] > .5), col); a = np.where(fix, np.where(nd.binary_opening(a > .9, iterations=3), a, ln), a)
    return np.dstack([col, a * 255]).astype('uint8')


def crop(px, x, y, w, h):
    """裁出方框，超出原圖的部分補透明"""
    p = 400; q = np.pad(px, ((p, p), (p, p), (0, 0))); return q[y + p:y + p + h, x + p:x + p + w]


def save(im, name): im.save(f'src/assets/heroes/{name}.webp', quality=88, method=6)


def box(px): ys, xs = np.where(px[..., 3] > 60); return xs.min() - 6, ys.min() - 6, xs.max() + 6, ys.max() + 6


for k, (cx, ey, f, c0, c1, ax) in FACE.items():
    if sys.argv[1:] and k not in sys.argv[1:]: continue
    for kind in ('victory', 'defeat'): px = load(f'{k}-{kind}'); x0, y0, x1, y1 = box(px); save(Image.fromarray(crop(px, x0, y0, x1 - x0, y1 - y0), 'RGBA'), f'{k}-{kind}')
    px = load(k); x0, y0, x1, y1 = box(px); save(Image.fromarray(crop(px, x0, y0, x1 - x0, y1 - y0), 'RGBA'), k + '-cover')                # 首頁與對話用，完整不裁邊
    hw = max(ax - x0, x1 - ax); save(Image.fromarray(crop(px, ax - hw, y0, 2 * hw, y1 - y0), 'RGBA'), k + '-full')                           # 圖鑑用，以身體中線左右等寬
    b = round(400 * f); h = round(b * 1.25); save(Image.fromarray(crop(px, cx - b // 2, ey - round(h * .49), b, h), 'RGBA').resize((240, 300), Image.LANCZOS), k + '-bust')   # 地圖旗牌半身像
    for tag, w, h, top, size in (('', 560, 747, .415, (600, 800)), ('-face', 340, 453, .46, (240, 320)), ('-card', 361, 860, .40, (420, 1000))):
        t = crop(px, cx - w // 2, ey - round(h * top), w, h).astype(float); A = t[..., 3:] / 255; yy, xx = np.mgrid[0:h, 0:w]; d = np.clip(np.hypot((xx - w / 2) / w, (yy - h * .36) / h) / .72, 0, 1)[..., None]
        save(Image.fromarray((t[..., :3] * A + (rgb(c0) * (1 - d) + rgb(c1) * d) * (1 - A)).astype('uint8')).resize(size, Image.LANCZOS), k + tag)
