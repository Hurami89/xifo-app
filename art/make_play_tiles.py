"""The Play tab's game tiles (app 2.0, 2026-12-09): assets/art/tile_<game>.png, 360 x 240, drawn here (original art).

    python art/make_play_tiles.py

Each tile: a soft two-colour background and one simple picture for the game. The game's name is written by the app,
not into the picture, so the looks can colour it."""
import math
import os

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'assets', 'art')
W, H, OVER = 360, 240, 3


def base(top, bottom):
    im = Image.new('RGBA', (W * OVER, H * OVER))
    d = ImageDraw.Draw(im)
    for y in range(H * OVER):
        t = y / (H * OVER - 1)
        d.line([(0, y), (W * OVER, y)], fill=tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3)) + (255,))
    glow = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([W * OVER * 0.45, -H * OVER * 0.3, W * OVER * 1.25, H * OVER * 0.9], fill=(255, 255, 255, 38))
    return Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(40)))


def S(v):
    return v * OVER


def shadowed(im, draw_fn):
    sh = Image.new('RGBA', im.size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(sh), (0, 0, 0, 110), dx=S(4), dy=S(6))
    im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(S(5))))
    top = Image.new('RGBA', im.size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(top), None)
    return Image.alpha_composite(im, top)


def fish():
    im = base((22, 70, 120), (10, 30, 64))
    d = ImageDraw.Draw(im)
    for i in range(5):                                   # ripples
        y = S(170 + i * 12)
        d.arc([S(40 + i * 10), y - S(10), S(320 - i * 10), y + S(10)], 200, 340, fill=(120, 190, 240, 90), width=S(2))

    def pic(d, col, dx=0, dy=0):
        c = col or (240, 200, 90, 255)
        d.line([(S(70) + dx, S(200) + dy), (S(190) + dx, S(40) + dy)], fill=col or (150, 100, 60, 255), width=S(6))     # rod
        d.line([(S(190) + dx, S(40) + dy), (S(232) + dx, S(150) + dy)], fill=col or (230, 230, 230, 255), width=S(2))   # line
        d.ellipse([S(205) + dx, S(130) + dy, S(295) + dx, S(178) + dy], fill=c)                                       # fish
        d.polygon([(S(290) + dx, S(154) + dy), (S(322) + dx, S(132) + dy), (S(322) + dx, S(176) + dy)], fill=c)
        if not col:
            d.ellipse([S(220), S(145), S(230), S(155)], fill=(20, 30, 50, 255))
    return shadowed(im, pic)


def craft():
    im = base((96, 40, 120), (34, 14, 54))

    def pic(d, col, dx=0, dy=0):
        pts = [(S(150), S(30)), (S(200), S(100)), (S(150), S(210)), (S(100), S(100))]
        d.polygon([(x + dx, y + dy) for x, y in pts], fill=col or (140, 230, 255, 255))                                # crystal
        if not col:
            d.polygon([(S(150), S(30)), (S(200), S(100)), (S(150), S(110))], fill=(200, 250, 255, 255))
            d.polygon([(S(100), S(100)), (S(150), S(110)), (S(150), S(210))], fill=(90, 170, 220, 255))
        d.line([(S(215) + dx, S(205) + dy), (S(290) + dx, S(90) + dy)], fill=col or (160, 110, 70, 255), width=S(10))  # hammer
        d.rounded_rectangle([S(255) + dx, S(62) + dy, S(330) + dx, S(100) + dy], radius=S(6), fill=col or (200, 200, 210, 255))
    return shadowed(im, pic)


def vent():
    im = base((140, 90, 40), (60, 34, 14))

    def pic(d, col, dx=0, dy=0):
        d.rounded_rectangle([S(60) + dx, S(50) + dy, S(300) + dx, S(200) + dy], radius=S(10), fill=col or (236, 214, 160, 255))   # map
        if not col:
            d.line([(S(90), S(170)), (S(140), S(120)), (S(190), S(150)), (S(250), S(90))], fill=(150, 70, 50, 255), width=S(4))
            d.line([(S(240), S(80)), (S(260), S(100))], fill=(190, 40, 40, 255), width=S(6))
            d.line([(S(260), S(80)), (S(240), S(100))], fill=(190, 40, 40, 255), width=S(6))
        d.line([(S(280) + dx, S(30) + dy), (S(280) + dx, S(120) + dy)], fill=col or (90, 60, 40, 255), width=S(5))       # flag
        d.polygon([(S(282) + dx, S(30) + dy), (S(330) + dx, S(46) + dy), (S(282) + dx, S(62) + dy)], fill=col or (220, 60, 60, 255))
    return shadowed(im, pic)


def cards():
    im = base((30, 100, 80), (10, 44, 36))
    shadow = Image.new('RGBA', im.size, (0, 0, 0, 0))
    for k, (a, colr) in enumerate(((-18, (220, 90, 90)), (0, (240, 220, 140)), (18, (110, 160, 240)))):
        card = Image.new('RGBA', (S(100), S(140)), (0, 0, 0, 0))
        cd = ImageDraw.Draw(card)
        cd.rounded_rectangle([0, 0, S(100) - 1, S(140) - 1], radius=S(10), fill=(250, 246, 236, 255), outline=(60, 50, 40, 255), width=S(3))
        cd.rounded_rectangle([S(12), S(12), S(88), S(128)], radius=S(6), fill=colr + (255,))
        for ax, ay in ((50, 18), (50, 122), (18, 70), (82, 70)):           # the arrows of a Tetra Master card
            cd.ellipse([S(ax - 5), S(ay - 5), S(ax + 5), S(ay + 5)], fill=(255, 255, 255, 230))
        r = card.rotate(-a, expand=True, resample=Image.BICUBIC)
        x, y = S(180) - r.width // 2 + S(k * 6 - 6), S(120) - r.height // 2
        sh = Image.new('RGBA', r.size, (0, 0, 0, 0))
        sh.putalpha(r.getchannel('A').point(lambda v: v * 110 // 255))
        shadow.paste(sh, (x + S(5), y + S(7)), sh)
        im = Image.alpha_composite(im, shadow.filter(ImageFilter.GaussianBlur(S(4))))
        shadow = Image.new('RGBA', im.size, (0, 0, 0, 0))
        im.paste(r, (x, y), r)
    return im


def crystalboy():
    im = base((60, 60, 70), (20, 20, 28))

    def pic(d, col, dx=0, dy=0):
        d.rounded_rectangle([S(120) + dx, S(18) + dy, S(240) + dx, S(222) + dy], radius=S(14), fill=col or (126, 74, 196, 255))   # body
        if not col:
            d.rounded_rectangle([S(132), S(32), S(228), S(112)], radius=S(6), fill=(40, 40, 52, 255))
            d.rectangle([S(144), S(42), S(216), S(102)], fill=(150, 190, 90, 255))                                                # screen
            d.rectangle([S(146), S(134), S(158), S(170)], fill=(30, 30, 40, 255))                                                  # d-pad
            d.rectangle([S(134), S(146), S(170), S(158)], fill=(30, 30, 40, 255))
            d.ellipse([S(196), S(128), S(216), S(148)], fill=(210, 60, 90, 255))                                                  # A B
            d.ellipse([S(178), S(148), S(198), S(168)], fill=(210, 60, 90, 255))
            d.polygon([(S(180), S(190)), (S(188), S(200)), (S(180), S(210)), (S(172), S(200))], fill=(150, 230, 255, 255))        # the crystal
    return shadowed(im, pic)


def weather():
    im = base((70, 150, 220), (30, 80, 150))

    def pic(d, col, dx=0, dy=0):
        c = col or (255, 210, 80, 255)
        cx, cy = S(140) + dx, S(100) + dy
        for k in range(10):
            a = math.radians(k * 36)
            d.line([(cx + S(48) * math.cos(a), cy + S(48) * math.sin(a)), (cx + S(66) * math.cos(a), cy + S(66) * math.sin(a))], fill=c, width=S(6))
        d.ellipse([cx - S(38), cy - S(38), cx + S(38), cy + S(38)], fill=c)                                                     # sun
        w = col or (245, 248, 255, 255)
        for x0, y0, r in ((175, 140, 34), (215, 122, 44), (258, 142, 32)):
            d.ellipse([S(x0 - r) + dx, S(y0 - r) + dy, S(x0 + r) + dx, S(y0 + r) + dy], fill=w)                                  # cloud
        d.rounded_rectangle([S(150) + dx, S(140) + dy, S(290) + dx, S(176) + dy], radius=S(18), fill=w)
    return shadowed(im, pic)


TILES = {'fish': fish, 'craft': craft, 'vent': vent, 'tm': cards, 'cb': crystalboy, 'wx': weather}


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, draw in TILES.items():
        draw().resize((W, H), Image.LANCZOS).convert('RGB').save(os.path.join(OUT, 'tile_%s.jpg' % name), quality=88)
    print('%d tiles in %s' % (len(TILES), OUT))


if __name__ == '__main__':
    main()
