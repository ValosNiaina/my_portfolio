"""Leaf textures (colour + alpha, height) drawn from scratch with numpy/PIL. Used by render.py."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter

N = 1024  # texture is N x N; leaf spans x -0.5..0.5, y 0(base)..1(tip) with a small margin
M = 0.06


def bez(p, n=80):
    p = np.array(p, float); t = np.linspace(0, 1, n)[:, None]
    return (1-t)**3*p[0] + 3*(1-t)**2*t*p[1] + 3*(1-t)*t*t*p[2] + t**3*p[3]


def px(pts, s):
    pts = np.asarray(pts, float)
    return np.stack([(pts[:, 0] + 0.5 + M) / (1 + 2*M) * s, (1 - (pts[:, 1] + M) / (1 + 2*M)) * s], 1)


def build(kind, out):
    rng = np.random.default_rng(7)
    S = N * 2
    if kind == "monstera":
        side = np.vstack([bez([(0, .13), (.05, -.02), (.40, -.07), (.47, .27)]), bez([(.47, .27), (.51, .60), (.17, .84), (0, 1)])])
        starts = [.15, .22, .32, .43, .54, .65, .76]
        ang = [-48, -8, 12, 24, 34, 42, 50]
        curve = .10
    else:  # simple ovate leaf (ficus / laurel like)
        side = np.vstack([bez([(0, 0), (.10, .04), (.27, .18), (.27, .42)]), bez([(.27, .42), (.27, .68), (.08, .88), (0, 1)])])
        starts = list(np.linspace(.07, .86, 13)); ang = list(np.linspace(28, 46, 13)); curve = .12
    img = Image.new("L", (S, S), 0); d = ImageDraw.Draw(img)
    outline = np.vstack([side, side[::-1] * [-1, 1]])
    d.polygon([tuple(p) for p in px(outline, S)], fill=255)

    def path(y0, a, sx, L=.62, n=90):
        t = np.linspace(0, 1, n); a = np.radians(a)
        return np.stack([sx * t * L * np.cos(a), y0 + t * L * np.sin(a) + curve * t * t], 1)

    veins = []
    for sx in (-1, 1):
        for y0, a in zip(starts, ang):
            veins.append(path(y0 + (0.012 if sx > 0 else 0), a, sx))
    if kind == "monstera":
        for sx in (-1, 1):
            for i in range(1, len(starts) - 1):
                y0 = (starts[i] + starts[i+1]) / 2; a = (ang[i] + ang[i+1]) / 2
                p = path(y0, a, sx, .66, 160)
                inner = [.50, .42, .40, .42, .46][i-1] + rng.uniform(-.05, .05)
                edge = max(.2, .47 * (1 - max(0, y0 - .3) * 1.15)) / (.66 * np.cos(np.radians(a)))
                for j, t in enumerate(np.linspace(0, 1, 160)):
                    k = (t - inner * edge) / max(1e-3, edge * (1 - inner))
                    if k < 0: continue
                    r = (.008 + .021 * min(k, 1.25) ** .8) * S / (1 + 2*M)
                    c = px(p[j:j+1], S)[0]; d.ellipse([c[0]-r, c[1]-r, c[0]+r, c[1]+r], fill=0)
                if i in (1, 2, 3):  # small inner holes near the midrib
                    c = px(p[int(160 * edge * .20)][None], S)[0]; r = .012 * S
                    hole = Image.new("L", (S, S), 0); ImageDraw.Draw(hole).ellipse([c[0]-r*1.7, c[1]-r*.8, c[0]+r*1.7, c[1]+r*.8], fill=255)
                    hole = hole.rotate(sx * a, center=(c[0], c[1])); img.paste(0, mask=hole)
    alpha = np.asarray(img.filter(ImageFilter.GaussianBlur(2)).resize((N, N), Image.LANCZOS)) / 255.0
    yy, xx = np.mgrid[0:N, 0:N]; P = np.stack([xx.ravel(), yy.ravel()], 1)
    lat = np.vstack([px(v, N) for v in veins])
    mid = px(np.stack([np.zeros(400), np.linspace(0.0 if kind != "monstera" else .1, 1, 400)], 1), N)
    dl = cKDTree(lat).query(P, workers=-1)[0].reshape(N, N) / N
    dm = cKDTree(mid).query(P, workers=-1)[0].reshape(N, N) / N
    n1 = gaussian_filter(rng.normal(size=(N, N)), 40); n1 /= np.abs(n1).max()
    n2 = gaussian_filter(rng.normal(size=(N, N)), 5); n2 /= np.abs(n2).max()
    vl = np.exp(-(dl / .0035) ** 2) * .55; vm = np.exp(-(dm / .008) ** 2)
    v = np.clip(np.maximum(vl, vm), 0, 1)[..., None]
    halo = np.exp(-(dl / .03) ** 2)[..., None] * .25
    deep = np.array([28, 66, 34.]); mid_c = np.array([58, 108, 48.]); pale = np.array([150, 180, 104.])
    g = np.clip(.42 + .45 * n1 + .12 * n2, 0, 1)[..., None]
    col = deep * (1 - g) + mid_c * g
    col = col * (1 - halo) + mid_c * 1.15 * halo
    col = col * (1 - v) + pale * v
    Image.fromarray(np.dstack([np.clip(col, 0, 255), alpha * 255]).astype("uint8")).save(f"{out}/{kind}.png")
    h = 1 - np.exp(-(dl / .035) ** 1.3) * .8
    h = h * (1 - np.exp(-(dm / .018) ** 2)) + .06 * n2
    h = np.clip(gaussian_filter(h, 1.2), 0, 1)
    Image.fromarray((h * 255).astype("uint8")).save(f"{out}/{kind}-h.png")


if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for k in ("monstera", "ovate"): build(k, out)
