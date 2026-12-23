"""Craftzilla's pixel art: Biscuit the crafter, the crystals and the workshop.

    python art/make_pixel_craft.py [--preview FILE] [--addon FOLDER]

Biscuit is the pitbull from the Weather add-on (the kit's dev/weather/make_newsdog.py: same head, same colours), here in
a crafter's apron, his paws cupped round a crystal. The crystal itself is its own sheet (8 elements + white-hot, two
shimmer frames each) so the screen can change its colour while he works. All original art, drawn at 1x, saved 4x.

Legacy dog poses are preview only. Build shipping poses with node art/make_biscuit.cjs --kit PATH.
        assets/craft/crystal.png    2 frames x 9 colours of 16x24
        assets/craft/workshop.png   160x120
With --addon FOLDER the two scenery and crystal pictures are also written there on power-of-two canvases (for the game's add-on)."""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "assets", "craft")
UP = 4
W, H = 64, 80
FRAMES = ["hold0", "hold1", "work0", "work1", "wow", "cheer", "oops"]
CW, CH = 16, 24
ELEMENTS = ["#FF5A3C", "#8FE3FF", "#6FE06A", "#E0B050", "#C77DFF", "#4C8DFF", "#FFF6C8", "#7A5CC8", "#FFFFFF"]
SW, SH = 160, 120


def hexc(s, a=255):
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)


def ell(w, h, cx, cy, rx, ry):
    yy, xx = np.mgrid[0:h, 0:w]
    return ((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1


def ball(a, cx, cy, rx, ry, base, shade, deep=None, hi=None):
    m = ell(W, H, cx, cy, rx, ry)
    a[m] = base
    a[m & ~ell(W, H, cx, cy - ry * 0.22, rx * 0.97, ry * 0.95)] = shade
    if deep is not None:
        a[m & ~ell(W, H, cx, cy - ry * 0.12, rx * 0.99, ry * 1.0)] = deep
    if hi is not None:
        a[ell(W, H, cx - rx * 0.4, cy - ry * 0.45, max(1.2, rx * 0.22), max(1.0, ry * 0.16))] = hi
    return m


def selout(img, k=0.42):
    a = np.array(img)
    op = a[:, :, 3] > 0
    out = a.copy()
    h, w = op.shape
    for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
        src = np.zeros_like(op)
        nb = np.zeros_like(a)
        ys, yd = slice(max(dy, 0), h + min(dy, 0)), slice(max(-dy, 0), h + min(-dy, 0))
        xs, xd = slice(max(dx, 0), w + min(dx, 0)), slice(max(-dx, 0), w + min(-dx, 0))
        src[yd, xd] = op[ys, xs]
        nb[yd, xd] = a[ys, xs]
        take = src & ~op & (out[:, :, 3] == 0)
        out[take, :3] = (nb[take, :3] * k).astype(np.uint8)
        out[take, 3] = 255
    return Image.fromarray(out)


# Biscuit's own colours (make_newsdog.py)
FUR, FUR_S, FUR_D, FUR_H = hexc("#E0A468"), hexc("#C2834C"), hexc("#9E6436"), hexc("#F2C48E")
CREAM, CREAM_S = hexc("#FBEEDA"), hexc("#E6CFAE")
EAR, EAR_IN = hexc("#B2723E"), hexc("#E8988C")
NOSE, NOSE_H = hexc("#3A2A30"), hexc("#8A7078")
EYE, EYE_H = hexc("#2A1A22"), hexc("#FFFFFF")
TONGUE, TONGUE_D = hexc("#FF7A90"), hexc("#D24A64")
MOUTH = hexc("#5A2A32")
BLUSH = hexc("#FF9AAA")
HEART = hexc("#FF6A8A")
# the crafter's outfit: a white shirt under a purple apron with gold trim
SHIRT, SHIRT_S = hexc("#FFFFFF"), hexc("#D6DCEC")
APRON, APRON_S, APRON_H = hexc("#7B55C7"), hexc("#5A3A9E"), hexc("#A98BE6")
GOLD, GOLD_D = hexc("#FFD24A"), hexc("#B8861E")
SWEAT = hexc("#8FD8FF")


def dog(frame):
    a = np.zeros((H, W, 4), np.uint8)
    sq = {"hold0": 0, "hold1": 1, "work0": 0, "work1": 1, "wow": 0, "cheer": -1, "oops": 1}[frame]
    hop = -2 if frame == "cheer" else 0
    wag = {"hold0": -1, "hold1": 1, "work0": -1, "work1": 1, "wow": 2, "cheer": 2, "oops": 0}[frame]
    holding = frame in ("hold0", "hold1", "work0", "work1", "wow")
    cx = 32
    body_cy = 64 + hop + sq * 0.5
    head_cy = 36 + hop + sq + (1 if frame == "oops" else 0)

    img = Image.fromarray(a)
    d = ImageDraw.Draw(img)
    tx, ty = cx + 15, int(body_cy) + 4
    if frame == "oops":                                                         # the tail hangs
        d.line([(tx, ty), (tx + 5, ty + 2), (tx + 7, ty + 6)], fill=FUR_S, width=3)
    else:
        d.line([(tx, ty), (tx + 5, ty - 3), (tx + 8 + wag, ty - 8), (tx + 9 + wag * 2, ty - 13)], fill=FUR_S, width=3)
    a = np.array(img)
    for fx in (cx - 10, cx + 10):
        ball(a, fx, 76, 6, 3.5, FUR, FUR_S, FUR_D)
        a[ell(W, H, fx, 76.5, 4, 2) & ell(W, H, fx, 78, 5, 2)] = CREAM_S
    # the shirt, then the apron over it: a bib and a skirt, a neck strap, a pocket with a gold stud
    body = ball(a, cx, body_cy, 16 + sq * 0.5, 12.5 - sq * 0.5, SHIRT, SHIRT_S)
    yy, xx = np.mgrid[0:H, 0:W]
    top = int(body_cy - 12 + sq * 0.5)
    bib = body & (np.abs(xx + 0.5 - cx) <= 7 + (yy - top) * 0.45) & (yy >= top + 2)
    a[bib] = APRON
    a[bib & (xx + 0.5 - cx > 4 + (yy - top) * 0.3)] = APRON_S
    a[bib & (yy >= body_cy + 8)] = APRON_S
    a[bib & (np.abs(xx + 0.5 - cx + 3) <= 0.6) & (yy <= top + 6)] = APRON_H
    img = Image.fromarray(a)
    d = ImageDraw.Draw(img)
    d.line([(cx - 6, top + 2), (cx - 3, top - 1)], fill=APRON_S)
    d.line([(cx + 6, top + 2), (cx + 3, top - 1)], fill=APRON_S)
    d.line([(cx - 7, top + 2), (cx + 7, top + 2)], fill=GOLD)
    if not holding:
        d.rectangle([cx - 4, int(body_cy) + 1, cx + 4, int(body_cy) + 6], outline=APRON_S, fill=APRON_H)
        d.point([(cx, int(body_cy) + 3)], fill=GOLD)
    a = np.array(img)
    by = int(body_cy)
    if holding:                                                                 # both paws cupped round the crystal
        for sx in (-1, 1):
            ball(a, cx + sx * 11, by + 3, 5, 5.5, FUR, FUR_S, FUR_D)
    elif frame == "oops":
        for sx in (-1, 1):
            ball(a, cx + sx * 14, by + 4, 5, 5.5, FUR, FUR_S, FUR_D)
    ball(a, cx, head_cy, 24 + sq * 0.3, 16.5 - sq * 0.4, FUR, FUR_S, FUR_D, FUR_H)
    for sx in (-1, 1):
        ball(a, cx + sx * 14, head_cy + 7, 9.5, 7, FUR, FUR_S, None)
    a[ell(W, H, cx, head_cy - 9, 2.6, 7)] = CREAM
    ball(a, cx, head_cy + 8, 12.5, 8, CREAM, CREAM_S, None)
    a[ell(W, H, cx, head_cy - 2, 3.4, 4)] = CREAM
    img = Image.fromarray(a)
    d = ImageDraw.Draw(img)
    for sx in (-1, 1):
        ex = cx + sx * 17
        ey = int(head_cy - 12)
        flop = {"hold1": 1, "work1": 1, "oops": 4, "wow": -1}.get(frame, 0)
        d.polygon([(ex - sx * 5, ey - 1), (ex + sx * 1, ey - 5), (ex + sx * 7, ey - 2), (ex + sx * 9, ey + 3 + flop),
                   (ex + sx * 6, ey + 5 + flop), (ex + sx * 1, ey + 2)], fill=EAR)
        d.polygon([(ex + sx * 1, ey - 3), (ex + sx * 6, ey - 1), (ex + sx * 5, ey + 1), (ex + sx * 1, ey)], fill=EAR_IN)
    if frame == "cheer":
        for sx in (-1, 1):
            d.polygon([(cx + sx * 12, by - 4), (cx + sx * 20, by - 18), (cx + sx * 24, by - 16), (cx + sx * 16, by - 2)], fill=FUR)
            d.ellipse([cx + sx * 22 - 4, by - 23, cx + sx * 22 + 4, by - 15], fill=FUR)
    img = selout(img)
    d = ImageDraw.Draw(img)

    # face
    ey = int(head_cy + 1)
    for ex in (cx - 9, cx + 9):
        if frame == "cheer":
            d.line([(ex - 3, ey + 1), (ex - 2, ey - 1), (ex - 1, ey - 2), (ex + 1, ey - 2), (ex + 2, ey - 1), (ex + 3, ey + 1)], fill=EYE)
        elif frame in ("work0", "work1"):                                       # eyes narrowed on the job, a brow above
            d.line([(ex - 3, ey), (ex + 3, ey)], fill=EYE)
            d.line([(ex - 2, ey + 1), (ex + 2, ey + 1)], fill=EYE)
            s = 1 if ex < cx else -1
            d.line([(ex - 3 * s, ey - 4), (ex + 3 * s, ey - 3)], fill=FUR_D)
        elif frame == "oops":
            d.line([(ex - 3, ey - 1), (ex - 2, ey + 1), (ex - 1, ey + 2), (ex + 1, ey + 2), (ex + 2, ey + 1), (ex + 3, ey - 1)], fill=EYE)
        elif frame == "wow":                                                    # big shining eyes
            d.ellipse([ex - 4, ey - 4, ex + 4, ey + 4], fill=EYE)
            d.rectangle([ex - 2, ey - 3, ex - 1, ey - 2], fill=EYE_H)
            d.point([(ex + 1, ey + 1), (ex + 2, ey + 2), (ex - 2, ey + 2)], fill=EYE_H)
        else:                                                                   # looking down at the crystal
            d.ellipse([ex - 3, ey - 3, ex + 3, ey + 3], fill=EYE)
            d.point([(ex - 1, ey), (ex - 2, ey + 1), (ex - 1, ey + 1)], fill=EYE_H)
            d.point([(ex + 1, ey + 2)], fill=hexc("#6A5A70"))
    for bx in (cx - 16, cx + 13):
        d.ellipse([bx, ey + 4, bx + 3, ey + 6], fill=BLUSH)
    ny = ey + 4
    d.ellipse([cx - 4, ny - 1, cx + 4, ny + 4], fill=NOSE)
    d.point([(cx - 2, ny), (cx - 1, ny)], fill=NOSE_H)
    d.line([(cx, ny + 4), (cx, ny + 6)], fill=MOUTH)
    my = ny + 6
    if frame == "cheer":
        d.polygon([(cx - 6, my), (cx + 6, my), (cx + 4, my + 4), (cx - 4, my + 4)], fill=MOUTH)
        d.ellipse([cx - 3, my + 1, cx + 3, my + 6], fill=TONGUE)
        d.line([(cx, my + 2), (cx, my + 5)], fill=TONGUE_D)
    elif frame == "wow":
        d.ellipse([cx - 3, my - 1, cx + 3, my + 4], fill=MOUTH)
        d.ellipse([cx - 2, my + 1, cx + 2, my + 4], fill=TONGUE)
    elif frame == "oops":
        d.line([(cx - 5, my + 2), (cx - 3, my), (cx - 1, my + 1), (cx + 1, my), (cx + 3, my + 1), (cx + 5, my + 2)], fill=MOUTH)
    elif frame in ("work0", "work1"):                                           # the tongue out to one side, hard at work
        d.line([(cx - 6, my - 1), (cx - 4, my + 1), (cx - 1, my + 1), (cx, my)], fill=MOUTH)
        d.line([(cx, my), (cx + 1, my + 1), (cx + 4, my + 1), (cx + 6, my - 1)], fill=MOUTH)
        tx = cx + (4 if frame == "work0" else 5)
        d.ellipse([tx - 1, my, tx + 3, my + 4], fill=TONGUE)
        d.point([(tx + 1, my + 2)], fill=TONGUE_D)
    else:
        d.line([(cx - 6, my - 1), (cx - 4, my + 1), (cx - 1, my + 1), (cx, my)], fill=MOUTH)
        d.line([(cx, my), (cx + 1, my + 1), (cx + 4, my + 1), (cx + 6, my - 1)], fill=MOUTH)
        d.ellipse([cx + 1, my + 1, cx + 4, my + 4], fill=TONGUE)
    if frame == "cheer":
        for hx, hy in ((6, 14), (54, 10), (58, 24)):
            for px, py in ((0, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (2, 1), (3, 1), (0, 2), (1, 2), (2, 2), (1, 3)):
                img.putpixel((hx + px, hy + py), HEART)
    if frame == "oops":
        for px, py in ((0, 0), (-1, 1), (0, 1), (1, 1), (-1, 2), (0, 2), (1, 2), (0, 3)):
            img.putpixel((cx + 22 + px, int(head_cy) - 12 + py), SWEAT)
    return img


def mix(c, other, t):
    return tuple(int(round(c[i] * (1 - t) + other[i] * t)) for i in range(3)) + (255,)


def crystal(color, frame):
    """A six-sided crystal: light left face, dark right face, a bright core line and a glint that moves."""
    base = hexc(color)
    white, black = (255, 255, 255, 255), (20, 14, 40, 255)
    light, dark, deep = mix(base, white, 0.45), mix(base, black, 0.28), mix(base, black, 0.5)
    img = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = 8
    outline = [(cx, 1), (cx + 5, 7), (cx + 5, 16), (cx, 22), (cx - 5, 16), (cx - 5, 7)]
    d.polygon(outline, fill=base)
    d.polygon([(cx, 1), (cx - 5, 7), (cx - 5, 16), (cx, 22), (cx - 2, 16), (cx - 2, 7)], fill=light)
    d.polygon([(cx, 1), (cx + 5, 7), (cx + 5, 16), (cx, 22), (cx + 2, 16), (cx + 2, 7)], fill=dark)
    d.line([(cx - 2, 7), (cx + 2, 7)], fill=mix(base, white, 0.2))
    d.line([(cx - 2, 16), (cx + 2, 16)], fill=dark)
    d.line([(cx - 5, 7), (cx, 1), (cx + 5, 7)], fill=mix(base, white, 0.65))
    gy = 5 if frame == 0 else 9
    d.line([(cx - 3, gy), (cx - 3, gy + 4)], fill=white)
    d.point([(cx - 1, gy - 1 if frame == 0 else gy + 6)], fill=white)
    img = selout(img, 0.5)
    a = np.array(img)
    edge = (a[:, :, 3] > 0) & (np.array(Image.new("L", (CW, CH), 0)) == 0)
    del edge
    return Image.fromarray(a), deep


def workshop():
    """A cosy workshop: plank wall, a shelf of jars and ingots, tools on pegs, a window, a workbench edge and a rug."""
    img = Image.new("RGBA", (SW, SH), hexc("#4A382C"))
    d = ImageDraw.Draw(img)
    rng = np.random.RandomState(7)
    for x in range(0, SW, 16):                                                  # wall planks
        d.rectangle([x, 0, x + 15, 91], fill=hexc("#5B4636") if (x // 16) % 2 else hexc("#574232"))
        d.line([(x, 0), (x, 91)], fill=hexc("#3E2E24"))
        for _ in range(3):
            kx, ky = x + rng.randint(3, 13), rng.randint(4, 88)
            d.line([(kx, ky), (kx, ky + rng.randint(2, 6))], fill=hexc("#4E3B2E"))
    d.rectangle([0, 92, SW, SH], fill=hexc("#7A5A3C"))                           # floor
    for y in range(92, SH, 7):
        d.line([(0, y), (SW, y)], fill=hexc("#5E4430"))
        for x in range(rng.randint(0, 20), SW, 37):
            d.line([(x, y), (x, y + 6)], fill=hexc("#674B33"))
    d.rectangle([0, 89, SW, 91], fill=hexc("#33261E"))                           # skirting
    # the window, with a bit of sky and a hill
    d.rectangle([114, 16, 148, 52], fill=hexc("#2E2118"))
    pane = Image.new("RGBA", (31, 33), hexc("#8FCBFF"))                          # (its own picture, so the hills stay inside)
    pd = ImageDraw.Draw(pane)
    pd.rectangle([0, 0, 30, 12], fill=hexc("#6FB4F2"))
    pd.ellipse([-6, 21, 20, 44], fill=hexc("#5FA85A"))
    pd.ellipse([12, 24, 40, 46], fill=hexc("#4C9050"))
    pd.ellipse([20, 3, 26, 9], fill=hexc("#FFF2B0"))
    img.paste(pane, (116, 18))
    d.rectangle([116, 51, 146, 52], fill=hexc("#2E2118"))
    d.line([(131, 18), (131, 50)], fill=hexc("#2E2118"))
    d.line([(116, 34), (146, 34)], fill=hexc("#2E2118"))
    d.rectangle([112, 52, 150, 54], fill=hexc("#6B5040"))
    # the shelf: jars and a stack of ingots
    d.rectangle([10, 40, 58, 42], fill=hexc("#8A6848"))
    d.line([(10, 43), (58, 43)], fill=hexc("#33261E"))
    for x, c in ((14, "#E86A6A"), (24, "#6AC8E8"), (34, "#8AD86A")):
        d.rectangle([x, 31, x + 6, 39], fill=hexc(c))
        d.rectangle([x + 1, 29, x + 5, 30], fill=hexc("#D8C8A8"))
        d.line([(x + 1, 32), (x + 1, 37)], fill=(255, 255, 255, 150))
    for i, (x, y) in enumerate(((44, 36), (51, 36), (47, 32))):
        d.rectangle([x, y, x + 6, y + 3], fill=hexc("#C8CCD8") if i < 2 else hexc("#E8C860"))
        d.line([(x, y), (x + 6, y)], fill=(255, 255, 255, 255))
    # tools on pegs: a hammer and a saw
    d.line([(74, 22), (74, 36)], fill=hexc("#A8723E"))
    d.rectangle([71, 20, 78, 23], fill=hexc("#9AA0B0"))
    d.polygon([(86, 22), (100, 22), (100, 28), (86, 25)], fill=hexc("#B8BEC8"))
    d.rectangle([84, 20, 88, 27], fill=hexc("#A8723E"))
    # a lantern
    d.line([(24, 0), (24, 8)], fill=hexc("#2E2118"))
    d.rectangle([21, 8, 27, 15], fill=hexc("#FFD86A"))
    d.rectangle([20, 7, 28, 8], fill=hexc("#2E2118"))
    d.rectangle([20, 15, 28, 16], fill=hexc("#2E2118"))
    # the rug Biscuit stands on
    d.ellipse([42, 100, 118, 118], fill=hexc("#5A3A9E"))
    d.ellipse([46, 102, 114, 116], fill=hexc("#7B55C7"))
    d.ellipse([58, 105, 102, 113], outline=hexc("#FFD24A"))
    return img


def pot(n):
    p = 1
    while p < n:
        p *= 2
    return p


def sheets():
    dogs = Image.new("RGBA", (W * len(FRAMES), H), (0, 0, 0, 0))
    for i, f in enumerate(FRAMES):
        dogs.paste(dog(f), (i * W, 0))
    cr = Image.new("RGBA", (CW * 2, CH * len(ELEMENTS)), (0, 0, 0, 0))
    for row, color in enumerate(ELEMENTS):
        for frame in (0, 1):
            cr.paste(crystal(color, frame)[0], (frame * CW, row * CH))
    return {"biscuit": dogs, "crystal": cr, "workshop": workshop()}


def main(argv):
    made = sheets()
    os.makedirs(OUT, exist_ok=True)
    for name, sheet in made.items():
        if name == "biscuit":  # The shared motion compiler owns the shipping atlas.
            continue
        sheet.resize((sheet.width * UP, sheet.height * UP), Image.NEAREST).save(os.path.join(OUT, name + ".png"), optimize=True)
    if "--addon" in argv:
        folder = argv[argv.index("--addon") + 1]
        os.makedirs(folder, exist_ok=True)
        for name, sheet in made.items():
            if name == "biscuit":  # The shared motion compiler owns the shipping atlas.
                continue
            big = sheet.resize((sheet.width * UP, sheet.height * UP), Image.NEAREST)
            canvas = Image.new("RGBA", (pot(big.width), pot(big.height)), (0, 0, 0, 0))
            canvas.paste(big, (0, 0))
            canvas.save(os.path.join(folder, name + ".png"), optimize=True)
    if "--preview" in argv:
        p = argv[argv.index("--preview") + 1]
        scene = made["workshop"].copy()
        scene.alpha_composite(made["biscuit"].crop((0, 0, W, H)), (48, 34))
        scene.alpha_composite(made["crystal"].crop((0, 0, CW, CH)), (48 + 24, 34 + 50))
        top = Image.new("RGBA", (W * len(FRAMES), H + CH * 2 + 8), (30, 60, 140, 255))
        top.alpha_composite(made["biscuit"], (0, 0))
        strip = Image.new("RGBA", (CW * len(ELEMENTS), CH * 2), (0, 0, 0, 0))
        for i in range(len(ELEMENTS)):
            strip.alpha_composite(made["crystal"].crop((0, i * CH, CW * 2, (i + 1) * CH)).crop((0, 0, CW, CH)), (i * CW, 0))
            strip.alpha_composite(made["crystal"].crop((CW, i * CH, CW * 2, (i + 1) * CH)), (i * CW, CH))
        top.alpha_composite(strip, (4, H + 4))
        out = Image.new("RGBA", (max(top.width, SW) * 3, (top.height + SH) * 3), (20, 20, 30, 255))
        out.alpha_composite(top.resize((top.width * 3, top.height * 3), Image.NEAREST), (0, 0))
        out.alpha_composite(scene.resize((SW * 3, SH * 3), Image.NEAREST), (0, top.height * 3))
        out.save(p)
    print("craft art: %d Biscuit frames of %dx%d, %d crystals, workshop %dx%d" % (len(FRAMES), W, H, len(ELEMENTS), SW, SH))


if __name__ == "__main__":
    main(sys.argv)
