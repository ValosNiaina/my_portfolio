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


def build(kind, out, name=None, seed=7):
    """seed varies outline, splits, holes and colour, so no two leaves of the plant are the same"""
    name = name or kind; rng = np.random.default_rng(seed)
    S = N * 2
    sides = None
    if kind == "monstera":
        def half():
            j = lambda a: rng.uniform(-a, a)
            bx, by = .465+j(.02), .29+j(.03)
            return np.vstack([bez([(0, .13), (.04, -.01+j(.02)), (.34+j(.04), -.09+j(.03)), (bx, by)]), bez([(bx, by), (.52+j(.02), .58+j(.04)), (.14+j(.03), .86+j(.02)), (0, 1)])])
        sides = (half(), half())
        starts = [.15, .22, .32, .43, .54, .65, .76]
        ang = [-48, -8, 12, 24, 34, 42, 50]
        curve = .10
    else:  # simple ovate leaf (ficus / laurel like)
        side = np.vstack([bez([(0, 0), (.10, .04), (.27, .18), (.27, .42)]), bez([(.27, .42), (.27, .68), (.08, .88), (0, 1)])])
        starts = list(np.linspace(.07, .86, 13)); ang = list(np.linspace(28, 46, 13)); curve = .12
    img = Image.new("L", (S, S), 0); d = ImageDraw.Draw(img)
    if sides is None: sides = (side, side)
    outline = np.vstack([sides[0], sides[1][::-1] * [-1, 1]])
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
                if i == 5 and rng.random() < .5: continue
                inner = [.52, .36, .30, .34, .48][i-1] + rng.uniform(-.09, .12)
                wid = rng.uniform(.013, .027)
                edge = max(.2, .47 * (1 - max(0, y0 - .3) * 1.15)) / (.66 * np.cos(np.radians(a)))
                for j, t in enumerate(np.linspace(0, 1, 160)):
                    k = (t - inner * edge) / max(1e-3, edge * (1 - inner))
                    if k < 0: continue
                    r = (.007 + wid * min(k, 1.25) ** .8) * S / (1 + 2*M)
                    c = px(p[j:j+1], S)[0]; d.ellipse([c[0]-r, c[1]-r, c[0]+r, c[1]+r], fill=0)
                if i in (1, 2, 3, 4) and rng.random() < .75:  # small inner holes near the midrib
                    c = px(p[int(160 * edge * .20)][None], S)[0]; r = rng.uniform(.006, .013) * S
                    hole = Image.new("L", (S, S), 0); ImageDraw.Draw(hole).ellipse([c[0]-r*1.7, c[1]-r*.8, c[0]+r*1.7, c[1]+r*.8], fill=255)
                    hole = hole.rotate(sx * a, center=(c[0], c[1])); img.paste(0, mask=hole)
    alpha = np.asarray(img.filter(ImageFilter.GaussianBlur(2)).resize((N, N), Image.LANCZOS)) / 255.0
    yy, xx = np.mgrid[0:N, 0:N]; P = np.stack([xx.ravel(), yy.ravel()], 1)
    lat = np.vstack([px(v, N) for v in veins])
    mid = px(np.stack([np.zeros(400), np.linspace(0.0 if kind != "monstera" else .1, 1, 400)], 1), N)
    dl = cKDTree(lat).query(P, workers=-1)[0].reshape(N, N) / N
    dm = cKDTree(mid).query(P, workers=-1)[0].reshape(N, N) / N
    # fine network between the lateral veins: cell borders of scattered points
    seeds = rng.uniform(0, N, (2600, 2)); q = cKDTree(seeds).query(P, k=2, workers=-1)[0]
    net = np.exp(-((q[:, 1] - q[:, 0]).reshape(N, N) / 2.2) ** 2)
    n1 = gaussian_filter(rng.normal(size=(N, N)), 40); n1 /= np.abs(n1).max()
    n2 = gaussian_filter(rng.normal(size=(N, N)), 5); n2 /= np.abs(n2).max()
    thin = np.clip((yy / N) * .9 + .25, .3, 1)  # midrib narrows towards the tip
    vl = np.exp(-(dl / .0024) ** 2) * .42; vm = np.exp(-(dm / (.0065 * thin)) ** 2) * .8
    v = np.clip(np.maximum(vl, vm), 0, 1)[..., None]
    halo = np.exp(-(dl / .03) ** 2)[..., None] * .25
    deep = np.array([28, 66, 34.]); mid_c = np.array([58, 108, 48.]); pale = np.array([150, 180, 104.])
    g = np.clip(.42 + .45 * n1 + .12 * n2, 0, 1)[..., None]
    col = deep * (1 - g) + mid_c * g
    col = col * (1 - halo) + mid_c * 1.15 * halo
    col = col * (1 - .10 * net[..., None]) + mid_c * .10 * net[..., None]
    if kind == "monstera":
        inside = gaussian_filter(alpha, 9); rimc = np.clip((1 - inside) * 2, 0, 1)[..., None] * alpha[..., None]  # paler, slightly dry margin
        col = col * (1 - .35 * rimc) + np.array([112, 134, 66.]) * .35 * rimc
        spots = (gaussian_filter(rng.normal(size=(N, N)), 2.2) > .36)[..., None] * .25; col = col * (1 - spots) + np.array([88, 104, 58.]) * spots
    col = col * (1 - v) + pale * v
    Image.fromarray(np.dstack([np.clip(col, 0, 255), alpha * 255]).astype("uint8")).save(f"{out}/{name}.png")
    h = 1 - np.exp(-(dl / .035) ** 1.3) * .8
    h = h * (1 - np.exp(-(dm / .018) ** 2)) + .06 * n2 - .10 * net
    h = np.clip(gaussian_filter(h, 1.2), 0, 1)
    Image.fromarray((h * 255).astype("uint8")).save(f"{out}/{name}-h.png")


def run(j): build(j[0], sys.argv[1], j[1], j[2])


if __name__ == "__main__":
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    from concurrent.futures import ProcessPoolExecutor
    jobs = [("monstera", None, 7), ("ovate", None, 7)] + [("monstera", f"monstera-{i}", 20 + i) for i in range(6)]
    with ProcessPoolExecutor(4) as ex: list(ex.map(run, jobs))
