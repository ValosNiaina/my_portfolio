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
    b = [i.getbbox() for i in ims]; W, H = ims[0].size
    return (max(0, min(x[0] for x in b)-pad), max(0, min(x[1] for x in b)-pad), min(W, max(x[2] for x in b)+pad), min(H, max(x[3] for x in b)+pad))
def taller(im): o = Image.new("RGBA", (im.width, round(im.height*1.06))); o.paste(im); return o  # room for the shadow
pot = taller(load("plant-pot")); a = pot.getbbox(); cx, by, pw = (a[0]+a[2])/2, a[3], a[2]-a[0]
sh = Image.new("L", pot.size, 0); d = ImageDraw.Draw(sh)
d.ellipse([cx-pw*.50, by-pw*.13, cx+pw*.66, by+pw*.02], fill=105); sh = sh.filter(ImageFilter.GaussianBlur(pw*.06))
c = Image.new("L", pot.size, 0); ImageDraw.Draw(c).ellipse([cx-pw*.42, by-pw*.07, cx+pw*.46, by+pw*.015], fill=170); sh = Image.fromarray(np.maximum(np.asarray(sh), np.asarray(c.filter(ImageFilter.GaussianBlur(pw*.018)))))
base = Image.new("RGBA", pot.size, (10, 12, 8, 0)); base.putalpha(sh); base.alpha_composite(pot)
layers = {"plant-back": taller(load("plant-back")), "plant-front": taller(load("plant-front")), "plant-pot": base}; box = union(list(layers.values()), 4)
for n, im in layers.items(): save(im.crop(box), n, 760)
for n, w in (("kamvas", 1000), ("stylus", 420), ("swatches", 720), ("leaf-monstera", 440), ("leaf-ovate", 360), ("sprig", 900)):
    im = load(n); save(im.crop(union([im], 4)), n, w)
