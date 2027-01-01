"""把白底英雄原圖去背，裁成半身立繪與臉部小圖。用法：python3 tools/make-portraits.py（需 Pillow、numpy、scipy）
原圖放在 art-source/heroes/{king,saint,pope,duchess}.jpg；換圖後依新構圖調整下方裁切位置。"""
import numpy as np
from PIL import Image
from scipy import ndimage as nd
# 半身裁切以眼睛落在 16.5% 高度、臉部大小一致為準，過高的頭飾可截掉
# 名稱: 半身(x,y,寬)、臉部(x,y,寬)、背景中心色、背景邊緣色；高一律為寬的 4/3
C = {'duchess': ((196, 73, 424), (326, 96, 164), '#7d7582', '#19151c'), 'king': ((189, 40, 471), (343, 44, 164), '#6f95c9', '#172c50'),
     'pope': ((173, 93, 518), (350, 106, 164), '#b99a5f', '#3e2d11'), 'saint': ((245, 141, 377), (352, 128, 162), '#b6a0dd', '#3d2f60')}
KEEP = {'duchess': [(385, 225, 570, 620)]}                                  # 盔甲反光，不可當成白底
DROP = {'pope': [(372, 240, 402, 290), (466, 240, 494, 290)]}              # 頸側與飾帶間的白底
# 鏤空金飾內的白底：依最暗色版轉成透明度。值為方框清單，以及不可動的圓形（寶珠）
LACE = {'saint': ([(78, 28, 316, 312), (320, 50, 546, 176), (320, 176, 364, 220), (500, 176, 546, 192)], [(197, 168, 25), (204, 273, 17)])}
# 披風破洞等細小白點
SPOT = {'king': [(245, 560, 300, 900), (400, 960, 500, 1030)]}
# 深色髮絲旁的灰白邊
HAIR = {'duchess': [(205, 100, 392, 300), (205, 300, 312, 485), (455, 108, 530, 246)]}
WISP = {'duchess': [(205, 100, 384, 222), (205, 222, 350, 300), (205, 300, 312, 485), (464, 108, 530, 246), (500, 246, 524, 262)]}   # 髮絲間被包住的亮白塊
AXIS = {'duchess': 414, 'king': 424, 'pope': 432, 'saint': 433}              # 身體中線，圖鑑以此置中
BUST = {'duchess': (272, 94, 284), 'king': (277, 38, 294), 'pope': (282, 28, 300), 'saint': (283, 46, 300)}   # 地圖旗牌半身像 (x,y,寬)，高為寬的 1.25 倍
CARD = {'duchess': (410, 171, 573), 'king': (424, 144, 610), 'pope': (432, 206, 575), 'saint': (442, 222, 525)}   # 首頁立牌 (中線 x, 眼睛 y, 取景高)；眼睛固定在 19% 高
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)
for k, (half, face, c0, c1) in C.items():
    im = np.asarray(Image.open(f'art-source/heroes/{k}.jpg').convert('RGB')).astype(float)
    lab, _ = nd.label(im.min(2) >= 246)
    edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])
    bg = np.isin(lab, edge[edge > 0])
    # 髮絲、光環、權杖之間被包住的白底：幾乎純白且平坦的區塊
    l1, m = nd.label(im.min(2) >= 249); idx = np.arange(1, m + 1); z = np.bincount(l1.ravel())[1:]
    pure = nd.mean(im.min(2), l1, idx) if m else []
    hole = np.isin(l1, idx[(z >= 14) & (np.asarray(pure) >= 251.5)])
    for x0, y0, x1, y1 in KEEP.get(k, []): hole[y0:y1, x0:x1] = False
    for x0, y0, x1, y1 in DROP.get(k, []): hole[y0:y1, x0:x1] |= im.min(2)[y0:y1, x0:x1] >= 243
    bg |= hole
    fg = ~bg
    l2, n = nd.label(fg); s2 = np.bincount(l2.ravel()); s2[0] = 0; fg = s2[l2] >= 400   # 去除壓縮雜點
    near = nd.distance_transform_edt(fg)
    a = np.where(near > 3, 1., np.clip((252 - im.min(2)) / 60, 0, 1) * fg)              # 邊緣依亮度轉為半透明
    a = np.maximum(a, np.clip((near - 1) / 2, 0, 1) * fg)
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
    hw = (xs.max() - xs.min()) // 2 + 6; cut = np.pad(cut, ((0, 0), (hw, hw), (0, 0)))[:, AXIS[k]:AXIS[k] + 2 * hw]   # 以中線左右等寬
    Image.fromarray(cut, 'RGBA').save(f'src/assets/heroes/{k}-full.webp', quality=86, method=6)      # 圖鑑用全身圖
    x, y, w = BUST[k]; bust = np.dstack([col, a * 255]).astype('uint8')[y:y + round(w * 1.25), x:x + w].copy()
    if k == 'saint': bust[:260, :36, 3] = 0   # 去掉權杖尖端
    Image.fromarray(bust, 'RGBA').resize((240, 300), Image.LANCZOS).save(f'src/assets/heroes/{k}-bust.webp', quality=88, method=6)
    cx, ey, ch = CARD[k]; cw = round(ch * .42)
    for tag, (x, y, w), out in (('', half, (600, 800)), ('-face', face, (240, 320)), ('-card', (cx - cw // 2, ey - round(ch * .19), cw), (420, 1000))):
        h = ch if tag == '-card' else round(w * 4 / 3); yy, xx = np.mgrid[0:h, 0:w]; t = np.clip(np.hypot((xx - w / 2) / w, (yy - h * .36) / h) / .72, 0, 1)[..., None]
        b = rgb(c0) * (1 - t) + rgb(c1) * t; A = a[y:y + h, x:x + w, None]; o = col[y:y + h, x:x + w] * A + b * (1 - A)
        Image.fromarray(o.astype('uint8')).resize(out, Image.LANCZOS).save(f'src/assets/heroes/{k}{tag}.webp', quality=88, method=6)
