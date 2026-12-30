"""Original artwork shown on the pen display: Malagasy highlands at dusk with baobabs, inside a minimal paint-app frame."""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
W, H = 1920, 1080
rng = np.random.default_rng(3)
top, bot = np.array([14, 40, 38.]), np.array([214, 222, 160.])
t = np.linspace(0, 1, H)[:, None, None] ** 1.5
im = Image.fromarray(np.broadcast_to(top*(1-t)+bot*t, (H, W, 3)).astype("uint8").copy())
g = Image.new("RGB", (W, H)); ImageDraw.Draw(g).ellipse([1130, 250, 1470, 590], fill=(150, 160, 90)); g = g.filter(ImageFilter.GaussianBlur(90))
im = Image.fromarray(np.clip(np.asarray(im).astype(int) + np.asarray(g), 0, 255).astype("uint8"))
d = ImageDraw.Draw(im); d.ellipse([1190, 310, 1410, 530], fill=(246, 244, 214))
x = np.arange(0, W+8, 8)
def hill(base, amp, seed, col):
    r = np.random.default_rng(seed); y = base + sum(amp/(k+1)*np.sin(x/W*np.pi*2*(k+1)*r.uniform(.5, 1.1)+r.uniform(0, 6)) for k in range(4))
    d.polygon([(0, H)] + list(zip(x.tolist(), y.tolist())) + [(W, H)], fill=col); return lambda q: float(np.interp(q, x, y))
hill(640, 60, 1, (112, 150, 104)); hill(740, 55, 2, (66, 112, 82)); f3 = hill(850, 40, 5, (32, 72, 58))
def baobab(cx, by, s, c):
    d.polygon([(cx-26*s, by+20), (cx-20*s, by-170*s), (cx-30*s, by-215*s), (cx+30*s, by-215*s), (cx+20*s, by-170*s), (cx+26*s, by+20)], fill=c)
    for a in np.linspace(-72, 72, 9):
        ex, ey = cx+np.sin(np.radians(a))*105*s, by-205*s-np.cos(np.radians(a))*62*s
        d.line([(cx+a*.25*s, by-205*s), (ex, ey)], fill=c, width=max(3, int(8*s)))
        d.ellipse([ex-34*s, ey-15*s, ex+34*s, ey+13*s], fill=c)
for cx, s in ((520, 1.75), (840, 1.05), (1560, 1.4), (1090, .7)): baobab(cx, f3(cx)+8, s, (14, 38, 34))
hill(985, 28, 9, (10, 28, 26))
# app frame
d.rectangle([0, 0, W, 46], fill=(27, 28, 27)); d.rectangle([0, 46, 66, H], fill=(27, 28, 27)); d.rectangle([W-250, 46, W, H], fill=(27, 28, 27))
for i in range(5): d.rounded_rectangle([90+i*92, 18, 90+i*92+54, 28], 5, fill=(120, 122, 118))
for i in range(11): d.rounded_rectangle([19, 74+i*58, 47, 102+i*58], 7, fill=(217, 255, 63) if i == 1 else (92, 94, 90))
cols = [(14, 38, 34), (32, 72, 58), (66, 112, 82), (112, 150, 104), (214, 222, 160), (246, 244, 214), (217, 255, 63), (240, 240, 235)]
for i, c in enumerate(cols): d.rounded_rectangle([W-226+(i%4)*52, 76+(i//4)*52, W-226+(i%4)*52+42, 118+(i//4)*52], 6, fill=c)
for i in range(6):
    y = 230+i*92; d.rounded_rectangle([W-232, y, W-18, y+78], 8, fill=(58, 66, 52) if i == 2 else (40, 42, 40)); d.rounded_rectangle([W-222, y+10, W-134, y+68], 5, fill=cols[i]); d.rounded_rectangle([W-118, y+33, W-50, y+44], 5, fill=(130, 132, 128))
im.save(sys.argv[1])
