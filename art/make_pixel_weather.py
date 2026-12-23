"""Pixel art for the Weather screen (Mog Weather Network): the Moogle weathercaster, the weather icons and the TV map.

Usage:  python art/make_pixel_weather.py [--preview FILE]
Writes  assets/weather/moogle.png  (7 frames of 64x80 in a row)
        assets/weather/icons.png   (20 weathers x 2 frames of 16x16: row = weather id, column = frame)
        assets/weather/map.png     (288x162 pixel map of Vana'diel)
        src/weather/art.ts         (sizes, frame names and the map's station spots)
Everything is drawn at 1x with a small palette, shading and hard edges ("selective outlines": each outline pixel is a
darker shade of what it borders), then blown up 4x with nearest-neighbour. Needs Pillow + numpy.
(2026-11-28, second pass) a chubbier Moogle with shading and squash-and-stretch, 16 px icons, and a real map of
Vana'diel: Quon, Mindartia, Jeuno between them, Qufim, the northlands, Kuzotz, Elshimo, Tavnazia and an Aht Urhgan
inset, with forests, mountains, desert, glacier, marsh, the towns' landmarks and the old cartographer's lettering."""
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.abspath(os.path.join(HERE, '..'))
OUT = os.path.join(APP, 'assets', 'weather')
os.makedirs(OUT, exist_ok=True)
UP = 4


def hexc(s, a=255):
    s = s.lstrip('#')
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)


def dark(c, k=0.45):
    return (int(c[0] * k), int(c[1] * k), int(c[2] * k), 255)


def selout(img, k=0.42, fixed=None):
    """Outline every opaque shape: each transparent pixel touching one becomes a darker shade of its neighbour."""
    a = np.array(img)
    op = a[:, :, 3] > 0
    out = a.copy()
    h, w = op.shape
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        src = np.zeros_like(op)
        ys = slice(max(dy, 0), h + min(dy, 0))
        yd = slice(max(-dy, 0), h + min(-dy, 0))
        xs = slice(max(dx, 0), w + min(dx, 0))
        xd = slice(max(-dx, 0), w + min(-dx, 0))
        src[yd, xd] = op[ys, xs]
        nb = np.zeros_like(a)
        nb[yd, xd] = a[ys, xs]
        take = src & ~op & (out[:, :, 3] == 0)
        if fixed is not None:
            out[take] = fixed
        else:
            out[take, :3] = (nb[take, :3] * k).astype(np.uint8)
            out[take, 3] = 255
    return Image.fromarray(out)


def up(img):
    return img.resize((img.width * UP, img.height * UP), Image.NEAREST)


def bayer(x, y):
    m = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))
    return m[y % 4][x % 4] / 16


def ellipse_mask(w, h, cx, cy, rx, ry):
    yy, xx = np.mgrid[0:h, 0:w]
    return ((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1


def paint(a, mask, col):
    a[mask] = col


# ================================================================ the Moogle (chubby, shaded)
MW, MH = 64, 80
FUR = hexc('#FBF7F1')
FUR_S = hexc('#E4DAE6')
FUR_D = hexc('#C7B8CE')
FUR_H = hexc('#FFFFFF')
NOSE = hexc('#E23C62')
NOSE_D = hexc('#A82448')
NOSE_H = hexc('#FF9DB4')
POM = hexc('#F03A3A')
POM_D = hexc('#B01E2C')
POM_H = hexc('#FFB0A0')
STEM = hexc('#4A3050')
WING = hexc('#9A5CCB')
WING_D = hexc('#6A3598')
WING_H = hexc('#C79AF0')
BLUSH = hexc('#FFAFC2')
EYE = hexc('#3A2340')
TIE = hexc('#2F74E0')
TIE_D = hexc('#1C4CA8')
TIE_H = hexc('#9CCBFF')
STICK = hexc('#A8723E')
STICK_D = hexc('#6E4622')
STAR = hexc('#FFD84A')
STAR_H = hexc('#FFF8C8')
MOGFRAMES = ['idle0', 'idle1', 'talk0', 'talk1', 'point0', 'point1', 'cheer']


def shaded_ball(a, cx, cy, rx, ry, base, shade, deep, hi=None, sym=False):
    """A shaded ellipse. sym: light from straight above (the Moogle's head and body, so they stay centred);
    otherwise from the top left."""
    h, w = a.shape[:2]
    m = ellipse_mask(w, h, cx, cy, rx, ry)
    paint(a, m, base)
    ox = 0 if sym else rx * 0.18
    s = m & ~ellipse_mask(w, h, cx - ox, cy - ry * 0.2, rx * 0.98, ry * 0.95)
    paint(a, s, shade)
    d = m & ~ellipse_mask(w, h, cx - ox * 0.45, cy - ry * 0.28, rx * 1.02, ry * 1.0)
    paint(a, d, deep)
    if hi is not None:
        paint(a, ellipse_mask(w, h, cx - rx * 0.42, cy - ry * 0.45, max(1.2, rx * 0.2), max(1.0, ry * 0.15)), hi)
    return m


def moogle(frame):
    a = np.zeros((MH, MW, 4), np.uint8)
    # squash and stretch: breathing in idle, a hop in cheer
    sq = {'idle0': 0, 'idle1': 1, 'talk0': 0, 'talk1': 1, 'point0': 0, 'point1': 1, 'cheer': -2}[frame]
    hop = -1 if frame == 'cheer' else 0
    talk = frame in ('talk0', 'point0', 'cheer')
    flap = frame in ('idle1', 'talk1', 'point1', 'cheer')
    sway = {'idle0': -2, 'idle1': 2, 'talk0': 0, 'talk1': 1, 'point0': -3, 'point1': -2, 'cheer': 3}[frame]
    cx = 32
    body_cy = 64 + hop + sq * 0.5
    head_cy = 44 + hop + sq

    img = Image.fromarray(a)
    d = ImageDraw.Draw(img)
    # wings (behind everything)
    wy = 52 + hop + sq - (3 if flap else 0)
    for sx in (-1, 1):
        x0 = cx + sx * 17
        pts = [(x0, wy + 8), (x0 + sx * 6, wy - 2), (x0 + sx * 12, wy - 4), (x0 + sx * 10, wy + 2), (x0 + sx * 13, wy + 5),
               (x0 + sx * 9, wy + 8), (x0 + sx * 10, wy + 11), (x0 + sx * 3, wy + 12)]
        d.polygon(pts, fill=WING)
        d.polygon([(x0 + sx * 2, wy + 9), (x0 + sx * 7, wy + 2), (x0 + sx * 9, wy + 6), (x0 + sx * 3, wy + 11)], fill=WING_D)
        d.line([(x0 + sx * 6, wy - 1), (x0 + sx * 11, wy - 3)], fill=WING_H)
    a = np.array(img)
    # feet
    for fx in (cx - 9, cx + 9):
        shaded_ball(a, fx, 75, 6, 3.5, FUR_S, FUR_D, FUR_D)
    # body: wide and round
    shaded_ball(a, cx, body_cy, 17 + sq * 0.5, 13 - sq * 0.5, FUR, FUR_S, FUR_D, sym=True)
    # belly highlight
    paint(a, ellipse_mask(MW, MH, cx - 2, body_cy - 2, 9, 7), FUR)
    # arms
    if frame in ('point0', 'point1'):
        shaded_ball(a, cx + 16, body_cy - 1, 5, 6, FUR, FUR_S, FUR_D)
    elif frame == 'cheer':
        pass
    else:
        for ax in (cx - 16, cx + 16):
            shaded_ball(a, ax, body_cy + 1, 5, 6, FUR, FUR_S, FUR_D)
    # head: big and soft
    hm = shaded_ball(a, cx, head_cy, 24 + sq * 0.3, 18.5 - sq * 0.4, FUR, FUR_S, FUR_S, sym=True)
    paint(a, hm & ~ellipse_mask(MW, MH, cx, head_cy - 1.5, 23.6 + sq * 0.3, 18.5 - sq * 0.4), FUR_D)  # a thin rim all round
    paint(a, ellipse_mask(MW, MH, cx - 9, head_cy - 10, 4.5, 2.2), FUR_H)  # shine on the forehead
    # chin shadow onto the body is already the head's deep rim
    img = Image.fromarray(a)
    d = ImageDraw.Draw(img)
    if frame in ('point0', 'point1'):
        # left arm out towards the map, holding the pointer up and left
        by = int(body_cy) - 4
        d.polygon([(cx - 14, by - 2), (cx - 26, by - 7), (cx - 27, by - 1), (cx - 14, by + 5)], fill=FUR)
        d.line([(cx - 14, by + 4), (cx - 26, by)], fill=FUR_S)
        d.ellipse([cx - 31, by - 8, cx - 24, by - 1], fill=FUR)
        sx, sy = cx - 27, by - 6
        for i in range(17):
            px, py = sx - i * 0.12, sy - i
            d.point([(round(px), round(py))], fill=STICK)
            d.point([(round(px) + 1, round(py))], fill=STICK_D)
    if frame == 'cheer':
        by = int(body_cy) - 6
        for sx in (-1, 1):
            d.polygon([(cx + sx * 13, by + 4), (cx + sx * 21, by - 10), (cx + sx * 25, by - 8), (cx + sx * 17, by + 6)], fill=FUR)
            d.ellipse([cx + sx * 23 - 4, by - 15, cx + sx * 23 + 4, by - 7], fill=FUR)
    # antenna + pompom
    hy = int(head_cy - 18.5 + sq * 0.4)
    ax = cx + sway
    pts = [(cx, hy), (cx + sway * 0.3, hy - 4), (cx + sway * 0.7, hy - 7), (ax, hy - 9)]
    d.line([(round(x), round(y)) for x, y in pts], fill=STEM, width=1)
    a = np.array(img)
    shaded_ball(a, ax, hy - 14, 6, 6, POM, POM_D, POM_D, POM_H)
    paint(a, ellipse_mask(MW, MH, ax - 2.5, hy - 16.5, 1.6, 1.2), hexc('#FFFFFF'))
    img = selout(Image.fromarray(a))
    d = ImageDraw.Draw(img)

    # face (after the outline so the lines stay crisp)
    ey = int(head_cy + 1)
    for ex in (cx - 11, cx + 6):  # happy closed eyes, 2 px thick arcs
        d.line([(ex, ey + 1), (ex + 1, ey - 1), (ex + 2, ey - 2), (ex + 3, ey - 2), (ex + 4, ey - 1), (ex + 5, ey + 1)], fill=EYE)
        d.point([(ex + 1, ey), (ex + 4, ey)], fill=EYE)
    for bx in (cx - 14, cx + 10):  # blush
        d.ellipse([bx, ey + 3, bx + 4, ey + 5], fill=BLUSH)
    # nose: the big shiny pompom-nose
    a = np.array(img)
    shaded_ball(a, cx, ey + 6, 4.2, 3.2, NOSE, NOSE_D, NOSE_D)
    paint(a, ellipse_mask(MW, MH, cx - 1.5, ey + 5, 1.3, 0.9), NOSE_H)
    img = Image.fromarray(a)
    d = ImageDraw.Draw(img)
    my = ey + 11
    if talk:
        d.ellipse([cx - 2, my - 1, cx + 2, my + 3], fill=EYE)
        d.point([(cx - 1, my + 2), (cx, my + 2), (cx + 1, my + 2)], fill=hexc('#E85A78'))
    else:
        d.point([(cx - 2, my), (cx - 1, my + 1), (cx, my + 1), (cx + 1, my + 1), (cx + 2, my)], fill=EYE)
    # bow tie
    ty = int(head_cy + 18 - sq * 0.4)  # at the neck, under the mouth
    d.polygon([(cx - 7, ty - 3), (cx, ty), (cx - 7, ty + 3)], fill=TIE)
    d.polygon([(cx + 7, ty - 3), (cx, ty), (cx + 7, ty + 3)], fill=TIE)
    d.line([(cx - 6, ty - 2), (cx - 4, ty - 1)], fill=TIE_H)
    d.line([(cx + 4, ty - 1), (cx + 6, ty - 2)], fill=TIE_H)
    d.point([(cx - 6, ty + 2), (cx + 6, ty + 2)], fill=TIE_D)
    d.rectangle([cx - 1, ty - 1, cx + 1, ty + 1], fill=TIE_D)
    if frame in ('point0', 'point1'):
        by = int(body_cy) - 4
        sx, sy = cx - 27 - 2, by - 6 - 17
        star = [(0, -3), (-1, -2), (0, -2), (1, -2), (-3, -1), (-2, -1), (-1, -1), (0, -1), (1, -1), (2, -1), (3, -1), (-2, 0), (-1, 0),
                (0, 0), (1, 0), (2, 0), (-2, 1), (-1, 1), (1, 1), (2, 1), (-2, 2), (2, 2)]
        for px, py in star:
            img.putpixel((sx + px + 1, sy + py + 1), dark(STAR, 0.6))
        for px, py in star:
            img.putpixel((sx + px, sy + py), STAR)
        img.putpixel((sx, sy - 1), STAR_H)
        img.putpixel((sx - 1, sy - 1), STAR_H)
    if frame == 'cheer':
        for (px, py) in ((6, 14), (57, 16), (4, 24), (59, 26), (10, 8)):
            for dx, dy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
                img.putpixel((px + dx, py + dy), STAR_H if (dx, dy) == (0, 0) else STAR)
    return img


# ================================================================ weather icons (16x16, 2 frames, shaded)
IW = 16
SUN, SUN_D, SUN_H = hexc('#FFCF2E'), hexc('#F08A12'), hexc('#FFF4A8')
CLD, CLD_D, CLD_H = hexc('#F2F6FF'), hexc('#B4C0DA'), hexc('#FFFFFF')
DCL, DCL_D = hexc('#7884A6'), hexc('#4E5878')
DROP, DROP_H = hexc('#4AA6FF'), hexc('#B8E2FF')
SNOW = hexc('#FFFFFF')
SNOW_D = hexc('#B8D8F8')
BOLT, BOLT_D = hexc('#FFE53A'), hexc('#E0A010')
DUST, DUST_D = hexc('#DDAE60'), hexc('#9C6A30')
WINDC, WINDC_D = hexc('#94F2A6'), hexc('#3FB760')
FOG, FOG_D = hexc('#D4DAE4'), hexc('#9AA6B8')
FIRE, FIRE_D, FIRE_H = hexc('#FF5A26'), hexc('#C02A10'), hexc('#FFC040')
AUR1, AUR2, AUR3 = hexc('#6CFFB0'), hexc('#FF8AE0'), hexc('#8AD0FF')
GLARE = hexc('#FFFBE0')
GLOOM, GLOOM_D = hexc('#7050A0'), hexc('#422868')
DARK, DARK_D, DARK_E = hexc('#2C1A46'), hexc('#160C28'), hexc('#C070FF')
WEATHER_KEYS = ['clear', 'sun', 'clouds', 'fog', 'hot', 'heatwave', 'rain', 'squall', 'dust', 'sandstorm', 'wind', 'gales', 'snow',
                'blizzard', 'thunder', 'tstorm', 'aurora', 'glare', 'gloom', 'darkness']


def cloud(a, x, y, c, cd, ch=None, w=14):
    s = w / 14
    shaded_ball(a, x + 4 * s, y + 6, 3.6 * s, 3.2, c, cd, cd)
    shaded_ball(a, x + 8.5 * s, y + 4.5, 4.6 * s, 4.4, c, cd, cd)
    shaded_ball(a, x + 11.5 * s, y + 7, 3 * s, 2.6, c, cd, cd)
    paint(a, (np.mgrid[0:IW, 0:IW][0] >= y + 6) & (np.mgrid[0:IW, 0:IW][0] <= y + 8) &
          (np.mgrid[0:IW, 0:IW][1] >= x + 3 * s) & (np.mgrid[0:IW, 0:IW][1] <= x + 12 * s), c)
    paint(a, (np.mgrid[0:IW, 0:IW][0] == y + 9) & (np.mgrid[0:IW, 0:IW][1] >= x + 3 * s) & (np.mgrid[0:IW, 0:IW][1] <= x + 12 * s), cd)
    if ch is not None:
        paint(a, ellipse_mask(IW, IW, x + 7 * s, y + 2.6, 1.6, 0.8), ch)


def icon(w, f):
    a = np.zeros((IW, IW, 4), np.uint8)
    k = WEATHER_KEYS[w]
    o = f
    late = []  # (x, y, colour) drawn after the outline

    def sun(cx, cy, r, c=SUN, cd=SUN_D, ch=SUN_H, rays=True):
        if rays:
            for i in range(8):
                ang = i * math.pi / 4 + (math.pi / 8 if o else 0)
                for rr in (r + 2, r + 3):
                    x, y = round(cx + math.cos(ang) * rr), round(cy + math.sin(ang) * rr)
                    if 0 <= x < IW and 0 <= y < IW:
                        a[y, x] = cd if rr == r + 3 else c
        shaded_ball(a, cx, cy, r, r, c, cd, cd, ch)

    if k == 'clear':
        shaded_ball(a, 8, 8, 4.5, 4.5, hexc('#FFF1B8'), hexc('#E8C870'), hexc('#E8C870'), SNOW)
        late += [(2, 3 + o, SNOW), (13, 12 - o, SNOW), (13, 3, SNOW_D)]
    elif k == 'sun':
        sun(8, 8, 4)
    elif k == 'clouds':
        cloud(a, 0 + o, 3, CLD, CLD_D, CLD_H, 15)
    elif k == 'fog':
        for i, y in enumerate((4, 8, 12)):
            x0 = 1 + ((i + o) % 2) * 2
            a[y, x0:x0 + 11] = FOG
            a[y + 1, x0 + 1:x0 + 12] = FOG_D
    elif k == 'hot':
        sun(8, 6, 3.6, FIRE_H, FIRE, SUN_H)
        for x in (3, 8, 13):
            for yy in range(11, 15):
                xx = x + ((yy + o) % 2)
                if xx < IW:
                    a[yy, xx] = FIRE
    elif k == 'heatwave':
        shaded_ball(a, 8, 9, 5.5, 5.5, FIRE, FIRE_D, FIRE_D)
        shaded_ball(a, 7.5, 9, 3, 3, FIRE_H, FIRE, FIRE, SUN_H)
        for x in (3, 8, 13):
            for yy in range(0, 4):
                a[yy, min(IW - 1, x + ((yy + o) % 2))] = FIRE_H if yy < 2 else FIRE
    elif k in ('rain', 'squall'):
        c, cd = (CLD, CLD_D) if k == 'rain' else (DCL, DCL_D)
        cloud(a, 0, 0, c, cd, CLD_H if k == 'rain' else None, 15)
        xs = (3, 7, 11) if k == 'rain' else (2, 5, 8, 11, 14)
        for i, x in enumerate(xs):
            y = 11 + ((i + o) % 2) * 2
            if k == 'rain':
                late += [(x, y, DROP_H), (x, y + 1, DROP), (x, y + 2, DROP)]
            else:
                late += [(x + 1, y - 1, DROP_H), (x, y, DROP), (x - 1, y + 1, DROP)]
    elif k in ('dust', 'sandstorm'):
        if k == 'sandstorm':
            cloud(a, 0, 0, DUST, DUST_D, None, 15)
        rnd = random.Random(3 + o)
        for i in range(10 if k == 'dust' else 14):
            late.append((rnd.randrange(0, IW), rnd.randrange(4 if k == 'dust' else 11, IW), DUST if i % 2 else DUST_D))
        if k == 'dust':
            img = Image.fromarray(a)
            ImageDraw.Draw(img).arc([2, 2, 13, 12], 200 + o * 30, 520 + o * 30, fill=DUST)
            ImageDraw.Draw(img).arc([5, 4, 11, 10], 30 + o * 30, 300 + o * 30, fill=DUST_D)
            a = np.array(img)
    elif k in ('wind', 'gales'):
        img = Image.fromarray(a)
        dd = ImageDraw.Draw(img)
        rows = (5, 11) if k == 'wind' else (3, 8, 13)
        for i, y in enumerate(rows):
            x0 = (o + i) % 2
            dd.line([(x0, y), (x0 + 10, y)], fill=WINDC)
            dd.arc([x0 + 8, y - 4, x0 + 14, y + 1], 270, 470, fill=WINDC_D if k == 'gales' else WINDC)
        a = np.array(img)
    elif k in ('snow', 'blizzard'):
        c, cd = (CLD, CLD_D) if k == 'snow' else (DCL, DCL_D)
        cloud(a, 0, 0, c, cd, CLD_H if k == 'snow' else None, 15)
        pts = ((3, 12), (8, 11), (12, 13)) if k == 'snow' else ((1, 11), (5, 13), (8, 11), (11, 14), (14, 12))
        for x, y in pts:
            x2 = x + o if k == 'blizzard' else x
            y2 = y + (o if k == 'snow' else 0)
            if k == 'snow':
                late += [(x2 - 1, y2, SNOW_D), (x2 + 1, y2, SNOW_D), (x2, y2 - 1, SNOW_D), (x2, y2 + 1, SNOW_D)]
            late.append((x2, y2, SNOW))
    elif k in ('thunder', 'tstorm'):
        c, cd = (hexc('#BCC6DC'), DCL_D) if k == 'thunder' else (DCL, DCL_D)
        cloud(a, 0, 0, c, cd, None, 15)
        flash = (o == 1) if k == 'thunder' else True
        bolt = [(8, 9), (7, 10), (6, 11), (8, 11), (7, 12), (6, 13), (5, 14)]
        late += [(x, y, SNOW if flash and i < 2 else BOLT) for i, (x, y) in enumerate(bolt)]
        late += [(x + 1, y, BOLT_D) for x, y in bolt[2:]]
        if k == 'tstorm':
            b2 = [(13, 9), (12, 10), (13, 11), (12, 12), (11, 13)]
            late += [(x, y, BOLT if o else SNOW) for x, y in b2]
            late += [(2, 11 + o, DROP), (3, 13 + o, DROP)]
    elif k == 'aurora':
        for x in range(IW):
            y1 = 4 + round(math.sin((x + o * 2) / 2.4) * 1.8)
            y2 = 8 + round(math.sin((x + 3 + o * 2) / 2.4) * 1.8)
            y3 = 12 + round(math.sin((x + 6 + o * 2) / 2.4) * 1.2)
            a[y1, x] = AUR1
            a[y1 + 1, x] = dark(AUR1, 0.7)
            a[y2, x] = AUR2
            a[y2 + 1, x] = dark(AUR2, 0.7)
            a[y3, x] = AUR3
    elif k == 'glare':
        for i in range(IW):
            if abs(i - 8) > 1 + o:
                a[8, i] = GLARE
                a[i, 8] = GLARE
        for d1 in range(3, 6):
            for sx, sy in ((1, 1), (-1, 1), (1, -1), (-1, -1)):
                a[8 + sy * d1, 8 + sx * d1] = SUN
        shaded_ball(a, 8, 8, 3, 3, GLARE, SUN, SUN, SNOW)
    elif k == 'gloom':
        cloud(a, 0, 2 + o, GLOOM, GLOOM_D, None, 15)
        late += [(4, 13, GLOOM), (9, 14, GLOOM_D), (12, 13, GLOOM)]
    elif k == 'darkness':
        shaded_ball(a, 8, 8, 6.5, 6.5, DARK, DARK_D, DARK_D)
        late += [(5, 7, DARK_E if o else hexc('#FF4080')), (6, 7, DARK_E if o else hexc('#FF4080')),
                 (10, 7, DARK_E if o else hexc('#FF4080')), (11, 7, DARK_E if o else hexc('#FF4080'))]
        img = Image.fromarray(a)
        ImageDraw.Draw(img).arc([0, 0, 15, 15], 20 + o * 90, 120 + o * 90, fill=DARK_E)
        a = np.array(img)
    img = selout(Image.fromarray(a), 0.4)
    for x, y, c in late:
        if 0 <= x < IW and 0 <= y < IW:
            img.putpixel((x, y), c)
    return img


# ================================================================ the map of Vana'diel
MAPW, MAPH = 288, 162
DEEP, SEA, SHALLOW, FOAM = hexc('#173E86'), hexc('#1F55AA'), hexc('#3A7ED0'), hexc('#8EC2F0')
GRID = hexc('#2B62B6')
SAND_SHORE = hexc('#EEDFA4')
BIOMES = {
    'grass': (hexc('#5DB64E'), hexc('#4A9C40'), hexc('#7CCC62')),
    'plain': (hexc('#8CC45A'), hexc('#74AA48'), hexc('#A8D670')),
    'forest': (hexc('#2F8A3C'), hexc('#226A2E'), hexc('#47A850')),
    'jungle': (hexc('#1F7A40'), hexc('#155A2E'), hexc('#2E9850')),
    'snow': (hexc('#EAF2FB'), hexc('#BCCDE4'), hexc('#FFFFFF')),
    'ice': (hexc('#CDE2F6'), hexc('#9DBCE0'), hexc('#EAF4FF')),
    'desert': (hexc('#E6C27A'), hexc('#C9A055'), hexc('#F4DA9A')),
    'rock': (hexc('#A88A62'), hexc('#86684A'), hexc('#C4A67A')),
    'red': (hexc('#C8744A'), hexc('#A05A36'), hexc('#E0946A')),
    'marsh': (hexc('#4E9A7E'), hexc('#3A7A62'), hexc('#6AB898')),
    'dry': (hexc('#B2B65A'), hexc('#96984A'), hexc('#C8CC72')),
    'dark': (hexc('#6A6A8A'), hexc('#4E4E6E'), hexc('#8A8AAA')),
}

# land masses: rough outlines, made ragged by midpoint displacement
LANDS = [
    ('quon', [(22, 58), (34, 40), (46, 30), (54, 16), (70, 6), (92, 4), (110, 10), (120, 22), (118, 34), (128, 42), (136, 54), (132, 66),
              (138, 78), (136, 96), (130, 112), (118, 122), (104, 126), (88, 124), (72, 122), (56, 120), (42, 114), (30, 102), (22, 88),
              (16, 72)], 3),
    ('kuzotz', [(96, 128), (112, 126), (130, 130), (142, 140), (150, 150), (144, 158), (126, 160), (108, 156), (96, 146), (92, 136)], 2),
    ('jeuno', [(134, 50), (142, 44), (152, 46), (158, 54), (154, 62), (146, 66), (138, 62)], 1),
    ('qufim', [(138, 18), (150, 12), (164, 14), (170, 24), (162, 34), (148, 34), (140, 28)], 2),
    ('mindartia', [(156, 60), (170, 48), (188, 42), (208, 42), (224, 50), (236, 62), (242, 78), (252, 84), (250, 96), (238, 100),
                   (232, 114), (220, 128), (204, 136), (186, 138), (172, 132), (162, 120), (158, 104), (164, 90), (156, 76)], 3),
    ('elshimo', [(170, 146), (186, 142), (202, 144), (212, 152), (206, 160), (184, 161), (168, 156)], 2),
    ('elshimo2', [(216, 148), (228, 144), (238, 150), (232, 158), (218, 158)], 1),
    ('tavnazia', [(4, 74), (14, 66), (20, 70), (18, 84), (10, 92), (2, 86)], 1),
    ('ruaun', [(258, 36), (266, 32), (272, 38), (266, 44), (258, 42)], 1),
]
# biome brushes: (biome, cx, cy, rx, ry), painted in order over land only, edges broken up by noise
BRUSHES = [
    ('plain', 70, 70, 80, 70), ('grass', 190, 90, 70, 60),
    ('snow', 82, 16, 40, 14), ('ice', 74, 30, 30, 9), ('snow', 154, 22, 16, 12),
    ('forest', 42, 76, 15, 13), ('forest', 70, 50, 16, 11), ('plain', 102, 44, 16, 10),
    ('grass', 62, 92, 14, 10), ('desert', 46, 112, 13, 7), ('rock', 92, 106, 14, 10), ('rock', 114, 112, 14, 10),
    ('marsh', 116, 86, 11, 9), ('plain', 128, 64, 10, 9),
    ('desert', 122, 144, 30, 16), ('rock', 144, 152, 8, 6),
    ('dry', 176, 62, 14, 10), ('rock', 184, 86, 12, 10), ('red', 208, 96, 12, 9), ('grass', 240, 90, 10, 9),
    ('plain', 204, 120, 20, 12), ('forest', 216, 58, 16, 10),
    ('jungle', 188, 152, 22, 10), ('jungle', 226, 152, 10, 6), ('forest', 12, 78, 8, 10), ('dark', 72, 10, 12, 6),
]
# stations: key, zone id, icon x, y on the map
STATIONS = [
    ('sandoria', 230, 36, 64), ('valkurm', 103, 50, 108), ('jugner', 104, 70, 46), ('beaucedine', 111, 72, 26), ('xarcabard', 112, 94, 12),
    ('batallia', 105, 104, 40), ('lattheine', 102, 66, 88), ('bastok', 235, 118, 104), ('pashhow', 109, 114, 82),
    ('rolanberry', 110, 128, 64), ('altepa', 114, 122, 142), ('jeuno', 245, 146, 50), ('qufim', 126, 154, 22),
    ('windurst', 238, 204, 126), ('tahrongi', 117, 208, 96), ('meriphataud', 119, 184, 84), ('sauromugue', 120, 174, 60),
    ('zitah', 121, 214, 58), ('buburimu', 118, 240, 86), ('yuhtunga', 123, 186, 150), ('tavnazia', 24, 10, 78),
    ('ahturhgan', 51, 266, 18),
]
INSET = (246, 2, 286, 40)


def noise(w, h, scale, seed):
    rnd = np.random.default_rng(seed)
    gw, gh = w // scale + 2, h // scale + 2
    g = rnd.random((gh, gw))
    yy, xx = np.mgrid[0:h, 0:w] / scale
    x0, y0 = xx.astype(int), yy.astype(int)
    fx, fy = xx - x0, yy - y0
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    v = (g[y0, x0] * (1 - fx) + g[y0, x0 + 1] * fx) * (1 - fy) + (g[y0 + 1, x0] * (1 - fx) + g[y0 + 1, x0 + 1] * fx) * fy
    return v


def ragged(pts, seed, rough, rounds):
    rnd = random.Random(seed)
    for _ in range(rounds):
        out = []
        for i, p in enumerate(pts):
            q = pts[(i + 1) % len(pts)]
            out.append(p)
            mx, my = (p[0] + q[0]) / 2, (p[1] + q[1]) / 2
            dx, dy = q[0] - p[0], q[1] - p[1]
            ln = math.hypot(dx, dy) or 1
            off = (rnd.random() - 0.5) * ln * rough
            out.append((mx - dy / ln * off, my + dx / ln * off))
        pts = out
    return pts


# tiny cartographer's font, 3x5
FONT = {
    'A': ['010', '101', '111', '101', '101'], 'B': ['110', '101', '110', '101', '110'], 'D': ['110', '101', '101', '101', '110'],
    'E': ['111', '100', '110', '100', '111'], 'H': ['101', '101', '111', '101', '101'], 'I': ['111', '010', '010', '010', '111'],
    'K': ['101', '110', '100', '110', '101'], 'L': ['100', '100', '100', '100', '111'], 'M': ['101', '111', '111', '101', '101'],
    'N': ['101', '111', '111', '111', '101'], 'O': ['010', '101', '101', '101', '010'], 'Q': ['010', '101', '101', '110', '011'],
    'R': ['110', '101', '110', '101', '101'], 'S': ['011', '100', '010', '001', '110'], 'T': ['111', '010', '010', '010', '010'],
    'U': ['101', '101', '101', '101', '111'], 'V': ['101', '101', '101', '101', '010'], 'Z': ['111', '001', '010', '100', '111'],
    'G': ['011', '100', '101', '101', '011'], 'C': ['011', '100', '100', '100', '011'], "'": ['010', '010', '000', '000', '000'],
    ' ': ['000', '000', '000', '000', '000'], 'W': ['101', '101', '111', '111', '101'], 'P': ['110', '101', '110', '100', '100'],
}
LABELS = [('QUON', 40, 96, hexc('#2E5A28')), ('MINDARTIA', 166, 112, hexc('#2E5A28')), ('KUZOTZ', 108, 150, hexc('#8A6630')),
          ('ELSHIMO', 198, 155, hexc('#B6E2A8')), ("VANA'DIEL", 6, 150, hexc('#7FB0E8')), ('LI\'TELOR', 206, 66, hexc('#B6E2A8'))]


def text(img, s, x, y, col, shadow=None):
    for ch in s:
        g = FONT.get(ch, FONT[' '])
        for yy, row in enumerate(g):
            for xx, b in enumerate(row):
                if b == '1':
                    if shadow is not None:
                        img.putpixel((x + xx + 1, y + yy + 1), shadow)
                    img.putpixel((x + xx, y + yy), col)
        x += 4


def tree(img, x, y, c, cd, ch):
    for px, py, cc in ((x, y - 2, ch), (x - 1, y - 1, c), (x, y - 1, c), (x + 1, y - 1, cd), (x - 1, y, cd), (x, y, c), (x + 1, y, cd),
                       (x, y + 1, hexc('#5A3A20'))):
        if 0 <= px < MAPW and 0 <= py < MAPH:
            img.putpixel((px, py), cc)


def peak(img, x, y, snow=False):
    c, cd, ch = hexc('#9A7A56'), hexc('#6A5038'), hexc('#C8A880')
    for i in range(4):
        for dx in range(-i, i + 1):
            col = ch if dx < 0 else cd if dx > 0 else c
            if snow and i < 2:
                col = hexc('#FFFFFF') if dx <= 0 else hexc('#C8D8EC')
            img.putpixel((x + dx, y + i), col)


def landmark(img, kind, x, y):
    d = ImageDraw.Draw(img)
    if kind == 'castle':  # San d'Oria: towers and a banner
        stone, sd, roof = hexc('#E8E0D0'), hexc('#A89C88'), hexc('#3A5AC8')
        d.rectangle([x - 4, y - 2, x + 4, y + 3], fill=stone)
        d.rectangle([x - 4, y + 2, x + 4, y + 3], fill=sd)
        for tx in (x - 4, x, x + 4):
            d.rectangle([tx - 1, y - 5, tx + 1, y - 2], fill=stone)
            d.point([(tx, y - 6)], fill=roof)
            d.point([(tx + 1, y - 5)], fill=sd)
        d.point([(x, y - 8), (x + 1, y - 8), (x, y - 7)], fill=hexc('#E8323A'))
        d.rectangle([x - 1, y + 1, x + 1, y + 3], fill=hexc('#4A3A30'))
    elif kind == 'bastok':  # stacks and smoke
        m, md = hexc('#8C8C9C'), hexc('#5A5A6A')
        d.rectangle([x - 5, y - 1, x + 4, y + 3], fill=m)
        d.rectangle([x - 5, y + 2, x + 4, y + 3], fill=md)
        for sx in (x - 3, x + 1):
            d.rectangle([sx, y - 6, sx + 1, y - 1], fill=md)
            d.point([(sx, y - 6)], fill=hexc('#E8A040'))
        d.point([(x - 4, y - 8), (x - 3, y - 9), (x + 2, y - 8), (x + 1, y - 10), (x + 2, y - 11)], fill=hexc('#C8C8D0'))
    elif kind == 'windurst':  # the Star Tree and a mushroom house
        d.rectangle([x - 1, y - 2, x, y + 3], fill=hexc('#7A4A28'))
        d.ellipse([x - 5, y - 9, x + 4, y - 2], fill=hexc('#3EA848'))
        d.point([(x - 3, y - 8), (x - 2, y - 7)], fill=hexc('#7CD87A'))
        d.point([(x, y - 11)], fill=hexc('#FFE36A'))
        d.point([(x - 1, y - 10), (x + 1, y - 10), (x, y - 10), (x, y - 12)], fill=hexc('#FFF4B0'))
        d.ellipse([x + 3, y, x + 8, y + 3], fill=hexc('#E85A3A'))
        d.point([(x + 4, y + 1), (x + 6, y + 1)], fill=hexc('#FFFFFF'))
    elif kind == 'jeuno':  # the great arch and tower
        st, sd = hexc('#E0C890'), hexc('#9C8250')
        d.rectangle([x - 1, y - 9, x + 1, y + 2], fill=st)
        d.point([(x + 1, y - 9), (x + 1, y - 5)], fill=sd)
        d.point([(x, y - 10)], fill=hexc('#E8323A'))
        d.arc([x - 6, y - 4, x + 6, y + 6], 180, 360, fill=st)
        d.point([(x - 6, y + 1), (x - 6, y + 2), (x + 6, y + 1), (x + 6, y + 2)], fill=sd)
    elif kind == 'whitegate':  # domes
        d.ellipse([x - 4, y - 5, x + 2, y + 1], fill=hexc('#F0E6D0'))
        d.rectangle([x - 5, y - 1, x + 5, y + 3], fill=hexc('#F0E6D0'))
        d.point([(x - 1, y - 6), (x + 4, y - 4), (x + 4, y - 3)], fill=hexc('#E0B040'))
        d.rectangle([x + 4, y - 2, x + 4, y + 2], fill=hexc('#C8B890'))
    elif kind == 'tower':  # Delkfutt's Tower
        d.rectangle([x - 1, y - 8, x + 1, y + 2], fill=hexc('#8A8AA0'))
        d.point([(x + 1, y - 8), (x + 1, y - 4), (x + 1, y)], fill=hexc('#5A5A70'))
        d.point([(x, y - 9)], fill=hexc('#C8C8D8'))
    elif kind == 'crystal':  # Zi'Tah's great crystal
        for i in range(5):
            d.line([(x - (2 - abs(2 - i)), y - 7 + i), (x + (2 - abs(2 - i)), y - 7 + i)], fill=hexc('#A8E8FF'))
        d.point([(x - 1, y - 5), (x, y - 6)], fill=hexc('#FFFFFF'))
        d.line([(x, y - 2), (x, y + 1)], fill=hexc('#6AC8F0'))
    elif kind == 'ship':
        d.polygon([(x - 4, y), (x + 4, y), (x + 3, y + 2), (x - 3, y + 2)], fill=hexc('#7A4A28'))
        d.line([(x, y - 6), (x, y)], fill=hexc('#5A3A20'))
        d.polygon([(x + 1, y - 6), (x + 4, y - 2), (x + 1, y - 1)], fill=hexc('#F4F0E0'))


def tvmap():
    rng = random.Random(11)
    # sea: deep far from land, shallow near it
    land = Image.new('L', (MAPW, MAPH), 0)
    ld = ImageDraw.Draw(land)
    for i, (name, pts, rough) in enumerate(LANDS):
        ld.polygon(ragged(pts, 100 + i, 0.32, rough + 1), fill=255)
    lm = np.array(land) > 0
    # distance to land (in pixels, up to 6) for shallows
    dist = np.full(lm.shape, 99.0)
    ys, xs = np.nonzero(lm)
    for r in range(1, 7):
        grown = lm.copy()
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r:
                    grown |= np.roll(np.roll(lm, dy, 0), dx, 1)
        dist[(grown) & (dist == 99.0) & ~lm] = r
    img = Image.new('RGBA', (MAPW, MAPH), DEEP)
    px = img.load()
    n = noise(MAPW, MAPH, 10, 5)
    for y in range(MAPH):
        for x in range(MAPW):
            if lm[y, x]:
                continue
            dd = dist[y, x]
            t = 0.25 + 0.35 * n[y, x]
            c = DEEP if bayer(x, y) > t else SEA
            if dd <= 6:
                c = SEA if bayer(x, y) > 0.55 else SHALLOW
            if dd <= 3:
                c = SHALLOW
            if dd == 1:
                c = FOAM if bayer(x, y) > 0.6 else SHALLOW
            px[x, y] = c
    # map grid (under the land)
    for gx in range(0, MAPW, 36):
        for y in range(0, MAPH, 2):
            if not lm[y, gx] and px[gx, y] in (DEEP, SEA):
                px[gx, y] = GRID
    for gy in range(0, MAPH, 36):
        for x in range(0, MAPW, 2):
            if not lm[gy, x] and px[x, gy] in (DEEP, SEA):
                px[x, gy] = GRID
    # waves
    for _ in range(120):
        x, y = rng.randrange(2, MAPW - 4), rng.randrange(2, MAPH - 2)
        if not lm[y, x] and dist[y, x] > 4:
            px[x, y] = SHALLOW
            px[x + 1, y - 1] = SHALLOW
            px[x + 2, y] = SHALLOW
    # land biomes
    biome = np.full(lm.shape, 'plain', dtype=object)
    edge = noise(MAPW, MAPH, 4, 9)
    yy, xx = np.mgrid[0:MAPH, 0:MAPW]
    for b, cx, cy, rx, ry in BRUSHES:
        e = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
        biome[(e < 0.75 + edge * 0.5) & lm] = b
    shade = noise(MAPW, MAPH, 6, 13)
    for y in range(MAPH):
        for x in range(MAPW):
            if not lm[y, x]:
                continue
            c, cd, ch = BIOMES[biome[y, x]]
            v = shade[y, x]
            col = cd if v < 0.36 and bayer(x, y) > 0.3 else ch if v > 0.7 and bayer(x, y) > 0.5 else c
            # light from the top left: darker on south / east shores
            if y + 1 < MAPH and not lm[y + 1, x]:
                col = cd
            if x + 1 < MAPW and not lm[y, x + 1] and bayer(x, y) > 0.4:
                col = cd
            if dist[min(y + 1, MAPH - 1), x] == 99 and y > 0 and not lm[y - 1, x]:
                col = ch
            px[x, y] = col
    # sandy beaches on some shores
    for y in range(1, MAPH - 1):
        for x in range(1, MAPW - 1):
            if lm[y, x] and biome[y, x] in ('plain', 'grass', 'desert', 'jungle') and (not lm[y + 1, x] or not lm[y, x - 1]) and \
                    bayer(x * 3, y) > 0.35:
                px[x, y] = SAND_SHORE
    # trees, peaks, dunes
    for _ in range(1500):
        x, y = rng.randrange(2, MAPW - 2), rng.randrange(3, MAPH - 2)
        if not lm[y, x] or not lm[y + 1, x] or not lm[y - 2, x]:
            continue
        b = biome[y, x]
        if b in ('forest', 'jungle') and rng.random() < 0.55:
            c, cd, ch = BIOMES[b]
            tree(img, x, y, ch, cd, hexc('#9CE08A') if b == 'forest' else hexc('#6CD890'))
        elif b in ('rock', 'red') and rng.random() < 0.12:
            peak(img, x, y, snow=b == 'rock' and y < 100 and rng.random() < 0.4)
        elif b == 'snow' and rng.random() < 0.05:
            peak(img, x, y, snow=True)
        elif b == 'desert' and rng.random() < 0.05:
            px[x, y] = BIOMES['desert'][2]
            px[x + 1, y] = BIOMES['desert'][2]
            px[x + 1, y + 1] = BIOMES['desert'][1]
            px[x + 2, y + 1] = BIOMES['desert'][1]
        elif b == 'marsh' and rng.random() < 0.15:
            px[x, y] = hexc('#3A6AA0')
        elif b in ('plain', 'grass') and rng.random() < 0.05:
            px[x, y] = BIOMES[b][2]
            px[x, y - 1] = BIOMES[b][1]
    # rivers
    for pts in ([(40, 70), (48, 82), (56, 94), (58, 104), (60, 116)], [(196, 100), (202, 110), (206, 120), (208, 132)]):
        d = ImageDraw.Draw(img)
        d.line(ragged(pts, 7, 0.4, 2), fill=SHALLOW)
    # the ferry route Selbina - Mhaura (dashed)
    route = ragged([(46, 116), (80, 132), (150, 112), (200, 100), (236, 92)], 21, 0.15, 1)
    for i in range(len(route) - 1):
        (x0, y0), (x1, y1) = route[i], route[i + 1]
        steps = int(max(abs(x1 - x0), abs(y1 - y0)))
        for s in range(steps):
            x, y = int(x0 + (x1 - x0) * s / steps), int(y0 + (y1 - y0) * s / steps)
            if 0 <= x < MAPW and 0 <= y < MAPH and not lm[y, x] and (x + y) % 6 < 3:
                px[x, y] = FOAM
    # landmarks
    for kind, x, y in (('castle', 30, 76), ('bastok', 128, 116), ('windurst', 214, 132), ('jeuno', 146, 62), ('tower', 156, 34),
                       ('crystal', 226, 70), ('ship', 92, 126), ('ship', 214, 104)):
        landmark(img, kind, x, y)
    for s, x, y, c in LABELS:
        text(img, s, x, y, c)
    # inset: the Near East
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = INSET
    d.rectangle([x0, y0, x1, y1], fill=SEA)
    for yy2 in range(y0 + 1, y1):
        for xx2 in range(x0 + 1, x1):
            px[xx2, yy2] = DEEP if bayer(xx2, yy2) > 0.5 else SEA
    ins = ragged([(x0 + 4, y0 + 22), (x0 + 12, y0 + 10), (x0 + 28, y0 + 6), (x0 + 38, y0 + 14), (x0 + 38, y0 + 34), (x0 + 18, y0 + 36),
                  (x0 + 6, y0 + 30)], 77, 0.3, 3)
    d.polygon(ins, fill=BIOMES['desert'][0], outline=SAND_SHORE)
    d.polygon(ragged([(x0 + 14, y0 + 12), (x0 + 28, y0 + 10), (x0 + 32, y0 + 22), (x0 + 18, y0 + 24)], 78, 0.3, 2), fill=BIOMES['jungle'][0])
    landmark(img, 'whitegate', x0 + 12, y0 + 30)
    d.rectangle([x0, y0, x1, y1], outline=hexc('#F2E3A6'))
    d.rectangle([x0 + 1, y0 + 1, x1 - 1, y1 - 1], outline=hexc('#0E2A5C'))
    # a compass rose in the open sea
    cx, cy = 268, 64
    for i in range(-5, 6):
        px[cx + i, cy] = hexc('#F2E3A6') if abs(i) < 5 else FOAM
        px[cx, cy + i] = hexc('#F2E3A6') if abs(i) < 5 else FOAM
    for i in (-2, -1, 1, 2):
        px[cx + i, cy + i] = FOAM
        px[cx + i, cy - i] = FOAM
    px[cx, cy - 6] = hexc('#E8323A')
    text(img, 'N', cx - 1, cy - 12, hexc('#F2E3A6'))
    return img


def main():
    sheet = Image.new('RGBA', (MW * len(MOGFRAMES), MH), (0, 0, 0, 0))
    for i, f in enumerate(MOGFRAMES):
        sheet.paste(moogle(f), (i * MW, 0))
    up(sheet).save(os.path.join(OUT, 'moogle.png'), optimize=True)
    ic = Image.new('RGBA', (IW * 2, IW * 20), (0, 0, 0, 0))
    for w in range(20):
        for f in range(2):
            ic.paste(icon(w, f), (f * IW, w * IW))
    up(ic).save(os.path.join(OUT, 'icons.png'), optimize=True)
    m = tvmap()
    up(m).save(os.path.join(OUT, 'map.png'), optimize=True)
    ts = os.path.join(APP, 'src', 'weather', 'art.ts')
    with open(ts, 'w', encoding='utf-8', newline='\n') as f:
        f.write('// Made by art/make_pixel_weather.py. Every picture is drawn at 4x.\n')
        f.write('export const DOG_W = 64, DOG_H = 80, DOG_COLS = 8, DOG_ROWS = 3;\n')
        f.write('export const ICON = %d;\n' % IW)
        f.write('export const MAP_W = %d, MAP_H = %d;\n' % (MAPW, MAPH))
        f.write('export const INSET = { x0: %d, y0: %d, x1: %d, y1: %d };\n' % INSET)
        f.write('export const STATIONS: { key: string; zone: number; x: number; y: number }[] = [\n')
        for k, z, x, y in STATIONS:
            f.write("  { key: '%s', zone: %d, x: %d, y: %d },\n" % (k, z, x, y))
        f.write('];\n')
        f.write("export const PICS = {\n  presenter: require('../../assets/weather/newsdog.png'),\n"
                "  icons: require('../../assets/weather/icons.png'),\n  map: require('../../assets/weather/map.png'),\n};\n")
    if '--preview' in sys.argv:
        p = sys.argv[sys.argv.index('--preview') + 1]
        pv = Image.new('RGBA', (max(sheet.width, m.width) * 4, (MH + MAPH + IW * 2 + 20) * 4), (30, 28, 44, 255))
        pv.paste(up(m), (0, 0))
        pv.alpha_composite(up(sheet), (0, (MAPH + 6) * 4))
        strip = Image.new('RGBA', (IW * 20 + 40, IW * 2 + 4), (0, 0, 0, 0))
        for w in range(20):
            for fr in range(2):
                strip.paste(icon(w, fr), (w * (IW + 2), fr * (IW + 2)))
        pv.alpha_composite(up(strip), (0, (MAPH + MH + 10) * 4))
        pv.save(p)
    print('weather art written')


if __name__ == '__main__':
    main()
