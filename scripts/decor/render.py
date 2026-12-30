"""Decorative 3D objects of the site, modelled and rendered with Blender (pip install bpy).
usage: python render.py <object> <out.png> <width> <samples> <texture dir>
objects: plant-back plant-front plant-pot kamvas stylus swatches leaf-monstera leaf-ovate sprig
Units: 1 = 10 cm."""
import bpy, math, sys, os
import numpy as np
from mathutils import Vector, Matrix
what, out, width, samples, tex = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
rad = math.radians
srgb = lambda h: tuple((lambda c: c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4)(int(h[i:i+2], 16)/255) for i in (1, 3, 5)) + (1,)

# ── materials ──
def mat(name, color="#888888", rough=.5, metal=0., coat=0., bump=0., scale=60, emit=None, ior=1.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = srgb(color); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = .08; b.inputs["IOR"].default_value = ior
    if bump:
        n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = 6
        tc = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
        bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = .02
        nt.links.new(n.outputs["Fac"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    if emit:
        i = nt.nodes.new("ShaderNodeTexImage"); i.image = bpy.data.images.load(emit); i.extension = "EXTEND"
        nt.links.new(i.outputs["Color"], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = 1.15
    return m

def leaf_mat(kind, tint=(1, 1, 1)):
    m = bpy.data.materials.new("leaf-"+kind); m.use_nodes = True; nt = m.node_tree; L = nt.links; N = nt.nodes
    b = N["Principled BSDF"]; o = N["Material Output"]
    img = N.new("ShaderNodeTexImage"); img.image = bpy.data.images.load(f"{tex}/{kind}.png"); img.extension = "CLIP"
    hi = N.new("ShaderNodeTexImage"); hi.image = bpy.data.images.load(f"{tex}/{kind}-h.png"); hi.image.colorspace_settings.name = "Non-Color"
    mul = N.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs["Factor"].default_value = 1
    mul.inputs[7].default_value = (*tint, 1); L.new(img.outputs["Color"], mul.inputs[6]); col = mul.outputs[2]
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .55; bp.inputs["Distance"].default_value = .03; L.new(hi.outputs["Color"], bp.inputs["Height"])
    L.new(col, b.inputs["Base Color"]); L.new(bp.outputs["Normal"], b.inputs["Normal"]); b.inputs["Roughness"].default_value = .42; b.inputs["Specular IOR Level"].default_value = .28
    tr = N.new("ShaderNodeBsdfTranslucent"); br = N.new("ShaderNodeBrightContrast"); br.inputs["Bright"].default_value = .06; L.new(col, br.inputs["Color"]); L.new(br.outputs[0], tr.inputs["Color"])
    mx = N.new("ShaderNodeMixShader"); mx.inputs[0].default_value = .3; L.new(b.outputs[0], mx.inputs[1]); L.new(tr.outputs[0], mx.inputs[2])
    tp = N.new("ShaderNodeBsdfTransparent"); a = N.new("ShaderNodeMixShader"); L.new(img.outputs["Alpha"], a.inputs[0]); L.new(tp.outputs[0], a.inputs[1]); L.new(mx.outputs[0], a.inputs[2])
    L.new(a.outputs[0], o.inputs["Surface"]); return m

# ── geometry helpers ──
def mesh(name, v, f, m, uv=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, p)) for p in v], [], f); ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob)
    if uv is not None:
        l = me.uv_layers.new()
        for poly in me.polygons:
            for li in poly.loop_indices: l.data[li].uv = uv[me.loops[li].vertex_index]
    if m: me.materials.append(m)
    if smooth: me.polygons.foreach_set("use_smooth", [True]*len(me.polygons))
    return ob

def lathe(prof, m, seg=128, name="lathe"):
    v, f = [], []
    for r, z in prof:
        for k in range(seg): a = 2*math.pi*k/seg; v.append((r*math.cos(a), r*math.sin(a), z))
    for i in range(len(prof)-1):
        for k in range(seg): f.append((i*seg+k, i*seg+(k+1) % seg, (i+1)*seg+(k+1) % seg, (i+1)*seg+k))
    return mesh(name, v, f, m)

def slab(w, h, t, r, bev, m, name="slab", loc=(0, 0, 0)):
    """rounded rectangle plate, centred in xy, from z=0 to t"""
    pts = []
    for cx, cy, a0 in ((w/2-r, h/2-r, 0), (-w/2+r, h/2-r, 90), (-w/2+r, -h/2+r, 180), (w/2-r, -h/2+r, 270)):
        for k in range(13): a = rad(a0+k*7.5); pts.append((cx+r*math.cos(a), cy+r*math.sin(a), 0))
    n = len(pts); v = pts+[(x, y, t) for x, y, _ in pts]
    f = [tuple(reversed(range(n))), tuple(range(n, 2*n))]+[(i, (i+1) % n, n+(i+1) % n, n+i) for i in range(n)]
    ob = mesh(name, v, f, m, smooth=False); ob.location = loc
    if bev: b = ob.modifiers.new("b", "BEVEL"); b.width = bev; b.segments = 5; b.limit_method = "ANGLE"; b.angle_limit = rad(50)
    ob.data.polygons.foreach_set("use_smooth", [True]*len(ob.data.polygons)); wn = ob.modifiers.new("n", "WEIGHTED_NORMAL"); wn.keep_sharp = True
    return ob

def tube(pts, r0, r1, m, name="tube"):
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth = 1; c.bevel_resolution = 6; c.resolution_u = 16; c.use_fill_caps = True
    s = c.splines.new("BEZIER"); s.bezier_points.add(len(pts)-1)
    for i, (p, q) in enumerate(zip(s.bezier_points, pts)): p.co = q; p.handle_left_type = p.handle_right_type = "AUTO"; p.radius = r0+(r1-r0)*i/(len(pts)-1)
    ob = bpy.data.objects.new(name, c); sc.collection.objects.link(ob); c.materials.append(m); return ob

def leaf(size, m, base, direction, up, droop=60, fold=.14, wave=.03, seed=0, wide=1., name="leaf"):
    """leaf blade starting at base, heading to direction; up = face normal; droop = bend along the midrib (deg)"""
    rng = np.random.default_rng(seed); nu, nv = 48, 64; mg = .06; ph = rng.uniform(0, 6, 4); v, uv, f = [], [], []
    ang = lambda s: rad(droop)*(s**1.3)-rad(droop)*.3; ys, zs = [0], [0]; st = (1+2*mg)/nv
    for j in range(nv): a = ang(max(0, -mg+j*st)); ys.append(ys[-1]+math.cos(a)*st); zs.append(zs[-1]-math.sin(a)*st)
    j0 = round(mg/st); oy, oz = ys[j0], zs[j0]
    for j in range(nv+1):
        s = -mg+j*st; a = ang(max(0, s))
        for i in range(nu+1):
            x = -.5-mg+i*(1+2*mg)/nu; e = abs(x)*2
            up_ = fold*e**1.2*.5+wave*e*e*math.sin(s*11+ph[0]+(x > 0)*2.1)-.10*e**2.4*(1-s)+wave*.5*math.sin(s*5+x*4+ph[1])
            v.append((x*wide, ys[j]-oy+math.sin(a)*up_, zs[j]-oz+math.cos(a)*up_)); uv.append((i/nu, j/nv))
    for j in range(nv):
        for i in range(nu): a = j*(nu+1)+i; f.append((a, a+1, a+nu+2, a+nu+1))
    ob = mesh(name, v, f, m, uv); y = Vector(direction).normalized(); u = Vector(up); z = (u-u.dot(y)*y).normalized(); x = y.cross(z)
    ob.matrix_world = Matrix.Translation(base) @ Matrix((x, y, z)).transposed().to_4x4() @ Matrix.Scale(size, 4); return ob

def area(loc, target, size, power, col=(1, 1, 1)):
    l = bpy.data.lights.new("a", "AREA"); l.energy = power; l.size = size; l.color = col; o = bpy.data.objects.new("a", l); o.location = loc
    o.rotation_euler = (Vector(target)-Vector(loc)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)

def camera(loc, target, w, h, lens=85, roll=0):
    """camera framed so that `w` x `h` units fit at the target distance"""
    c = bpy.data.cameras.new("c"); c.lens = lens; o = bpy.data.objects.new("c", c); d = Vector(target)-Vector(loc); dist = c.lens*max(w, 0)/36
    o.location = Vector(target)-d.normalized()*dist; o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); c.sensor_fit = "HORIZONTAL"
    sc.collection.objects.link(o); sc.camera = o; sc.render.resolution_x = width; sc.render.resolution_y = round(width*h/w); o.rotation_euler.rotate_axis("Z", rad(roll))

def lights(c, s=1., k=1., rim=1.):
    c = Vector(c)
    area(c+Vector((-4, -4, 6))*s, c, 3.5*s, 520*s*s*k, (1, .97, .92))      # soft key, upper left
    area(c+Vector((5, -4, 1.5))*s, c, 5*s, 110*s*s*k, (.93, .97, 1))       # fill
    area(c+Vector((4.5, 4.5, 4))*s, c, 2.2*s, 620*s*s*k*rim, (.95, 1, .93))    # rim right: keeps dark objects readable on the dark theme
    area(c+Vector((-5, 4, 2))*s, c, 2.2*s, 380*s*s*k*rim, (1, 1, 1))           # rim left

# ── objects ──
def plant(layer):
    ceramic = mat("ceramic", "#cbc2b3", .62, bump=.12, scale=9); soil = mat("soil", "#2b2018", .95, bump=1, scale=14); stem = mat("stem", "#4f7a3a", .45)
    prof = [(0, 0), (.70, 0), (.755, .015), (.775, .06), (.93, 1.50), (.94, 1.56), (.925, 1.595), (.89, 1.60), (.86, 1.585), (.85, 1.54), (.82, 1.2)]
    pot = [lathe(prof, ceramic, name="pot"), lathe([(0, 1.32), (.5, 1.34), (.835, 1.30)], soil, name="soil")]
    lm = [leaf_mat("monstera", t) for t in ((1, 1, 1), (.82, .95, .85), (1.18, 1.15, .9))]
    # azimuth (deg, -90 = towards camera), radius, height, size, face tilt, layer
    spec = [(100, .55, 4.55, 1.75, .55, "back"), (165, 1.45, 3.75, 1.75, .6, "back"), (20, 1.45, 3.95, 1.8, .6, "back"), (55, 1.0, 3.2, 1.5, .5, "back"), (140, .95, 2.95, 1.45, .5, "back"),
            (205, 1.55, 2.75, 1.5, .65, "front"), (-20, 1.6, 2.85, 1.6, .65, "front"), (-75, .65, 3.55, 1.65, .75, "front"), (-125, .95, 2.6, 1.3, .75, "front"), (-55, 1.0, 2.35, 1.15, .8, "front")]
    groups = {"back": [], "front": []}
    for i, (az, r, h, s, tilt, g) in enumerate(spec):
        a = rad(az); dx, dy = math.cos(a), math.sin(a); p = Vector((dx*r, dy*r, h)); b = Vector((dx*.18, dy*.18, 1.28))
        groups[g].append(tube([b, b.lerp(p, .5)+Vector((-dx*.12*r, -dy*.12*r, .25)), p], .042, .024, stem))
        d = Vector((dx, dy*.8, -.35)); n = Vector((dx*.25, dy*.25-tilt, .75))
        groups[g].append(leaf(s, lm[i % 3], p-d.normalized()*s*.12, d, n, droop=45+i*4 % 25, seed=i))
    hidden = {"back": groups["front"]+pot, "front": groups["back"]+pot, "pot": []}[layer]
    for o in hidden: o.visible_camera = False
    if layer == "pot":  # the pot is drawn on top: cut it out where stems pass in front of its inner wall
        for o in groups["front"]+groups["back"]: o.is_holdout = True
    lights((0, 0, 2.6), 1.3, .8, .4); camera((0, -10, 3.4), (0, 0, 2.62), 5.8, 5.9)

PEN = [(0, 0), (.010, .004), (.013, .02), (.014, .075), (.030, .085), (.036, .11), (.056, .27), (.064, .36), (.0655, .37)]
def pen(m4):
    """battery-free pen, 1.68 long: exposed nib, tapered cone, soft grip that swells, long body narrowing to a rounded end, two-way side button"""
    body = mat("body", "#1b1c1d", .42, coat=.15); grip = mat("grip", "#101112", .78, bump=.05, scale=300); nib = mat("nib", "#3a3b3c", .5); key = mat("key", "#2c2e30", .3, coat=.3); ring = mat("ring", "#8d9292", .25, 1)
    obs = [lathe(PEN[:5], nib, 64), lathe(PEN[4:]+[(.0675, .38)], body, 64),
           lathe([(.0675, .38), (.0715, .46), (.0735, .56), (.0725, .68), (.0700, .775), (.0685, .78)], grip, 64),
           lathe([(.0685, .78), (.0692, .784), (.0692, .792), (.0685, .796)], ring, 64),
           lathe([(.0685, .796), (.0665, .95), (.060, 1.25), (.0525, 1.55), (.050, 1.62), (.044, 1.66), (.030, 1.677), (0, 1.68)], body, 64)]
    for y0 in (.50, .645):  # rocker halves, raised on the grip
        k = slab(.046, .132, .016, .020, .006, key); k.matrix_world = Matrix.Translation((0, -.0665, y0+.066)) @ Matrix.Rotation(rad(90), 4, "X"); obs.append(k)
    for o in obs: o.matrix_world = m4 @ o.matrix_world
    return obs

def kamvas():
    W, H, T = 3.665, 2.174, .118
    shell = mat("shell", "#1a1b1c", .38, .35); glass = mat("glass", "#0b0b0c", .22, coat=.3); key = mat("key", "#3a3c3e", .34, coat=.3); rim = mat("rim", "#050505", .6)
    root = bpy.data.objects.new("root", None); sc.collection.objects.link(root)
    obs = [slab(W, H, T*.86, .13, .028, shell), slab(W-.03, H-.03, .02, .118, .006, glass, loc=(0, 0, T*.86-.002))]
    top = T*.86+.018; sw, sh = 2.9376, 1.6524; sx = W/2-.235-sw/2     # active area to scale, shifted right of the key column
    s = mesh("screen", [(sx-sw/2, -sh/2, top+.0012), (sx+sw/2, -sh/2, top+.0012), (sx+sw/2, sh/2, top+.0012), (sx-sw/2, sh/2, top+.0012)], [(0, 1, 2, 3)],
             mat("screen", "#050505", .3, emit=f"{tex}/screen.png"), [(0, 0), (1, 0), (1, 1), (0, 1)], False); obs.append(s)
    kx = -W/2+.245
    def round_key(y):
        obs.append(lathe([(.056, top), (.056, top+.0015), (0, top+.0015)], rim, 48)); obs[-1].location = (kx, y, 0)
        obs.append(lathe([(.048, top), (.048, top+.012), (.044, top+.017), (.02, top+.015), (0, top+.014)], key, 48)); obs[-1].location = (kx, y, 0)
    for y in (.70, .53, .36, -.36, -.53, -.70): round_key(y)
    for y in (.105, -.105):  # the two larger keys in the middle
        obs.append(slab(.112, .192, .0015, .056, 0, rim, loc=(kx, y, top))); obs.append(slab(.096, .176, .017, .048, .006, key, loc=(kx, y, top)))
    for o in obs: o.parent = root
    root.rotation_euler = (rad(58), 0, 0); root.rotation_euler = (Matrix.Rotation(rad(-24), 4, "Z") @ Matrix.Rotation(rad(50), 4, "X") @ Matrix.Rotation(rad(4), 4, "Z")).to_euler()
    lights((0, 0, 0), 1.0, .55); camera((0, -10, 1.2), (0, 0, 0), 4.0, 2.75)

def stylus():
    m = Matrix.Rotation(rad(34), 4, "Y") @ Matrix.Rotation(rad(-12), 4, "X") @ Matrix.Rotation(rad(-28), 4, "Z") @ Matrix.Translation((0, 0, -.84)); pen(m)
    lights((0, 0, 0), .55, 1.2); camera((0, -10, 0), (0, 0, 0), 1.2, 1.55)

def swatches():
    cols = ["#1d3b2b", "#3d6b3f", "#7f9d63", "#c9cfae", "#e9e4d6", "#8f877a"]; piv = Vector((0, -1.05, 0)); root = bpy.data.objects.new("r", None); sc.collection.objects.link(root); paper = mat("card", "#efece4", .7)
    for i, c in enumerate(cols):
        a = rad(52-i*19); z = -i*.034
        M = Matrix.Translation(piv+Vector((0, 0, z))) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Translation((0, 1.0, 0))
        for ob, dy in ((slab(.74, 2.3, .024, .09, .006, paper), 0), (slab(.74, 1.72, .006, .09, .002, mat("c%d" % i, c, .42, coat=.25), ) , .29)): ob.matrix_world = M @ Matrix.Translation((0, dy, .0235 if dy else 0)); ob.parent = root
    p = lathe([(.075, .02), (.075, .045), (.055, .062), (0, .064)], mat("rivet", "#a9a79f", .25, 1), 48); p.location = piv; p.parent = root
    root.rotation_euler = (Matrix.Rotation(rad(-14), 4, "Z") @ Matrix.Rotation(rad(48), 4, "X") @ Matrix.Rotation(rad(8), 4, "Z")).to_euler()
    lights((0, 0, 0), 1.0, .5); camera((0, -10, 1), (0, 0, .02), 3.9, 3.0)

def single(kind):
    if kind == "monstera": leaf(2, leaf_mat("monstera"), Vector((-.5, 0, -.75)), (.5, -.15, .85), (-.12, -1, .3), droop=70, wave=.05, seed=4); tube([(-1.0, .15, -1.25), (-.72, .1, -1.05), (-.40, 0, -.56)], .022, .03, mat("stem", "#4f7a3a", .45))
    else: leaf(2, leaf_mat("ovate", (1.05, 1.05, .9)), Vector((-.62, 0, -.7)), (.62, -.2, .75), (-.5, -1, .5), droop=75, fold=.3, wave=.04, seed=2); tube([(-.85, .05, -.92), (-.6, 0, -.68)], .016, .02, mat("stem", "#6d8a4a", .45))
    lights((0, 0, 0), .8, .8); camera((0, -10, 1), (0, 0, 0), 2.5, 2.5)

def sprig():
    """branch entering from the right edge, arching to the left"""
    bark = mat("bark", "#5a5138", .7, bump=.4, scale=20); ms = [leaf_mat("ovate", t) for t in ((1, 1, 1), (.85, .97, .88), (1.2, 1.15, .9))]
    P = [Vector(p) for p in ((2.6, .3, -.55), (1.2, .1, -.05), (-.2, 0, .18), (-1.5, -.1, .02))]; tube(P, .034, .012, bark); rng = np.random.default_rng(11)
    q = lambda t: (lambda k, u: P[k].lerp(P[k+1], u)+Vector((0, 0, .06*math.sin(u*math.pi))))(min(2, int(t*3)), t*3-min(2, int(t*3)))
    for i, t in enumerate(np.linspace(.12, 1, 14)):
        p = q(float(t)); s = 1 if i % 2 else -1; last = i == 13; d = Vector((-.75, rng.uniform(-.5, .1), s*rng.uniform(.55, .95))) if not last else Vector((-1, -.1, -.25))
        leaf(float(rng.uniform(.85, 1.1))*(1-.25*t), ms[i % 3], p, d, (-.1, -1, .45+rng.uniform(-.2, .3)), droop=float(rng.uniform(25, 60)), fold=.25, wave=.03, seed=i+20)
    lights((0, 0, 0), 1.1, .7); camera((0, -10, .8), (.1, 0, .02), 4.6, 2.5)

{"plant-back": lambda: plant("back"), "plant-front": lambda: plant("front"), "plant-pot": lambda: plant("pot"), "kamvas": kamvas, "stylus": stylus, "swatches": swatches,
 "leaf-monstera": lambda: single("monstera"), "leaf-ovate": lambda: single("ovate"), "sprig": sprig}[what]()

w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.55, .58, .6, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .35
sc.render.engine = "CYCLES"; c = sc.cycles; c.samples = samples; c.use_denoising = True; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.max_bounces = 8; c.transparent_max_bounces = 24
sc.render.film_transparent = True; sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_mode = "RGBA"; sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"
sc.render.threads_mode = "FIXED"; sc.render.threads = int(os.environ.get("THREADS", "2")); sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
