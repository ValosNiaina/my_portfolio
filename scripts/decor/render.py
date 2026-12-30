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

def leaf_mat(kind, tint=(1, 1, 1), rough=.42):
    m = bpy.data.materials.new("leaf-"+kind); m.use_nodes = True; nt = m.node_tree; L = nt.links; N = nt.nodes
    b = N["Principled BSDF"]; o = N["Material Output"]
    img = N.new("ShaderNodeTexImage"); img.image = bpy.data.images.load(f"{tex}/{kind}.png"); img.extension = "CLIP"
    hi = N.new("ShaderNodeTexImage"); hi.image = bpy.data.images.load(f"{tex}/{kind}-h.png"); hi.image.colorspace_settings.name = "Non-Color"
    mul = N.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs["Factor"].default_value = 1
    mul.inputs[7].default_value = (*tint, 1); L.new(img.outputs["Color"], mul.inputs[6]); col = mul.outputs[2]
    bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .55; bp.inputs["Distance"].default_value = .03; L.new(hi.outputs["Color"], bp.inputs["Height"])
    L.new(col, b.inputs["Base Color"]); L.new(bp.outputs["Normal"], b.inputs["Normal"]); b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = .28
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
def arc_leaf(i, az, r, h, size, m, stem, tilt, droop, curl=0.):
    """one leaf: a petiole leaving the soil almost upright, arching out, with the blade hanging from its end"""
    rng = np.random.default_rng(100+i); a = rad(az); o = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-o.y, o.x, 0))
    b = o*rng.uniform(.06, .26)+side*rng.uniform(-.12, .12)+Vector((0, 0, 1.30)); p = o*r+side*rng.uniform(-.15, .15)+Vector((0, 0, h)); bow = rng.uniform(.10, .22)
    q1 = b.lerp(p, .35)-o*r*bow+side*rng.uniform(-.06, .06); q2 = b.lerp(p, .75)-o*r*bow*.7+Vector((0, 0, .10))
    parts = [tube([b, q1, q2, p], .046*size/1.6+.006, .020, stem)]
    d = o*.8+side*rng.uniform(-.35, .35)+Vector((0, 0, -.55+rng.uniform(-.2, .25))); n = o*.35+Vector((0, -tilt, .8))+side*rng.uniform(-.3, .3)
    dn = d.normalized(); parts.append(leaf(size, m, p-dn*size*.125, d, n, droop=droop, fold=rng.uniform(.10, .30), wave=rng.uniform(.035, .075), seed=i, wide=rng.uniform(.92, 1.06)))
    return parts

def plant(layer):
    ceramic = mat("ceramic", "#c9c0b1", .58, bump=.16, scale=11); stem = mat("stem", "#5b7f3f", .42, bump=.08, scale=30); young = mat("young", "#8fae5a", .4)
    # soft speckle in the glaze
    nt = ceramic.node_tree; b = nt.nodes["Principled BSDF"]; n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 42; n.inputs["Detail"].default_value = 3
    cr = nt.nodes.new("ShaderNodeValToRGB"); cr.color_ramp.elements[0].position = .30; cr.color_ramp.elements[1].position = .36; cr.color_ramp.elements[0].color = srgb("#8c8272"); cr.color_ramp.elements[1].color = srgb("#cbc2b3")
    tc = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"], n.inputs["Vector"]); nt.links.new(n.outputs["Fac"], cr.inputs["Fac"]); nt.links.new(cr.outputs[0], b.inputs["Base Color"])
    prof = [(0, 0), (.66, 0), (.715, .012), (.745, .05), (.80, .45), (.86, 1.0), (.905, 1.50), (.912, 1.555), (.90, 1.59), (.872, 1.60), (.845, 1.585), (.835, 1.54), (.80, 1.2)]
    pot = [lathe(prof, ceramic, name="pot")]; rng = np.random.default_rng(5)
    soils = [mat("soil%d" % i, c, .95, bump=1, scale=22) for i, c in enumerate(("#241a13", "#33261b", "#46362a", "#6b5a48"))]
    pot.append(lathe([(0, 1.40), (.45, 1.42), (.83, 1.37)], soils[0], name="soil"))
    for i in range(420):  # crumbs and bark chips
        a, rr, k = rng.uniform(0, 2*math.pi), .82*math.sqrt(rng.uniform(0, 1)), rng.uniform(.012, .042)
        v = rng.normal(size=(8, 3)); v /= np.linalg.norm(v, axis=1)[:, None]; cube = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)])*k*rng.uniform(.5, 1.2, (1, 3))+v*k*.35
        pot.append(mesh("crumb", cube+[rr*math.cos(a), rr*math.sin(a), 1.41], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], soils[int(rng.choice(4, p=[.4, .33, .2, .07]))], smooth=False))
    old, midc, new = (.80, .90, .82), (1, 1, 1), (1.55, 1.35, .85)
    # azimuth (-90 = towards the camera), reach, height, blade size, tint, roughness, tilt to the viewer, droop, layer
    spec = [(75, .55, 4.75, 1.75, midc, .40, .55, 55, "back"), (150, 1.25, 4.15, 1.90, midc, .42, .60, 62, "back"), (28, 1.30, 4.05, 1.65, old, .44, .55, 48, "back"),
            (178, 1.62, 3.05, 1.55, old, .46, .70, 70, "back"), (100, .90, 3.40, 1.40, old, .46, .50, 40, "back"), (4, 1.62, 3.10, 1.70, midc, .42, .75, 66, "back"),
            (-100, .55, 3.75, 1.70, midc, .40, .95, 58, "front"), (-38, 1.10, 3.35, 1.35, midc, .40, .85, 64, "front"), (218, 1.20, 2.55, 1.30, old, .45, .85, 72, "front"),
            (-20, 1.35, 2.35, 1.15, old, .45, .80, 60, "front"), (-68, .75, 2.55, .95, new, .36, .95, 45, "front")]
    groups = {"back": [], "front": []}
    for i, (az, r, h, s, tint, ro, tilt, droop, g) in enumerate(spec):
        groups[g] += arc_leaf(i, az, r, h, s, leaf_mat("monstera-%d" % (i % 6), tint, ro), young if tint is new else stem, tilt, droop)
    # a new leaf, still rolled
    groups["back"] += [tube([(.10, .1, 1.35), (.34, .12, 2.6), (.70, .10, 3.72)], .034, .022, young), tube([(.69, .10, 3.69), (.77, .09, 3.92), (.86, .06, 4.22), (.93, .03, 4.50)], .040, .006, young)]
    for o in {"back": groups["front"]+pot, "front": groups["back"]+pot, "pot": []}[layer]: o.visible_camera = False
    if layer == "pot":  # the pot is drawn on top: cut it out where stems pass in front of its inner wall
        for o in groups["front"]+groups["back"]: o.is_holdout = True
    c = Vector((0, 0, 3))   # window light from the left, soft bounce from the right, gentle back light through the leaves
    area(c+Vector((-6, -4.5, 5)), c, 5, 1150, (1, .965, .90)); area(c+Vector((6, -5, 1)), c, 7, 260, (.92, .97, 1)); area(c+Vector((3, 6, 5)), c, 4, 520, (1, 1, .92)); area(c+Vector((-6, 5, 1)), c, 4, 220)
    camera((0, -10, 4.0), (0, 0, 2.66), 5.9, 6.0)

def logo(m, h, name="logo"):
    """HUION wordmark from plain strokes: letters h tall, centred, in the xy plane"""
    t = h*.2; w = h*1.05; x = 0; obs = []
    def box(x0, y0, x1, y1):
        obs.append(mesh(name, [(x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0)], [(0, 1, 2, 3)], m, smooth=False))
    for ch in "HUION":
        if ch == "I": box(x, 0, x+t, h); x += t+h*.32; continue
        box(x, 0, x+t, h); box(x+w-t, 0, x+w, h)
        if ch == "H": box(x+t, h*.4, x+w-t, h*.6)
        if ch in "UO": box(x+t, 0, x+w-t, t)
        if ch == "O": box(x+t, h-t, x+w-t, h)
        if ch == "N": obs.append(mesh(name, [(x+t*.6, h, 0), (x+t*1.5, h, 0), (x+w-t*.6, 0, 0), (x+w-t*1.5, 0, 0)], [(0, 3, 2, 1)], m, smooth=False))
        x += w+h*.32
    c = Matrix.Translation((-(x-h*.32)/2, -h/2, 0))
    for o in obs: o.matrix_world = c
    return obs

def pen(m4):
    """PW517, 1.68 long, from Huion's photos: short nib, sharp cone, slightly waisted grip, one silver-ringed two-way button,
    silver ring at 44 % of the length, long barrel tapering to a flat end with a flat clip-like facet"""
    body = mat("body", "#1d1e1f", .40, coat=.12); grip = mat("grip", "#161718", .62); nib = mat("nib", "#2b2c2d", .5); key = mat("key", "#141516", .35, coat=.2); ring = mat("ring", "#d5d8d8", .22, 1); mark = mat("mark", "#8b8e8f", .5)
    obs = [lathe([(0, 0), (.007, .002), (.0095, .009), (.0105, .03)], nib, 64),
           lathe([(.0105, .026), (.0165, .028), (.019, .034), (.0640, .190), (.0680, .206), (.0685, .218), (.0655, .270), (.0632, .34), (.0628, .45), (.0640, .60), (.0655, .744)], grip, 96),
           lathe([(.0655, .744), (.0664, .745), (.0664, .751), (.0655, .752)], ring, 96),
           lathe([(.0655, .752), (.0650, .85), (.0610, 1.00), (.0540, 1.20), (.0460, 1.40), (.0385, 1.58), (.0355, 1.655), (.033, 1.674), (.027, 1.68), (0, 1.68)], body, 96)]
    up = Matrix.Rotation(rad(90), 4, "X")
    for w, h, t, m, y in ((.056, .286, .012, ring, .0585), (.046, .276, .0145, key, .0585)):  # button and its ring
        k = slab(w, h, t, w/2-.001, .002, m); k.matrix_world = Matrix.Translation((0, -y, .452)) @ up; obs.append(k)
    seam = slab(.030, .004, .0012, .001, 0, nib); seam.matrix_world = Matrix.Translation((0, -.0730, .452)) @ up; obs.append(seam)
    tilt = Matrix.Translation((0, -.0480, 1.305)) @ Matrix.Rotation(rad(2.55), 4, "X") @ up
    f = slab(.050, .70, .009, .020, .003, body); f.matrix_world = tilt; obs.append(f)
    for o in logo(mark, .021): o.matrix_world = tilt @ Matrix.Translation((0, .19, .0098)) @ Matrix.Rotation(rad(90), 4, "Z") @ o.matrix_world; obs.append(o)
    for o in obs: o.matrix_world = m4 @ o.matrix_world
    return obs

def kamvas():
    """Huion Kamvas 13 (GS1331): positions measured on Huion's technical drawing"""
    W, H, T = 3.665, 2.174, .118
    shell = mat("shell", "#232425", .50, coat=.05); glass = mat("glass", "#0a0a0c", .22, coat=.3); key = mat("key", "#292b2c", .42, coat=.12); rim = mat("rim", "#070707", .6); mark = mat("mark", "#9a9d9e", .45); led = mat("led", "#39d98a", .5)
    b = led.node_tree.nodes["Principled BSDF"]; b.inputs["Emission Color"].default_value = srgb("#39d98a"); b.inputs["Emission Strength"].default_value = 1.2
    root = bpy.data.objects.new("root", None); sc.collection.objects.link(root); top = T
    strip = .236; gw, gx = W-strip-.040, (strip-.040)/2     # matte key strip on the left, glass on the rest
    obs = [slab(W, H, T, .13, .030, shell), slab(gw, H-.075, .003, .075, 0, glass, loc=(gx, 0, T-.0005))]
    g = slab(.10, H-.075, .003, .004, 0, glass, loc=(-W/2+strip+.05, 0, T-.0004)); obs.append(g)   # straight edge along the strip
    sw, sh = 2.9376, 1.6524; sx = W/2-.249-sw/2; z = T+.0040
    obs.append(mesh("screen", [(sx-sw/2, -sh/2, z), (sx+sw/2, -sh/2, z), (sx+sw/2, sh/2, z), (sx-sw/2, sh/2, z)], [(0, 1, 2, 3)],
             mat("screen", "#050505", .3, emit=f"{tex}/screen.png"), [(0, 0), (1, 0), (1, 1), (0, 1)], False))
    kx = -W/2+.133
    for y in (.574, .433, .287, -.274, -.420, -.560):
        for prof, m in (([(.064, top), (.064, top+.0015), (0, top+.0015)], rim), ([(.057, top), (.057, top+.010), (.053, top+.015), (.03, top+.0115), (0, top+.010)], key)):
            obs.append(lathe(prof, m, 64)); obs[-1].location = (kx, y, 0)
    obs.append(slab(.140, .344, .0015, .069, 0, rim, loc=(kx, 0, top))); obs.append(slab(.126, .330, .014, .062, .005, key, loc=(kx, 0, top)))   # split capsule
    obs.append(slab(.126, .006, .0006, .001, 0, rim, loc=(kx, 0, top+.0138)))
    for y in (.433, .085, -.085, -.420): obs.append(lathe([(.005, 0), (.004, .003), (0, .004)], key, 16)); obs[-1].location = (kx, y, top+(.0095 if abs(y) > .2 else .0135))
    obs.append(slab(.130, .042, .0022, .020, 0, led, loc=(kx, .969, top))); obs.append(slab(.116, .028, .006, .013, .001, key, loc=(kx, .969, top)))
    for o in logo(mark, .050): o.matrix_world = Matrix.Translation((W/2-.128, 0, T+.0042)) @ Matrix.Rotation(rad(90), 4, "Z") @ o.matrix_world; obs.append(o)
    for o in obs: o.parent = root
    root.rotation_euler = (Matrix.Rotation(rad(-24), 4, "Z") @ Matrix.Rotation(rad(50), 4, "X") @ Matrix.Rotation(rad(4), 4, "Z")).to_euler()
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
