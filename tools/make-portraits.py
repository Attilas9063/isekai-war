"""把白底英雄原圖去背，裁成半身立繪與臉部小圖。用法：python3 tools/make-portraits.py [英雄代號…]（需 Pillow、numpy、scipy）
原圖放在 art-source/heroes/{英雄代號}.jpg（864 寬；頭頂空間不足時上方補白）；換圖後依新構圖調整下方裁切位置。"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
# 半身裁切以眼睛落在 16.5% 高度、臉部大小一致為準，過高的頭飾可截掉
# 名稱: 半身(x,y,寬)、臉部(x,y,寬)、背景中心色、背景邊緣色；高一律為寬的 4/3
C = {'duchess': ((196, 73, 424), (326, 96, 164), '#7d7582', '#19151c'), 'king': ((189, 40, 471), (343, 44, 164), '#6f95c9', '#172c50'),
     'pope': ((173, 93, 518), (350, 106, 164), '#b99a5f', '#3e2d11'), 'saint': ((230, 137, 400), (355, 133, 150), '#b6a0dd', '#3d2f60')}
KEEP = {'duchess': [(385, 225, 570, 620)]}                                  # 盔甲反光，不可當成白底
DROP = {'pope': [(372, 240, 402, 290), (466, 240, 494, 290)]}              # 頸側與飾帶間的白底
# 鏤空金飾內的白底：依最暗色版轉成透明度。值為方框清單，以及不可動的圓形（寶珠）
LACE = {'saint': ([(70, 20, 322, 318), (325, 40, 548, 165), (325, 165, 372, 222), (494, 165, 548, 222)], [(198, 167, 23), (206, 273, 18)])}
# 白衣人物只在這些範圍內挖空，避免衣服反光被當成白底
HOLES = {'saint': [(70, 20, 322, 318), (325, 40, 548, 175), (325, 175, 394, 222), (472, 175, 548, 222), (222, 440, 284, 770)]}
# 披風破洞等細小白點
SPOT = {'king': [(245, 560, 300, 900), (400, 960, 500, 1030)]}
# 深色髮絲旁的灰白邊
HAIR = {'duchess': [(205, 100, 392, 300), (205, 300, 312, 485), (455, 108, 530, 246)]}
WISP = {'duchess': [(205, 100, 384, 222), (205, 222, 350, 300), (205, 300, 312, 485), (464, 108, 530, 246), (500, 246, 524, 262)]}   # 髮絲間被包住的亮白塊
AXIS = {'duchess': 414, 'king': 424, 'pope': 432, 'saint': 430}              # 身體中線，圖鑑以此置中
BUST = {'duchess': (272, 94, 284), 'king': (277, 38, 294), 'pope': (282, 28, 300), 'saint': (280, 42, 300)}   # 地圖旗牌半身像 (x,y,寬)，高為寬的 1.25 倍
CARD = {'duchess': (410, 171, 573), 'king': (424, 144, 610), 'pope': (432, 206, 575), 'saint': (430, 225, 518)}   # 首頁立牌 (中線 x, 眼睛 y, 取景高)；眼睛固定在 19% 高
# 後四位的髮絲、披風破洞範圍：只在這些方框內清除包住的白底，避免盔甲反光被挖空
LOOSE = {'khan': [(300, 150, 385, 300), (470, 150, 522, 262), (60, 610, 280, 1035), (398, 855, 496, 980), (598, 560, 664, 820)], 'captain': [(345, 105, 414, 262), (461, 130, 634, 430), (268, 240, 356, 326)],
         'warden': [(150, 130, 420, 410), (493, 130, 522, 240), (560, 110, 735, 470), (560, 470, 716, 660), (560, 650, 681, 860)], 'castellan': [(110, 610, 262, 1060), (597, 470, 755, 1060), (230, 900, 597, 1060)]}
# 後四位以（中線 x, 眼睛 y, 臉部比例, 背景中心色, 背景邊緣色, 身體中線）推算各種裁切
FLOOR = {'khan', 'captain', 'warden', 'castellan'}                         # 腳下有灰色地影，需去除
for k, (cx, ey, f, c0, c1, ax) in {'khan': (430, 174, 1, '#b4655a', '#33100e', 434), 'captain': (424, 178, .95, '#c98a9c', '#3f1a28', 416),
                                   'warden': (468, 181, .9, '#7fa878', '#15290f', 474), 'castellan': (444, 179, .9, '#9aa1a6', '#1f2427', 446)}.items():
    w, v, b = round(471 * f), round(164 * f), round(294 * f)
    C[k] = ((cx - w // 2, ey - round(w * .22), w), (cx - v // 2, ey - round(v * .61), v), c0, c1)
    AXIS[k], BUST[k], CARD[k] = ax, (cx - b // 2, ey - round(b * .38), b), (cx, ey, round(610 * f))
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
for k, (half, face, c0, c1) in C.items():
    if sys.argv[1:] and k not in sys.argv[1:]: continue
    im = np.asarray(Image.open(f'art-source/heroes/{k}.jpg').convert('RGB')).astype(float)
    if k in FLOOR:
        lo, sp, H0 = im.min(2), im.max(2) - im.min(2), im.shape[0]; g = nd.uniform_filter(lo, 5); flat = nd.uniform_filter((lo - g) ** 2, 5) < 60
        m = (lo >= 244) | ((sp < 16) & (lo > 118) & flat & (np.arange(H0)[:, None] > H0 * .86)); q, _ = nd.label(m); e0 = np.unique(np.r_[q[0], q[-1], q[:, 0], q[:, -1]]); m = np.isin(q, e0[e0 > 0]); m = nd.binary_dilation(m, iterations=2) & (lo > 118) & (sp < 24) | m; im[m] = 255
        loose = np.zeros(im.shape[:2], bool); loose[round(H0 * .9):] = True
        for x0, y0, x1, y1 in LOOSE[k]: loose[y0:y1, x0:x1] = True
        lo, sp = im.min(2), im.max(2) - im.min(2); q, n0 = nd.label((lo >= 232) & (sp < 16) & loose); top = nd.maximum(lo, q, np.arange(1, n0 + 1)); im[np.isin(q, np.arange(1, n0 + 1)[np.asarray(top) >= 246])] = 255   # 髮絲間與破洞的白底
    lab, _ = nd.label(im.min(2) >= 246)
    edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])
    bg = np.isin(lab, edge[edge > 0])
    # 髮絲、光環、權杖之間被包住的白底：幾乎純白且平坦的區塊
    l1, m = nd.label(im.min(2) >= 249); idx = np.arange(1, m + 1); z = np.bincount(l1.ravel())[1:]
    pure = nd.mean(im.min(2), l1, idx) if m else []
    hole = np.isin(l1, idx[(z >= 14) & (np.asarray(pure) >= 251.5)])
    if k in FLOOR: hole &= loose
    if k in HOLES: hole[:] = False
    for x0, y0, x1, y1 in HOLES.get(k, []): hole[y0:y1, x0:x1] = im.min(2)[y0:y1, x0:x1] >= 246
    for cx, cy, r0 in LACE.get(k, ([], []))[1]: hole[cy - r0:cy + r0, cx - r0:cx + r0] &= np.hypot(*(np.mgrid[-r0:r0, -r0:r0])) >= r0
    for x0, y0, x1, y1 in KEEP.get(k, []): hole[y0:y1, x0:x1] = False
    for x0, y0, x1, y1 in DROP.get(k, []): hole[y0:y1, x0:x1] |= im.min(2)[y0:y1, x0:x1] >= 243
    bg |= hole
    fg = ~bg
    l2, n = nd.label(fg); s2 = np.bincount(l2.ravel()); s2[0] = 0; keep2 = s2[l2] >= 400   # 去除壓縮雜點
    if k == 'warden': keep2[120:740, 608:700] |= (s2[l2] >= 4)[120:740, 608:700]   # 弓弦很細，不可當成雜點
    fg = keep2
    near = nd.distance_transform_edt(fg)
    a = np.where(near > 3, 1., np.clip((252 - im.min(2)) / 60, 0, 1) * fg)              # 邊緣依亮度轉為半透明
    a = np.maximum(a, np.clip((near - 1) / 2, 0, 1) * fg)
    if k in FLOOR: lo = im.min(2); a = np.where(loose & (nd.distance_transform_edt(~bg) < 7) & (im.max(2) - lo < 42) & (lo > 95), np.minimum(a, np.clip((250 - lo) / 150, 0, 1)), a)
    mn, sat = im.min(2), im.max(2) - im.min(2); yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]]
    boxes, orbs = LACE.get(k, ([], [])); keep = np.zeros(a.shape, bool)
    for cx, cy, r in orbs: keep |= np.hypot(xx - cx, yy - cy) < r
    for x0, y0, x1, y1 in boxes: m = np.zeros(a.shape, bool); m[y0:y1, x0:x1] = True; a = np.where(m & ~keep, np.minimum(a, np.clip((246 - mn) / 46, 0, 1)), a)
    for x0, y0, x1, y1 in SPOT.get(k, []): m = np.zeros(a.shape, bool); m[y0:y1, x0:x1] = True; a = np.where(m & (sat < 40), np.minimum(a, np.clip((235 - mn) / 90, 0, 1)), a)
    close = nd.distance_transform_edt(a > .05) < 6
    for x0, y0, x1, y1 in HAIR.get(k, []): m = np.zeros(a.shape, bool); m[y0:y1, x0:x1] = True; a = np.where(m & close & (sat < 38) & (mn > 50), np.minimum(a, np.clip((252 - mn) / 200, 0, 1)), a)
    for x0, y0, x1, y1 in WISP.get(k, []): m = np.zeros(a.shape, bool); m[y0:y1, x0:x1] = True; a = np.where(m & (sat < 30) & (mn > 120), np.minimum(a, np.clip((235 - mn) / 190, 0, 1)), a)
    col = np.where(a[..., None] > .02, (im - 255 * (1 - a[..., None])) / np.maximum(a[..., None], .02), im).clip(0, 255)
    ys, xs = np.where(a > .5); cut = np.dstack([col, a * 255]).astype('uint8')[max(0, ys.min() - 6):ys.max() + 6]
    Image.fromarray(cut[:, max(0, xs.min() - 6):xs.max() + 6], 'RGBA').save(f'src/assets/heroes/{k}-cover.webp', quality=86, method=6)   # 首頁與對話用，完整不裁邊
    hw = (xs.max() - xs.min()) // 2 + 6; cut = np.pad(cut, ((0, 0), (hw, hw), (0, 0)))[:, AXIS[k]:AXIS[k] + 2 * hw]   # 以中線左右等寬
    Image.fromarray(cut, 'RGBA').save(f'src/assets/heroes/{k}-full.webp', quality=86, method=6)      # 圖鑑用全身圖
    x, y, w = BUST[k]; bust = np.dstack([col, a * 255]).astype('uint8')[y:y + round(w * 1.25), x:x + w].copy()
    if k == 'saint': bust[:285, :40, 3] = 0   # 去掉權杖尖端
    Image.fromarray(bust, 'RGBA').resize((240, 300), Image.LANCZOS).save(f'src/assets/heroes/{k}-bust.webp', quality=88, method=6)
    cx, ey, ch = CARD[k]; cw = round(ch * .42)
    for tag, (x, y, w), out in (('', half, (600, 800)), ('-face', face, (240, 320)), ('-card', (cx - cw // 2, ey - round(ch * .19), cw), (420, 1000))):
        h = ch if tag == '-card' else round(w * 4 / 3); yy, xx = np.mgrid[0:h, 0:w]; t = np.clip(np.hypot((xx - w / 2) / w, (yy - h * .36) / h) / .72, 0, 1)[..., None]
        b = rgb(c0) * (1 - t) + rgb(c1) * t; A = a[y:y + h, x:x + w, None]; o = col[y:y + h, x:x + w] * A + b * (1 - A)
        Image.fromarray(o.astype('uint8')).resize(out, Image.LANCZOS).save(f'src/assets/heroes/{k}{tag}.webp', quality=88, method=6)
