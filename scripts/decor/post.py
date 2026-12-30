"""Turns the raw renders into the web assets: pot shadow, shared crop for the plant layers, trimmed + resized WebP.
usage: python post.py <raw dir> <public/decor>"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, dst = sys.argv[1:3]; os.makedirs(dst, exist_ok=True)
load = lambda n: Image.open(f"{src}/{n}.png").convert("RGBA")
def save(im, n, w):
    h = round(im.height*w/im.width); im = im.resize((w, h), Image.LANCZOS); im.save(f"{dst}/{n}.webp", quality=84, alpha_quality=90, method=6); print(n, w, h, os.path.getsize(f"{dst}/{n}.webp")//1024, "KB")
def union(ims, pad):
    b = [i.getchannel("A").point(lambda v: 255*(v > 2)).getbbox() for i in ims]; W, H = ims[0].size
    return (max(0, min(x[0] for x in b)-pad), max(0, min(x[1] for x in b)-pad), min(W, max(x[2] for x in b)+pad), min(H, max(x[3] for x in b)+pad))
def taller(im): o = Image.new("RGBA", (im.width, round(im.height*1.06))); o.paste(im); return o  # room for the shadow
pot = taller(load("plant-pot")); a = pot.getchannel("A").point(lambda v: 255*(v > 128)).getbbox(); cx, by, pw = (a[0]+a[2])/2, a[3], a[2]-a[0]
sh = Image.new("L", pot.size, 0); d = ImageDraw.Draw(sh)
d.ellipse([cx-pw*.36, by-pw*.17, cx+pw*.98, by-pw*.005], fill=140); sh = sh.filter(ImageFilter.GaussianBlur(pw*.065))   # soft, away from the light
c = Image.new("L", pot.size, 0); ImageDraw.Draw(c).ellipse([cx-pw*.385, by-pw*.095, cx+pw*.43, by+pw*.012], fill=190)               # contact
sh = Image.fromarray((255-(255-np.asarray(sh, float))*(255-np.asarray(c.filter(ImageFilter.GaussianBlur(pw*.024)), float))/255).astype("uint8"))
base = Image.new("RGBA", pot.size, (10, 12, 8, 0)); base.putalpha(sh); base.alpha_composite(pot)
layers = {"plant-back": taller(load("plant-back")), "plant-front": taller(load("plant-front")), "plant-pot": base}; box = union(list(layers.values()), 4)
for n, im in layers.items(): save(im.crop(box), n, 760)
def shadow(im, n, dx, dy, blur, right=.2):
    """soft cast shadow of the silhouette, on a canvas 20 % larger on every side, `right` on the right (light from the upper left, as in the renders)"""
    w = 300; h = round(im.height*w/im.width); px, py = round(w*.2), round(h*.2); a = Image.new("L", (w+px+round(w*right), h+2*py), 0)
    a.paste(im.getchannel("A").resize((w, h), Image.LANCZOS), (px+round(w*dx), py+round(w*dy))); a = a.filter(ImageFilter.GaussianBlur(w*blur))
    o = Image.new("RGBA", a.size, (8, 10, 6, 0)); o.putalpha(a); o.save(f"{dst}/{n}-shadow.webp", quality=60, alpha_quality=100, method=6)
SHADOW = {"kamvas": (.026, .055, .028, .1), "stylus": (.13, .10, .035), "swatches": (.022, .050, .024, .1), "leaf-monstera": (.045, .070, .032), "leaf-ovate": (.060, .090, .036), "sprig": (.012, .034, .014)}
for n, w in (("kamvas", 1000), ("stylus", 420), ("swatches", 720), ("leaf-monstera", 440), ("leaf-ovate", 360), ("sprig", 900)):
    im = load(n); im = im.crop(union([im], 4)); save(im, n, w); shadow(im, n, *SHADOW[n])
