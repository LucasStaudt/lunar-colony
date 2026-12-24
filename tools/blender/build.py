"""Modela no Blender as peças esculpidas do mapa e exporta para o jogo.

Gera:
  tools/blender/moonhold_mapa.blend    todas as peças, uma coleção por peça (abra no Blender para ver e mexer)
  src/world/models/mapModels.ts        o que o jogo lê

Uso (na raiz do projeto):
  node --experimental-strip-types tools/blender/medidas.mjs     (só se uma colisão ou o terreno mudou)
  blender --background --python tools/blender/build.py          (ou: pip install bpy && python tools/blender/build.py)

Editou uma peça à mão no .blend? Salve e rode com "-- --so-exportar": exporta o que está no arquivo, sem remodelar.

Eixos: o código abaixo usa os do jogo (Y para cima). No arquivo do Blender, Z é para cima.
"""
import base64, json, math, random, sys
from pathlib import Path
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
BLEND = ROOT / 'tools/blender/moonhold_mapa.blend'
OUT = ROOT / 'src/world/models/mapModels.ts'
M = json.loads((ROOT / 'tools/blender/medidas.json').read_text())
V = Vector
TO_BLENDER = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
TO_GAME = TO_BLENDER.inverted()

C = dict(cream=0xEFE6D2, orange=0xD4622A, petrol=0x2F5D62, petrolDark=0x1E3B40, mustard=0xE0A83A, ink=0x2A2622,
         inkSoft=0x47413A, metal=0x9A968C, metalDark=0x6E6B64, rock=0x8A877F, rockDark=0x6F6C66, rockLight=0xA3A199,
         dust=0xBDB9AE, foil=0xC98F3A)


def rgb(h): return np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255], float)
def mix(a, b, t): return a + (b - a) * max(0., min(1., t))


# ------------------------------------------------------------------ arquivo

def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def to_object(name, bm):
    """bmesh em eixos do jogo -> objeto do Blender (Z para cima)."""
    bm.transform(TO_BLENDER)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    col.objects.link(ob)
    return ob


def apply(ob, kind, **kw):
    m = ob.modifiers.new(kind, kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.context.view_layer.objects.active = ob
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
    ob.modifiers.clear()
    old, ob.data = ob.data, me
    bpy.data.meshes.remove(old)


def back(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.transform(TO_GAME)
    return bm


def store(ob, bm):
    bm.transform(TO_BLENDER); bm.to_mesh(ob.data); bm.free(); ob.data.update()


# ------------------------------------------------------------------ chão

class Ground:
    def __init__(self, g, facing=0.):
        self.step = g['step']; self.f = facing
        self.h = {(round(x / self.step), round(z / self.step)): y for x, z, y in g['points']}
        self.n = max(k[0] for k in self.h)

    def __call__(self, x, z):
        c, s = math.cos(self.f), math.sin(self.f)
        x, z = x * c + z * s, -x * s + z * c
        x, z = (max(-self.n, min(self.n - 1e-6, v / self.step)) for v in (x, z))
        i, j = math.floor(x), math.floor(z); u, v = x - i, z - j
        a, b, c2, d = (self.h[(i + p, j + q)] for p, q in ((0, 0), (1, 0), (0, 1), (1, 1)))
        return (a * (1 - u) + b * u) * (1 - v) + (c2 * (1 - u) + d * u) * v


# ------------------------------------------------------------------ pintura

def rays(n=28):
    out = []
    for i in range(n):
        y = 1 - (i + .5) / n; r = math.sqrt(1 - y * y); a = i * 2.39996
        out.append((r * math.cos(a), y, r * math.sin(a)))
    return out
RAYS = rays()


def shade(bm, ground=None, reach=3.):
    """Luz ambiente por face: o quanto de céu ela vê (cantos e frestas escurecem)."""
    tree = BVHTree.FromBMesh(bm); out = []
    for f in bm.faces:
        n = f.normal; t = n.orthogonal().normalized(); b = n.cross(t); o = f.calc_center_median() + n * .02
        clear = 0.
        for x, y, z in RAYS:
            d = t * x + n * y + b * z
            hit = tree.ray_cast(o, d, reach)[3]
            k = 1. if hit is None else hit / reach
            if ground and d.y < 0:
                p = o + d * min(reach, 1.2)
                if p.y < ground(p.x, p.z): k = min(k, .35)
            clear += k
        out.append(clear / len(RAYS))
    return out


def paint(ob, bm, colors):
    """Cor por face, guardada como atributo do Blender (aparece no modo Solid > Attribute)."""
    bm.faces.ensure_lookup_table()
    layer = bm.loops.layers.color.get('Cor') or bm.loops.layers.color.new('Cor')
    for f, c in zip(bm.faces, colors):
        for l in f.loops: l[layer] = (*(np.clip(c, 0, 255) / 255), 1.)
    store(ob, bm)
    ob.data.color_attributes.active_color = ob.data.color_attributes['Cor']


# ------------------------------------------------------------------ rocha

def blob(bm, at, size, rot=None, level=2):
    m = Matrix.Translation(V(at)) @ (rot or Matrix()) @ Matrix.Diagonal((*size, 1))
    bmesh.ops.create_icosphere(bm, subdivisions=level, radius=1, matrix=m)


def column(bm, x, z, r, y0, y1, flare=1.25, seg=28):
    rows = []
    for k, (y, s) in enumerate(((y0, flare), (y0 + (y1 - y0) * .45, 1 + (flare - 1) * .45), (y1 - .7, 1.04), (y1, 1.0))):
        rows.append([bm.verts.new((x + math.cos(a) * r * s, y, z + math.sin(a) * r * s)) for a in (i / seg * math.tau for i in range(seg))])
    for lo, hi in zip(rows, rows[1:]):
        for i in range(seg): bm.faces.new((lo[i], hi[i], hi[(i + 1) % seg], lo[(i + 1) % seg]))
    bm.faces.new(rows[0]); bm.faces.new(list(reversed(rows[-1])))


def chisel(bm, rng, cuts, radius, depth, flat=.55):
    """Lascas: escolhe um ponto, apoia um plano e corta o que passa dele. É o que dá quina de pedra partida."""
    bm.normal_update()
    vs = list(bm.verts); pts = np.array([v.co[:] for v in vs]); nor = np.array([v.normal[:] for v in vs])
    for _ in range(cuts):
        i = rng.randrange(len(vs)); n = vs[i].normal.copy()
        n = V((n.x + rng.uniform(-.3, .3), n.y * flat + rng.uniform(-.2, .2), n.z + rng.uniform(-.3, .3))).normalized()
        r = radius * rng.uniform(.6, 1.3); p = V(pts[i]) - n * depth * rng.uniform(.35, 1.)
        rel = pts - np.array(p[:]); over = rel @ np.array(n[:]); near = np.linalg.norm(pts - pts[i], axis=1) < r
        sel = near & (over > 0) & (nor @ np.array(n[:]) > .3)  # só a face virada para o corte
        pts[sel] -= np.outer(over[sel], np.array(n[:]))
    for v, p in zip(vs, pts): v.co = p


def add_core(bm, spheres=(), columns=(), capsules=()):
    """O que o jogador toca nunca fica oco: um miolo facetado, um pouco menor que a colisão, entra na pedra antes de fundir."""
    for x, y, z, r in spheres: blob(bm, (x, y, z), (r,) * 3, Matrix.Rotation(x * 1.7 + z, 4, 'Y') @ Matrix.Rotation(y + x, 4, 'X'), level=1)
    for a, b, r in capsules:
        a, b = V(a), V(b); n = max(2, math.ceil((b - a).length / (r * .7)))
        for i in range(n + 1): blob(bm, a.lerp(b, i / n), (r,) * 3, Matrix.Rotation(i * 1.9, 4, 'Y'), level=1)
    for x, z, r, y0, top in columns: column(bm, x, z, r, y0, top, flare=1.05, seg=11)


def sculpt(name, build, voxel, target, seed, cuts, cut_radius, cut_depth, rough=.1, treads=(), carve=None, ground=None, bury=.5, tone=0., core=None):
    rng = random.Random(seed)
    bm = bmesh.new(); build(bm)
    ob = to_object(name, bm)
    apply(ob, 'REMESH', mode='VOXEL', voxel_size=voxel)
    if carve:
        cb = bmesh.new(); carve(cb); cutter = to_object(name + '-vao', cb)
        apply(cutter, 'REMESH', mode='VOXEL', voxel_size=voxel)
        apply(ob, 'BOOLEAN', operation='DIFFERENCE', object=cutter, solver='EXACT')
        bpy.data.collections.remove(cutter.users_collection[0]); bpy.data.objects.remove(cutter)
    bm = back(ob); bm.normal_update()
    off = V((seed * 7.3, seed * 1.7, seed * 3.1))
    for v in bm.verts:  # erosão larga + camadas horizontais
        n = noise.fractal(v.co * .34 + off, 1., 2., 3)
        layer = noise.cell(V((0, math.floor(v.co.y / .85 + .35 * noise.noise(v.co * .2 + off)), seed)))
        v.co += v.normal * (n * rough - abs(v.normal.y - 1) * (.5 + .5 * layer) * rough * .55)
    chisel(bm, rng, cuts, cut_radius, cut_depth)

    def level():
        for v in bm.verts:
            for x, z, r, top in treads:
                d = math.hypot(v.co.x - x, v.co.z - z)
                if d < r * 1.03 and abs(v.co.y - top) < .55: v.co.y = top
    level()
    if core: add_core(bm, **core)
    store(ob, bm)
    apply(ob, 'REMESH', mode='VOXEL', voxel_size=voxel * .8)  # funde o miolo e desfaz dobra de lasca
    apply(ob, 'DECIMATE', decimate_type='COLLAPSE', ratio=min(1., target / (2 * len(ob.data.vertices))), use_collapse_triangulate=True)
    bm = back(ob); level()
    if ground:
        deep = {v for v in bm.verts if v.co.y < ground(v.co.x, v.co.z) - bury}  # só some a face inteira debaixo da terra
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v in deep for v in f.verts)], context='FACES')
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.normal_update()
    ao = shade(bm, ground); colors = []
    for f, k in zip(bm.faces, ao):
        c = f.calc_center_median(); up = f.normal.y
        band = noise.cell(V((3, math.floor(c.y / .85 + .35 * noise.noise(c * .2 + off)), seed)))
        base = mix(mix(rgb(C['rockDark']), rgb(C['rock']), .55 + .5 * band + tone), rgb(C['rockLight']), .45 * max(0, noise.noise(c * .5 + off)))
        base = mix(base, rgb(C['dust']), (up - .5) / .32)
        near = 0. if not ground else 1 - (c.y - ground(c.x, c.z)) / .7
        base = mix(base, rgb(C['dust']), .7 * near)
        colors.append(base * (.5 + .56 * min(1., k * 1.25)))
    paint(ob, bm, colors)
    ob['quina'] = 0.
    return ob


def loose_rock(i):
    """Rocha solta de raio 1: gorda, erodida, cada variante com outra proporção."""
    rng = random.Random(40 + i)
    shape = [(1.04, .9, .98), (.98, 1.05, .9), (1.1, .76, 1.), (.94, .96, 1.08), (1.06, .84, .88)][i]
    def build(bm):
        blob(bm, (0, 0, 0), shape, level=4)
        for _ in range(3):  # ombros: tira a cara de bola
            a = rng.uniform(0, math.tau); blob(bm, (math.cos(a) * .42, rng.uniform(-.35, .2), math.sin(a) * .42), (rng.uniform(.5, .66),) * 3, level=3)
    ob = sculpt(f'rock-{i + 1}', build, .075, 150, 40 + i, 16, .95, .17, rough=.09)
    bm = back(ob)  # cabe na esfera de colisão do jogo (0,88 do raio)
    far = sum(sorted((v.co.length for v in bm.verts), reverse=True)[:12]) / 12
    for v in bm.verts:
        v.co *= 1.04 / far
        if v.co.length < .84: v.co *= .84 / max(.01, v.co.length)
    store(ob, bm)
    return ob


def crag():
    d = M['crag']; ox, oz, oy = d['at']['x'], d['at']['z'], d['ground']['base']; g = Ground(d['ground'])
    treads = [(s['x'] - ox, s['z'] - oz, s['radius'], s['top'] - oy) for s in d['shelves']]
    def build(bm):
        for x, z, y, r in d['blocks']: blob(bm, (x - ox, y - oy, z - oz), (r * 1.02,) * 3, level=3)
        for x, z, r, top in treads: column(bm, x, z, r * 1.02, min(g(x, z), g(x + r, z), g(x - r, z), g(x, z + r), g(x, z - r)) - 2, top)
    core = dict(spheres=[(x - ox, y - oy, z - oz, r * .96) for x, z, y, r in d['blocks']], columns=[(x, z, r * .95, g(x, z) - 2, top) for x, z, r, top in treads])
    return sculpt('crag', build, .28, 3400, 7, 170, 2.4, .5, rough=.3, treads=treads, ground=g, core=core)


def mesa():
    d = M['mesa']; oy = d['ground']['base']; g = Ground(d['ground']); r, top = d['radius'], d['top'] - oy
    def build(bm):
        column(bm, 0, 0, r * 1.02, d['baseY'] - oy - 1.5, top, flare=1.32)
        for a, y, s in ((.4, .42, 1.5), (2.3, .3, 1.8), (4.1, .55, 1.35), (5.3, .2, 1.7), (3.2, .12, 1.6)):
            blob(bm, (math.cos(a) * r * .84, y * top, math.sin(a) * r * .84), (s, s * 1.5, s), level=3)
    return sculpt('mesa', build, .2, 1500, 11, 90, 1.8, .4, rough=.2, treads=[(0, 0, r, top)], ground=g, core=dict(columns=[(0, 0, r * .96, -1.5, top)]))


def pocket():
    d = M['pocket']; g = Ground(d['ground'])
    def build(bm):
        for s in d['slabs']:
            t = s['tilt']; rot = Matrix.Rotation(.07, 4, 'X') @ Matrix.Rotation(t * .65, 4, 'Y') @ Matrix.Rotation(t, 4, 'Z')
            blob(bm, s['at'], [k * .97 for k in s['size']], rot, level=3)
            x, y, z = s['at']
            if y < 2 and s['size'][0] > 1: blob(bm, (x * 1.03, min(y, g(x, z)) - .9, z), (s['size'][0], 1.9, s['size'][2]), rot, level=3)  # raiz: o chão cai do lado oeste
    def carve(bm):  # a passagem, do tamanho do que a colisão deixa livre
        blob(bm, (0, 1.2, 1.6), (1.5, 1.95, 4.2), level=4)
        blob(bm, (0, 2.0, -.2), (1.45, 1.1, 2.1), level=3)
    walls = [((s * 2.85, h, -2), (s * 2.85, h, 2), 1.3) for s in (-1, 1) for h in (.36, 2.47)] + [((s * 4, .3, 1.5), (s * 5, 0, -2), 1.3) for s in (-1, 1)]
    walls += [((-2, h, -3), (2, h, -3), 1.1) for h in (.3, 1.4, 2.5)] + [((-2, 4.23, z), (2, 4.23, z), 1.) for z in (-2, 0, 2)]
    return sculpt('pocket', build, .2, 2500, 5, 130, 1.8, .45, rough=.18, carve=carve, ground=g, tone=-.05, core=dict(capsules=walls))


# ------------------------------------------------------------------ peças feitas por gente

class Kit:
    """Junta peças simples com cor e chanfro; cada uma lembra a cor até a pintura."""
    def __init__(self, name):
        self.name = name; self.bm = bmesh.new(); self.ids = []; self.layer = self.bm.faces.layers.int.new('cor')

    def add(self, part, color, m=None, bevel=0., segs=1):
        if bevel:
            sharp = [e for e in part.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .6]
            bmesh.ops.bevel(part, geom=sharp, offset=bevel, segments=segs, affect='EDGES', clamp_overlap=True)
        if m:
            part.transform(m)
            if m.determinant() < 0: bmesh.ops.reverse_faces(part, faces=part.faces)
        me = bpy.data.meshes.new('t'); part.to_mesh(me); part.free()
        before = len(self.bm.faces); self.bm.from_mesh(me); bpy.data.meshes.remove(me)
        self.bm.faces.ensure_lookup_table()
        if color not in self.ids: self.ids.append(color)
        for f in self.bm.faces[before:]: f[self.layer] = self.ids.index(color)

    def box(self, at, size, color, rot=(0, 0, 0), bevel=.03):
        p = bmesh.new(); bmesh.ops.create_cube(p, size=1, matrix=Matrix.Diagonal((*size, 1)))
        self.add(p, color, place(at, rot), bevel)

    def tube(self, a, b, r, color, r2=None, seg=10, bevel=0.):
        a, b = V(a), V(b); d = b - a; p = bmesh.new()
        bmesh.ops.create_cone(p, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=d.length)
        self.add(p, color, Matrix.Translation((a + b) / 2) @ V((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4(), bevel)

    def cable(self, pts, r, color, seg=6):
        for a, b in zip(pts, pts[1:]): self.tube(a, b, r, color, seg=seg)

    def lathe(self, profile, seg, color, m=None, warp=None, closed=False):
        """Perfil (raio, altura) girado em volta de Y."""
        p = bmesh.new(); rows = []
        for r, y in profile:
            row = []
            for i in range(seg):
                a = i / seg * math.tau; k = warp(a, r, y) if warp else (r, y)
                row.append(p.verts.new((math.sin(a) * k[0], k[1], math.cos(a) * k[0])))
            rows.append(row)
        pairs = list(zip(rows, rows[1:])) + ([(rows[-1], rows[0])] if closed else [])
        for lo, hi in pairs:
            for i in range(seg): p.faces.new((lo[i], lo[(i + 1) % seg], hi[(i + 1) % seg], hi[i]))
        if not closed:
            if profile[0][0] > .01: p.faces.new(list(reversed(rows[0])))
            if profile[-1][0] > .01: p.faces.new(rows[-1])
        bmesh.ops.remove_doubles(p, verts=p.verts, dist=1e-5)
        self.add(p, color, m)

    def ring(self, at, big, small, color, rot=(0, 0, 0), seg=24, minor=6):
        prof = [(big + small * math.cos(a), small * math.sin(a)) for a in (i / minor * math.tau for i in range(minor))]
        self.lathe(prof, seg, color, place(at, rot), closed=True)

    def finish(self, ground=None, crease=.6, wear=.1, dusty=.6, reach=1.6, burn=None, tint=None):
        self.bm.normal_update()  # pinta por face inteira; só vira triângulo na exportação
        ids = [f[self.layer] for f in self.bm.faces]; ao = shade(self.bm, ground, reach); colors = []
        for f, i, k in zip(self.bm.faces, ids, ao):
            c = f.calc_center_median(); col = rgb(self.ids[i])
            col = col * (1 + wear * noise.noise(c * 1.7))
            low = 1 - (c.y - (ground(c.x, c.z) if ground else 0)) / .55
            grime = dusty * max(low * .75, (f.normal.y - .7) * 1.1 if ground else 0)
            col = mix(col, rgb(C['dust']), min(.7, grime))
            if burn: col = mix(col, rgb(C['ink']), burn(c))
            if tint: col = tint(c, f.normal, col, self.ids[i])
            colors.append(col * (.56 + .5 * min(1., max(k, .7 if self.ids[i] == CAVE_LO else 0) * 1.2)))
        ob = to_object(self.name, self.bm); bm = back(ob); paint(ob, bm, colors); ob['quina'] = crease
        return ob


def place(at, rot=(0, 0, 0)):
    """Mesma ordem de rotação do three.js ('XYZ')."""
    return Matrix.Translation(V(at)) @ Matrix.Rotation(rot[0], 4, 'X') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[2], 4, 'Z')


def polar(a, r, y): return (math.sin(a) * r, y, math.cos(a) * r)


def chawla():
    d = M['chawla']; R, H = d['radius'], d['height']; g = Ground(d['ground'], d['facing']); k = Kit('chawla'); rng = random.Random(9)
    cream, metal, dark = C['cream'], C['metal'], C['metalDark']
    # Casco em degraus: sapata, cintas e quina de cima chanfrada.
    k.lathe([(R * 1.05, -.35), (R * 1.05, .3), (R * 1.02, .38)], 40, dark)
    k.lathe([(R * .985, .36), (R * .985, 1.0), (R * 1.0, 1.04), (R * 1.0, H - .34), (R * .965, H - .12), (R * .93, H - .02), (R * .9, H)], 40, cream)  # tampa inteira: o teto é uma chapa só
    k.lathe([(R * 1.0, 1.9), (R * 1.022, 1.93), (R * 1.022, 2.2), (R * 1.0, 2.23)], 40, C['mustard'])
    k.ring((0, H - .1, 0), R * .985, .07, metal, seg=40)
    k.ring((0, .98, 0), R * 1.0, .045, metal, seg=40)
    windows = [i / 6 * math.tau + math.pi / 6 for i in range(6)]
    gap = lambda a, b: abs((a - b + math.pi) % math.tau - math.pi)
    for i in range(20):  # nervuras, fora das janelas e da porta
        a = (i + .5) / 20 * math.tau
        if gap(a, 0) < .62 or any(gap(a, w) < .13 for w in windows): continue
        for y, h in ((1.45, .8), (2.58, .62)): k.box(polar(a, R * 1.005, y), (.09, h, .08), cream, (0, a, 0), .02)
    for a in windows:  # aro parafusado e pala
        p = bmesh.new(); bmesh.ops.create_cone(p, cap_ends=False, segments=18, radius1=.4, radius2=.33, depth=.14)
        k.add(p, metal, Matrix.Translation(V(polar(a, R * 1.0 + .05, H * .42))) @ Matrix.Rotation(a, 4, 'Y'))
        k.box(polar(a, R + .1, H * .42 + .42), (.74, .05, .26), C['orange'], (.0, a, 0), .02)
    # Entrada: batentes, verga, e a caixa por onde a porta corre.
    for x in (-.74, .8): k.box((x, 1.18, R + .06), (.2, 2.42, .62), metal, bevel=.04)
    k.box((.03, 2.5, R + .08), (2.05, .3, .74), metal, bevel=.05)
    k.box((.03, 2.72, R + .3), (2.3, .07, 1.05), C['orange'], (.12, 0, 0), .025)
    k.box((.03, 1.1, R - .1), (1.36, 2.2, .1), C['inkSoft'], bevel=0)
    for y in (.5, 1.1, 1.7): k.box((.03, y, R - .04), (1.3, .05, .05), dark, bevel=0)
    k.box((-1.48, 1.14, R + .27), (1.32, 2.36, .1), cream, bevel=.03)
    k.box((-1.48, 1.14, R - .28), (1.32, 2.36, .66), cream, bevel=.03)
    k.box((-1.48, 2.36, R + .02), (1.36, .1, .62), metal, bevel=.02); k.box((-1.48, .03, R + .02), (1.36, .14, .62), metal, bevel=.02)
    k.box((-2.16, 1.14, R - .1), (.08, 2.4, .86), metal, bevel=.02)
    for y in (.6, 1.65): k.box((-1.48, y, R + .33), (1.0, .06, .05), C['petrol'], bevel=.015)
    k.box((1.08, 1.25, R + .16), (.3, .42, .26), C['petrol'], bevel=.03); k.box((1.08, 1.32, R + .3), (.18, .12, .03), C['mustard'], bevel=0)
    k.box((.03, .06, R + .75), (1.7, .12, .95), metal, (.06, 0, 0), .03)  # degrau
    for z in (.45, .7, .95): k.box((.03, .135, R + z), (1.5, .02, .05), dark, bevel=0)
    for i in range(8):  # macacos de apoio
        a = (i + .5) / 8 * math.tau
        if gap(a, 0) < .5: continue
        k.box(polar(a, R * 1.06, .28), (.3, .5, .34), dark, (0, a, 0), .04); k.tube(polar(a, R * 1.13, -.4), polar(a, R * 1.13, .5), .08, metal)
    # Radiadores a leste, baterias e quadro elétrico a oeste.
    for i in range(7): k.box(polar(1.72 + i * .062, R + .2, 1.5), (.035, 1.5, .42), metal, (0, 1.72 + i * .062, 0), .012)
    for y in (.78, 2.2): k.box(polar(1.906, R + .18, y), (1.45, .09, .3), C['petrol'], (0, 1.906, 0), .02)
    for a, h, c in ((-1.3, .8, C['petrol']), (-1.52, .62, C['orange'])): k.box(polar(a, R + .36, g(*polar(a, R + .36, 0)[::2]) + h / 2), (.62, h, .5), c, (0, a, 0), .04)
    k.box(polar(-1.08, R + .08, 1.7), (.5, .66, .2), metal, (0, -1.08, 0), .03)
    k.cable([polar(-1.08, R + .1, 1.36), polar(-1.16, R + .22, 1.0), polar(-1.28, R + .34, .82)], .035, C['ink'])
    # Teto: chapas, respiros baixos e o pé do mastro quebrado (nada alto: dá para andar aqui em cima).
    for x, z, w, dd in ((-1.2, 1.2, 1.5, 1.2), (.9, 1.1, 1.8, 1.0), (.2, -1.6, 1.9, 1.1)): k.box((x, H + .005, z), (w, .03, dd), metal, (0, x * .1, 0), .01)
    for a in (2.4, 2.75): k.tube(polar(a, 2.55, H - .05), polar(a, 2.55, H + .16), .2, C['petrol'], .17, 14)
    # Painel solar arrancado, pendurado nas dobradiças do fundo.
    for i, (y, t) in enumerate(((2.55, .55), (1.42, .2))):
        a = 2.75; o = R + .42 + i * .32
        k.box(polar(a, o, y), (1.9, 1.2, .06), C['petrolDark'], (0, a, 0), .015)
        for u in (-.62, 0, .62): k.box((polar(a, o + .04, y)[0] + math.cos(a) * u, y, polar(a, o + .04, y)[2] - math.sin(a) * u), (.03, 1.16, .03), metal, (0, a, 0), 0)
        k.box(polar(a, o + .04, y), (1.86, .03, .03), metal, (0, a, 0), 0)
        for u in (-.6, .6): k.tube((polar(a, R, y + .55)[0] + math.cos(a) * u, y + .55, polar(a, R, 0)[2] - math.sin(a) * u), (polar(a, o, 0)[0] + math.cos(a) * u, y + .5, polar(a, o, 0)[2] - math.sin(a) * u), .035, dark, seg=6)
    # Mastro treliçado caído, na mesma linha da colisão, dobrado no meio.
    a, b = V((-R - .5, 0, .5)), V((-R - 5.5, 0, -3.5)); side = (b - a).cross(V((0, 1, 0))).normalized()
    line = [a, a.lerp(b, .3), a.lerp(b, .62) + side * .16, b]
    line = [V((p.x, g(p.x, p.z) + (.62 if i == 0 else .2 + .06 * i % .1), p.z)) for i, p in enumerate(line)]
    def corner(p, j, s=.19):
        t = j / 3 * math.tau; return p + side * math.cos(t) * s + V((0, 1, 0)) * math.sin(t) * s
    fine = [line[0].lerp(line[1], t) for t in (0, .5)] + [line[1].lerp(line[2], t) for t in (0, .33, .67)] + [line[2].lerp(line[3], t) for t in (0, .33, .67, 1)]
    for p, q in zip(fine, fine[1:]):
        for j in range(3): k.tube(corner(p, j), corner(q, j), .035, metal, seg=5); k.tube(corner(p, j), corner(q, (j + 1) % 3), .02, dark, seg=4)
    k.box(line[2], (.44, .44, .1), C['orange'], (0, math.atan2((b - a).x, (b - a).z), 0), .02)
    k.tube((-R - .55, g(-R - .55, .5) - .2, .5), (-R - .5, g(-R - .5, .5) + .7, .5), .1, metal, .07, 8)
    # Prato amassado na ponta.
    dish = place((-R - 6, g(-R - 6, -3.2) + .52, -3.2), (.5, .4, 1.0))
    dent = lambda a, r, y: (r * (1 - .16 * max(0, math.cos(a - 1.)) ** 3 * r), y + .28 * max(0, math.cos(a - 1.)) ** 4 * r * r + .03 * math.sin(a * 5) * r)
    k.lathe([(.02, -.06), (.4, .0), (.77, .17), (1.03, .4), (1., .42), (.75, .22), (.4, .06), (.02, 0)], 22, cream, dish, dent)
    for t in (0, 2.1, 4.2): k.tube(dish @ V((math.sin(t) * .7, .2, math.cos(t) * .7)), dish @ V((0, .85, 0)), .02, metal, seg=4)
    k.tube(dish @ V((0, .72, 0)), dish @ V((0, .92, 0)), .07, C['orange'], seg=8)
    # Regolito que o vento de pousos empurrou contra a sapata.
    p = bmesh.new(); n = 64; rows = []
    for j, (u, h) in enumerate(((0, 1), (.35, .72), (.72, .26), (1, -.12))):
        row = []
        for i in range(n + 1):
            a = .52 + i / n * (math.tau - 1.04); fade = min(1, i / 5, (n - i) / 5); w = .5 + .5 * noise.noise(V((math.sin(a) * 1.4, 4, math.cos(a) * 1.4)))
            r = R * 1.03 + u * (.45 + .95 * w * fade); y = h * (.2 + .34 * w) * fade; q = polar(a, r, 0)
            row.append(p.verts.new((q[0], g(q[0], q[2]) + y - .04, q[2])))
        rows.append(row)
    for lo, hi in zip(rows, rows[1:]):
        for i in range(n): p.faces.new((lo[i], hi[i], hi[i + 1], lo[i + 1]))
    k.add(p, C['dust'])
    return k.finish(g)


def tear():
    """Ponta onde o casco da ARCA-7 partiu. Eixo Z; o rasgo aponta para +Z, com a emenda em z=0."""
    R = M['wreck'][0]['radius']; k = Kit('tear'); rng = random.Random(3)
    n = 72; jag = []
    for i in range(n): # tiras irregulares: dentes altos, entalhes fundos
        jag.append(.18 + .95 * abs(noise.noise(V((i * .37, 2, 0)))) + (.55 * rng.random() if i % 3 else -.12))
    jag = [(jag[i - 1] + 2 * jag[i] + jag[(i + 1) % n]) / 4 if i % 4 else jag[i] for i in range(n)]
    bend = [.95 * noise.noise(V((math.cos(i / n * math.tau) * 1.6, math.sin(i / n * math.tau) * 1.6, 5))) + .22 for i in range(n)]
    p = bmesh.new(); cols = 6; grid = []
    for i in range(n):
        a = i / n * math.tau; row = []
        for j in range(cols):
            t = j / (cols - 1); z = -.12 + (jag[i] + .12) * t; r = R + .012 + bend[i] * t * t * .8 + .04 * math.sin(i * 1.9 + j)* t
            row.append(p.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
        grid.append(row)
    for i in range(n):
        for j in range(cols - 1): p.faces.new((grid[i][j], grid[(i + 1) % n][j], grid[(i + 1) % n][j + 1], grid[i][j + 1]))
    p.normal_update(); bmesh.ops.solidify(p, geom=p.faces[:], thickness=.06)
    k.add(p, C['cream'])
    # Dentro: parede, cavernas, longarinas partidas, piso e o anteparo do fundo.
    p = bmesh.new(); rows = [[p.verts.new((math.cos(i / 32 * math.tau) * (R - .07), math.sin(i / 32 * math.tau) * (R - .07), z)) for i in range(32)] for z in (-1.9, 0.)]
    for i in range(32): p.faces.new((rows[0][i], rows[1][i], rows[1][(i + 1) % 32], rows[0][(i + 1) % 32]))
    k.add(p, C['metalDark'])
    for z, s in ((-.1, .17), (-.95, .14), (-1.75, .14)): k.ring((0, 0, z), R - .16, s * .62, C['metal'], (math.pi / 2, 0, 0), 32, 4)
    for i in range(12):
        a = (i + .5) / 12 * math.tau; L = rng.uniform(.1, .95); r = R - .2
        k.box((math.cos(a) * r, math.sin(a) * r, (L - 1.9) / 2), (.09, .12, L + 1.9), C['metal'], (0, 0, a), .015)
    p = bmesh.new(); bmesh.ops.create_circle(p, cap_ends=True, segments=32, radius=R - .08); k.add(p, C['inkSoft'], Matrix.Translation((0, 0, -1.88)))
    k.box((0, .1, -1.82), (.95, 1.5, .08), C['petrolDark'], bevel=.04); k.ring((0, .25, -1.76), .2, .04, C['metal'], (math.pi / 2, 0, 0), 14, 5)
    for i, x in enumerate((-1.25, -.78, -.3, .2, .7, 1.2)):  # piso em tábuas de metal, cada uma partida num ponto
        L = rng.uniform(.2, .9); k.box((x, -.98, (L - 1.85) / 2), (.44, .06, L + 1.85), C['metal'] if i % 2 else C['metalDark'], (rng.uniform(-.05, .09), 0, 0), .012)
    for i in range(7):  # manta térmica e cabos soltos
        a = rng.uniform(.3, 2.8); r = R - .32; z = rng.uniform(-.5, .15)
        if i < 3: k.box((math.cos(a) * r, math.sin(a) * r, z), (.6, .1, .7), C['foil'], (rng.uniform(-.4, .4), 0, a + math.pi / 2), .04)
        else:
            q = V((math.cos(a) * r, math.sin(a) * r, z)); drop = rng.uniform(.5, 1.1); out = rng.uniform(.3, .9)
            k.cable([q, q + V((.05, -.1, out * .4)), q + V((.12, -drop * .55, out * .8)), q + V((.05, -drop, out))], .04, C['orange'] if i == 4 else C['ink'])
    def burn(c):
        r = math.hypot(c.x, c.y)
        return max(0, min(.92, .15 + c.z * .95 + .35 * noise.noise(c * 2.2))) if r > R - .02 else .28
    return k.finish(None, crease=.5, wear=.12, dusty=0, reach=1.8, burn=burn)


def fin():
    """Deriva da popa: perfil de asa, bordo de fuga rasgado, nervuras à mostra. Centro na peça antiga (0,15 x 2,2 x 2,4)."""
    k = Kit('fin'); p = bmesh.new(); prof = []
    ys = [-1.1 + i * .275 for i in range(9)]
    def edge(y):
        lead = 1.2 - .62 * (y + 1.1) / 2.2; trail = -1.2 + .16 * (y + 1.1) / 2.2
        return lead, trail + (0 if y < .1 else [.0, .5, .22, .74, .46, .9][min(5, int((y - .1) / .275))])
    for y in ys:
        a, b = edge(y); t = .13 * (1 - .35 * (y + 1.1) / 2.2); w = .1 * max(0, y) ** 2
        prof.append([p.verts.new((x + w, y, z)) for x, z in ((0, a), (t * .8, a - .22), (t, (a + b) / 2), (t * .55, b), (-t * .55, b), (-t, (a + b) / 2), (-t * .8, a - .22))])
    for lo, hi in zip(prof, prof[1:]):
        for i in range(7): p.faces.new((lo[i], lo[(i + 1) % 7], hi[(i + 1) % 7], hi[i]))
    p.faces.new(list(reversed(prof[0]))); p.faces.new(prof[-1])
    bmesh.ops.recalc_face_normals(p, faces=p.faces); k.add(p, C['cream'])
    k.box((0, -.62, .02), (.29, .34, 1.9), C['orange'], bevel=.02)
    for y in (-.2, .35, .85): k.box((.1 * max(0, y) ** 2, y, -.62), (.07, .07, 1.0), C['metal'], (.05, 0, 0), .01)
    k.box((0, -1.12, 0), (.4, .16, 2.5), C['metal'], bevel=.04)
    return k.finish(None, crease=.5, wear=.14, dusty=0, reach=.8, burn=lambda c: max(0, .55 * c.y - .3 + .5 * noise.noise(c * 2)) if c.z < .1 else .08)


# ------------------------------------------------------------------ Collins

def prism(k, pts, x0, x1, color, bevel=.03, m=None):
    """Contorno (z, y) puxado ao longo de X."""
    p = bmesh.new(); a, b = ([p.verts.new((x, y, z)) for z, y in pts] for x in (x0, x1)); n = len(pts)
    for i in range(n): p.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    p.faces.new(a); p.faces.new(b); bmesh.ops.recalc_face_normals(p, faces=p.faces)
    k.add(p, color, m, bevel)


def arch(cz, cy, r, n=12, a0=0., a1=math.pi): return [(cz + math.cos(a0 + (a1 - a0) * i / n) * r, cy + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + 1)]


def strap(k, pts, x, width, thick, color):
    """Cinta sobre um contorno aberto (z, y), com espessura para fora."""
    p = bmesh.new(); rows = []
    for i, (z, y) in enumerate(pts):
        q0, q1 = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]; t = V((q1[0] - q0[0], q1[1] - q0[1])).normalized(); n = (t.y, -t.x)
        rows.append([p.verts.new((x + s * width / 2, y + n[1] * o, z + n[0] * o)) for s, o in ((-1, -.02), (-1, thick), (1, thick), (1, -.02))])
    for a, b in zip(rows, rows[1:]):
        for i in range(4): p.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
    p.faces.new(rows[0]); p.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(p, faces=p.faces); k.add(p, color)


def porthole(k, x, y, z, r, brow=True):
    k.lathe([(r + .09, 0), (r + .09, .05), (r + .05, .1), (r + .01, .08), (r, 0)], 20, C['metal'], Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    for i in range(6): a = i / 6 * math.tau + .5; k.box((x + math.cos(a) * (r + .065), y + math.sin(a) * (r + .065), z + .09), (.035, .035, .025), C['metalDark'], (0, 0, a), 0)
    if brow: prism(k, [(z, y + r + .1), (z + .16, y + r + .05), (z + .16, y + r + .09), (z, y + r + .15)], x - r - .1, x + r + .1, C['orange'], 0)


def wheel(k, at, r, color, rot=(0, 0, 0), spokes=3, small=.025):
    m = place(at, rot); prof = [(r + small * math.cos(a), small * math.sin(a)) for a in (i / 5 * math.tau for i in range(5))]
    k.lathe(prof, 14, color, m, closed=True)
    for i in range(spokes): a = i / spokes * math.tau; k.tube(m @ V((0, 0, 0)), m @ V((math.sin(a) * r, 0, math.cos(a) * r)), small * .7, color, seg=5)
    k.tube(m @ V((0, -.05, 0)), m @ V((0, .03, 0)), small * 1.6, color, seg=6)


def canteen():
    """Cozinha num pedaço de fuselagem: arcos por fora, toldo de pano, mesa de bandejas da ARCA-7."""
    k = Kit('canteen'); cream, metal, dark, petrol, orange = C['cream'], C['metal'], C['metalDark'], C['petrol'], C['orange']
    roof = arch(-.55, 1.42, .85, 14)
    prism(k, [(.3, .16), (.3, 1.42)] + roof[1:-1] + [(-1.4, 1.42), (-1.4, .16)], -1.36, 1.36, cream, .05)
    for z in (.1, -1.2): k.box((0, .08, z), (2.7, .16, .22), dark, bevel=.03)
    for a, b in ((-1.3, -.7), (-.7, 0), (0, .7), (.7, 1.3)): strap(k, arch(-.55, 1.42, .85, 12, .16, math.pi - .16), (a + b) / 2, b - a - .1, .045, orange)
    for x in (-1.33, -.7, 0, .7, 1.33): strap(k, arch(-.55, 1.42, .85, 14), x, .1, .075, metal)
    for x in (-1.33, -.55, .55, 1.33): k.box((x, .8, .32), (.09, 1.26, .07), cream, bevel=.015)
    for x in (-1.33, -.7, 0, .7, 1.33): k.box((x, .8, -1.42), (.09, 1.26, .07), cream, bevel=.015)
    for z, x, s in ((.315, 0, (2.72, .2, .05)), (-1.415, 0, (2.72, .2, .05)), (-.55, 1.375, (.05, .2, 1.7)), (-.55, -1.375, (.05, .2, 1.7))): k.box((x, .42, z), s, petrol, bevel=.012)
    for x in (-.95, .95): porthole(k, x, 1.05, .3, .21)
    # Janela de servir: moldura, balcão com mão-francesa e a persiana enrolada.
    for x in (-.45, .45): k.box((x, 1.05, .35), (.08, .66, .12), metal, bevel=.015)
    for y in (.75, 1.35): k.box((0, y, .35), (.98, .07, .12), metal, bevel=.015)
    k.box((0, .79, .5), (1.06, .055, .32), C['cream'], bevel=.02)
    for x in (-.4, .4): k.tube((x, .52, .34), (x, .76, .6), .022, dark, seg=5)
    k.tube((-.42, 1.29, .39), (.42, 1.29, .39), .05, dark, seg=8)
    # Toldo: seis tiras de pano com barriga e barra recortada, preso em dois braços.
    n = 24; W = 2.16; p = bmesh.new(); rows = []
    prof = [(.36, 1.6), (.52, 1.55), (.7, 1.485), (.86, 1.42), (.93, 1.39), (.94, 1.3), (.935, 1.24)]
    for j, (z, y) in enumerate(prof):
        row = []
        for i in range(n + 1):
            u = i / 4; s = abs(math.sin(u * math.pi)); sag = -.035 * s * (1 if j in (1, 2, 3) else 0)
            row.append(p.verts.new(((i / n - .5) * W, y + sag - (.05 * s if j == 6 else 0), z)))
        rows.append(row)
    for r0, r1 in zip(rows, rows[1:]):
        for i in range(n): p.faces.new((r0[i], r1[i], r1[i + 1], r0[i + 1]))
    p.normal_update(); bmesh.ops.solidify(p, geom=p.faces[:], thickness=.025)
    q = p.copy()
    odd = lambda f: math.floor((f.calc_center_median().x / W + .5) * 6) % 2
    bmesh.ops.delete(p, geom=[f for f in p.faces if odd(f)], context='FACES'); bmesh.ops.delete(q, geom=[f for f in q.faces if not odd(f)], context='FACES')
    k.add(p, cream); k.add(q, orange)
    for x in (-1.04, 1.04): k.tube((x, 1.2, .32), (x, 1.37, .9), .022, metal, seg=5)
    k.tube((-1.08, 1.375, .9), (1.08, 1.375, .9), .022, metal, seg=6)
    # Ponta direita: escotilha de carga. Fundo: grade, painel e canos.
    k.lathe([(.46, 0), (.46, .06), (.4, .09)], 18, metal, place((1.36, 1.2, -.55), (0, 0, -math.pi / 2)))
    k.lathe([(.37, .05), (.35, .11), (.2, .14)], 18, cream, place((1.36, 1.2, -.55), (0, 0, -math.pi / 2))); wheel(k, (1.54, 1.2, -.55), .15, orange, (0, 0, -math.pi / 2))
    k.box((-.35, 1.05, -1.43), (.56, .5, .06), metal, bevel=.02)
    for i in range(5): k.box((-.35, .88 + i * .085, -1.47), (.46, .03, .05), dark, (.5, 0, 0), 0)
    k.box((.36, .95, -1.44), (.4, .62, .09), petrol, bevel=.03); k.box((.36, 1.1, -1.49), (.2, .1, .02), C['mustard'], bevel=0)
    for x in (.98, 1.12): k.cable([(x, .2, -1.45), (x, 1.5, -1.46), (x, 1.95, -1.28)], .032, orange if x < 1 else metal)
    # Chaminé com chapéu.
    k.lathe([(.24, 2.02), (.24, 2.16), (.15, 2.24), (.125, 2.6), (.15, 2.62), (.15, 2.68)], 12, metal, place((.8, 0, -.6)))
    for i in range(3): a = i / 3 * math.tau; k.tube((.8 + math.sin(a) * .12, 2.66, -.6 + math.cos(a) * .12), (.8 + math.sin(a) * .16, 2.8, -.6 + math.cos(a) * .16), .012, dark, seg=4)
    k.lathe([(.23, 2.77), (.23, 2.79), (.06, 2.87)], 12, dark, place((.8, 0, -.6)))
    k.box((-.85, 2.3, -.62), (.5, .16, .4), metal, bevel=.03); k.tube((-.85, 2.36, -.62), (-.85, 2.44, -.62), .14, dark, seg=12)
    # Mesa de duas pranchas e bancos dobráveis.
    for z in (1.15, 1.45): k.box((0, .7, z), (1.5, .07, .28), metal, bevel=.02)
    for x in (-.5, .5):
        k.box((x, .65, 1.3), (.07, .05, .56), dark, bevel=.01)
        for s in (-1, 1): k.tube((x, .64, 1.3 + s * .2), (x, .02, 1.3 - s * .24), .028, dark, seg=6); k.box((x, .02, 1.3 - s * .24), (.1, .035, .12), dark, bevel=0)
    k.tube((-.5, .33, 1.3), (.5, .33, 1.3), .02, dark, seg=6)
    for z in (.82, 1.78):
        k.box((0, .42, z), (1.4, .06, .27), petrol, bevel=.02)
        for x in (-.52, .52): k.cable([(x, .4, z - .1), (x, .02, z - .12), (x, .02, z + .12), (x, .4, z + .1)], .022, dark, 5)
    return k.finish(None, crease=.55, wear=.07, dusty=.45, reach=1.)


def workshop():
    """Oficina do Cadó: módulo de chapa ondulada, porta de correr, guindaste e a bobina de Gagarin."""
    k = Kit('workshop'); cream, metal, dark, petrol, orange, ink, mus = (C[c] for c in ('cream', 'metal', 'metalDark', 'petrol', 'orange', 'inkSoft', 'mustard'))
    k.box((0, 1.06, -.15), (2.54, 1.84, 1.94), cream, bevel=.04); k.box((0, .1, -.15), (2.62, .2, 2.02), dark, bevel=.03)
    for i in range(9):
        x = -1.12 + i * .28; k.box((x, 1.28, -1.13), (.12, 1.2, .05), cream, bevel=.012)
    for i in range(6):
        z = -.9 + i * .3
        for s in (-1, 1):
            if s > 0 and abs(z + .2) < .36: continue
            k.box((s * 1.28, 1.28, z), (.05, 1.2, .13), cream, bevel=.012)
    for z, x, s in ((.83, 0, (2.6, .2, .05)), (-1.13, 0, (2.6, .2, .06)), (-.15, 1.285, (.06, .2, 2.0)), (-.15, -1.285, (.06, .2, 2.0))): k.box((x, .58, z), s, petrol, bevel=.012)
    for x in (-1.26, 1.26):
        for z in (-1.11, .81): k.box((x, 1.02, z), (.12, 1.98, .12), metal, bevel=.02)
    # Telhado: chapa com nervuras e calha na frente.
    r = place((0, 2.09, -.15), (-.08, 0, 0)); k.box((0, 2.09, -.15), (2.8, .1, 2.3), orange, (-.08, 0, 0), .03)
    for i in range(8): q = r @ V((-1.22 + i * .35, .06, 0)); k.box(q, (.07, .05, 2.26), orange, (-.08, 0, 0), .012)
    k.box((0, 2.12, 1.02), (2.84, .1, .1), metal, bevel=.025); k.cable([(1.36, 2.1, 1.0), (1.36, 1.98, .93), (1.36, .1, .9)], .03, metal)
    # Porta de correr meio aberta, no trilho.
    k.box((-.6, .84, .84), (.84, 1.52, .04), ink, bevel=0)
    for x in (-1.03, -.17): k.box((x, .86, .87), (.08, 1.6, .1), metal, bevel=.015)
    k.box((-.6, 1.68, .9), (1.3, .1, .14), metal, bevel=.02)
    k.box((-.86, .85, .92), (.52, 1.5, .05), petrol, bevel=.015)
    for y in (.4, .85, 1.3): k.box((-.86, y, .95), (.44, .07, .03), petrol, bevel=0)
    k.box((-.66, .9, .965), (.04, .26, .04), mus, bevel=0)
    for x in (-1.04, -.7): k.tube((x, 1.68, .985), (x, 1.68, .96), .05, dark, seg=10)
    k.box((-.6, .05, 1.02), (.95, .1, .32), metal, bevel=.02)
    # Janela com moldura, travessas e pala.
    for x in (.17, .93): k.box((x, 1.35, .88), (.07, .6, .1), metal, bevel=.012)
    for y in (1.09, 1.61): k.box((.55, y, .88), (.86, .07, .12), metal, bevel=.012)
    k.box((.55, 1.35, .9), (.035, .46, .03), metal, bevel=0); k.box((.55, 1.35, .9), (.7, .035, .03), metal, bevel=0)
    prism(k, [(.86, 1.72), (1.08, 1.64), (1.08, 1.68), (.86, 1.78)], .1, 1.0, petrol, 0)
    # Duto do ventilador na parede direita.
    p = bmesh.new(); bmesh.ops.create_cone(p, cap_ends=False, segments=16, radius1=.3, radius2=.24, depth=.16); k.add(p, metal, place((1.33, 1.35, -.2), (0, math.pi / 2, 0)))
    p = bmesh.new(); bmesh.ops.create_circle(p, cap_ends=True, segments=16, radius=.26); k.add(p, ink, place((1.28, 1.35, -.2), (0, math.pi / 2, 0)))
    for a in (0, math.pi / 2): k.box((1.4, 1.35, -.2), (.02, .02 if a else .5, .5 if a else .02), dark, bevel=0)
    # Guindaste: poste com colar, lança em treliça, guincho e gancho.
    k.lathe([(.16, 2.12), (.16, 2.2), (.085, 2.26), (.075, 3.0), (.11, 3.02), (.11, 3.16), (.03, 3.2)], 10, metal, place((1.0, 0, -.8)))
    for y in (3.1, 2.92): k.tube((1.0, y, -.78), (1.0, 3.2, .62), .028, metal, seg=6)
    for i in range(4): z = -.55 + i * .28; k.tube((1.0, 3.1 + (z + .78) * .07, z), (1.0, 2.94 + (z + .92) * .2, z + .14), .014, dark, seg=4)
    k.tube((.86, 2.72, -.8), (1.14, 2.72, -.8), .09, orange, seg=10); k.box((1.0, 2.72, -.8), (.2, .22, .12), dark, bevel=.015)
    k.tube((.96, 3.2, .57), (1.04, 3.2, .57), .06, dark, seg=10); k.tube((1.0, 3.16, .6), (1.0, 2.62, .6), .01, ink, seg=4)
    k.box((1.0, 2.56, .6), (.09, .15, .07), orange, bevel=.02)
    k.cable([(1.0 + .07 * math.sin(a) + 0, 2.4 + .07 * math.cos(a), .6) for a in (0, .8, 1.6, 2.4, 3.2, 4.0)], .016, metal, 5); k.tube((1.0, 2.5, .6), (1.0, 2.47, .6), .016, metal, seg=5)
    # Bobina: isolador de discos com enrolamento de cobre.
    c = place((-1.02, 0, -.85)); k.lathe([(.24, 2.05), (.24, 2.14), (.13, 2.2)], 12, metal, c)
    k.lathe([(.13, 2.18)] + [q for i in range(4) for q in ((.12 - i * .01, 2.26 + i * .2), (.12 - i * .01, 2.3 + i * .2), (.17 - i * .01, 2.33 + i * .2), (.12 - i * .01, 2.37 + i * .2))] + [(.07, 3.06), (.1, 3.12)], 12, petrol, c)
    for j in range(5): k.ring((-1.02, 2.41 + .14 * j, -.85), .19, .03, orange, seg=14, minor=5)
    k.cable([(-.84, 2.42, -.85), (-.72, 2.2, -.9), (-.72, 2.14, -1.2), (-.72, .2, -1.2)], .03, orange)
    # Placa da oficina: um martelo de verdade preso em dois braços.
    h = place((-.54, 2.66, .8), (0, 0, -.64)); t = lambda p: h @ V(p)
    k.tube(t((0, -.56, 0)), t((0, .36, 0)), .05, ink, .058, 8); k.tube(t((0, -.57, 0)), t((0, -.2, 0)), .072, orange, .062, 8)
    p = bmesh.new(); bmesh.ops.create_cube(p, size=1, matrix=Matrix.Diagonal((.36, .24, .22, 1))); k.add(p, mus, h @ Matrix.Translation((.02, .46, 0)), .03)
    k.tube(t((.18, .46, 0)), t((.27, .46, 0)), .085, mus, seg=10); k.tube(t((.27, .46, 0)), t((.35, .46, 0)), .135, mus, seg=10, bevel=.02)
    p = bmesh.new(); bmesh.ops.create_cone(p, cap_ends=True, segments=4, radius1=.17, radius2=.05, depth=.24); k.add(p, mus, h @ Matrix.Translation((-.27, .44, 0)) @ Matrix.Rotation(-math.pi / 2, 4, 'Y') @ Matrix.Diagonal((.55, 1, 1, 1)) @ Matrix.Rotation(math.pi / 4, 4, 'Z'))
    for a, b in (((-.98, 2.2, .82), t((0, -.3, 0))), ((-.3, 2.2, .82), t((0, .1, 0)))): k.tube(a, b, .025, metal, seg=6)
    # Bancada: tampo, gaveteiro, morsa, chave e engrenagem.
    k.box((.6, .85, 1.35), (1.24, .07, .56), metal, bevel=.02)
    for x in (.05, 1.15):
        for z in (1.13, 1.57): k.box((x, .42, z), (.06, .82, .06), dark, bevel=0)
    k.box((.6, .2, 1.35), (1.14, .04, .48), dark, bevel=.01); k.box((.3, .62, 1.35), (.46, .38, .46), petrol, bevel=.02)
    for y in (.52, .7): k.box((.3, y, 1.59), (.38, .13, .02), petrol, bevel=0); k.box((.3, y, 1.61), (.14, .025, .03), metal, bevel=0)
    k.box((.98, .93, 1.36), (.16, .1, .2), orange, bevel=.02); k.box((.98, 1.0, 1.47), (.2, .13, .06), orange, bevel=.015); k.box((.98, 1.0, 1.32), (.2, .13, .06), orange, bevel=.015)
    k.tube((.98, .98, 1.4), (.98, .98, 1.68), .018, metal, seg=6); k.tube((.9, .98, 1.66), (1.06, .98, 1.66), .012, metal, seg=5)
    k.lathe([(.11, 0), (.11, .035)], 9, C['foil'], place((.62, .89, 1.45))); k.box((.4, .9, 1.3), (.3, .025, .045), metal, (0, .5, 0), 0)
    k.tube((.85, .22, 1.3), (.85, .42, 1.3), .11, mus, seg=10)
    return k.finish(None, crease=.5, wear=.08, dusty=.45, reach=1.)


def greenhouse():
    """Estufa da Anne: módulo com janela de cultivo, painel solar e quatro redomas alimentadas por um cano."""
    k = Kit('greenhouse'); cream, metal, dark, petrol, orange = C['cream'], C['metal'], C['metalDark'], C['petrol'], C['orange']
    prism(k, [(-.05, .16), (-.05, 1.36), (-.18, 1.5), (-1.32, 1.5), (-1.45, 1.36), (-1.45, .16)], -1.27, 1.27, cream, .04)
    k.box((0, .1, -.75), (2.6, .2, 1.44), dark, bevel=.03)
    for x in (-1.24, 1.24): prism(k, [(.0, .18), (.0, 1.38), (-.15, 1.55), (-1.35, 1.55), (-1.5, 1.38), (-1.5, .18)], x - .06, x + .06, metal, .015)
    for z, x, s in ((-.035, 0, (2.36, .18, .05)), (-1.465, 0, (2.36, .18, .05)), (-.75, 1.29, (.04, .18, 1.36)), (-.75, -1.29, (.04, .18, 1.36))): k.box((x, .42, z), s, petrol, bevel=.01)
    # Janela de cultivo.
    for y in (.87, 1.33): k.box((0, y, .0), (2.3, .06, .1), metal, bevel=.012)
    for i in range(6): k.box((-1.12 + i * .448, 1.1, .0), (.05 if 0 < i < 5 else .07, .46, .07), metal, bevel=0)
    # Fundo (é por onde o jogador chega): tanque de nutrientes, registro, grade e mangueira enrolada.
    k.tube((-.95, .72, -1.52), (.1, .72, -1.52), .19, C['petrol'], seg=14, bevel=.04)
    for x in (-.75, -.1): k.ring((x, .72, -1.52), .195, .022, metal, (0, 0, math.pi / 2), 14, 5)
    k.cable([(-.42, .9, -1.54), (-.42, 1.2, -1.52), (-.42, 1.3, -1.44)], .035, metal); wheel(k, (-.42, 1.12, -1.6), .08, orange, (math.pi / 2, 0, 0), small=.016)
    k.cable([(.1, .72, -1.55), (.3, .72, -1.55), (.3, .28, -1.53), (1.3, .28, -1.5)], .03, metal)
    k.ring((.72, .95, -1.5), .2, .035, C['ink'], (math.pi / 2, 0, 0), 16, 5); k.ring((.72, .95, -1.55), .16, .035, C['ink'], (math.pi / 2, 0, 0), 16, 5); k.box((.72, 1.06, -1.52), (.1, .07, .16), orange, bevel=.015)
    k.box((-.95, 1.17, -1.46), (.34, .26, .05), metal, bevel=.015)
    for i in range(3): k.box((-.95, 1.1 + i * .07, -1.49), (.28, .025, .04), dark, (.5, 0, 0), 0)
    # Lado direito: escotilha pequena.
    k.lathe([(.34, 0), (.34, .05), (.28, .08), (.12, .1)], 16, metal, place((1.29, .98, -.75), (0, 0, -math.pi / 2))); wheel(k, (1.42, .98, -.75), .12, orange, (0, 0, -math.pi / 2), small=.018)
    # Painel solar com moldura, células e escoras.
    r = place((0, 2.05, -.9), (-.45, 0, 0)); k.box((0, 2.05, -.9), (2.36, .04, .96), C['petrolDark'], (-.45, 0, 0), .01)
    for x in (-1.18, 0, 1.18): k.box(r @ V((x, .01, 0)), (.05, .07, 1.0), metal, (-.45, 0, 0), .01)
    for z in (-.48, .48): k.box(r @ V((0, .01, z)), (2.4, .07, .05), metal, (-.45, 0, 0), .01)
    for x in (-.79, -.39, .39, .79): k.box(r @ V((x, .025, 0)), (.018, .01, .94), petrol, (-.45, 0, 0), 0)
    k.box(r @ V((0, .025, 0)), (2.34, .01, .018), petrol, (-.45, 0, 0), 0)
    for x in (-.8, .8):
        k.tube((x, 1.48, -.95), (x, 2.0, -.92), .04, metal, seg=8); k.tube((x, 1.48, -.35), r @ V((x, -.03, .35)), .02, dark, seg=5); k.box((x, 1.53, -.95), (.2, .05, .2), dark, bevel=.01)
    # Moldura da folha, no alto da frente.
    k.box((0, 1.82, -.17), (1.04, .68, .1), petrol, bevel=.04)
    for x in (-.4, .4): k.tube((x, 1.45, -.2), (x, 1.9, -.24), .025, metal, seg=6)
    # Redomas: base com cinta e parafusos; um cano corre atrás delas, um registro para cada.
    k.tube((-1.3, .16, .42), (1.3, .16, .42), .04, metal, seg=8); k.cable([(1.3, .16, .42), (1.3, .16, .1), (1.2, .2, -.05)], .04, metal, 8)
    for x in (-1.2, -.4, .4, 1.2):
        at = place((x, 0, 1.0)); k.lathe([(.4, 0), (.4, .05), (.36, .08), (.35, .22), (.34, .24)], 16, cream, at); k.lathe([(.35, .22), (.38, .235), (.38, .285), (.33, .3)], 16, metal, at)
        k.lathe([(.32, .28), (.315, .302)], 16, 0x3B3733, at)
        for i in range(6): a = i / 6 * math.tau + .3; k.box((x + math.sin(a) * .38, .265, 1.0 + math.cos(a) * .38), (.035, .06, .035), dark, (0, a, 0), 0)
        k.tube((x, .16, .42), (x, .14, .66), .03, metal, seg=6); k.tube((x, .16, .42), (x, .27, .42), .018, dark, seg=5); wheel(k, (x, .28, .42), .06, orange, small=.013)
        k.cable([at @ V((math.cos(t) * .365, .27 + math.sin(t) * .365, 0)) for t in (i / 12 * math.pi for i in range(13))], .028, petrol, 6)
    return k.finish(None, crease=.55, wear=.07, dusty=.45, reach=1.)


def relay_tower():
    """Torre de rádio: tripé travado, armário no pé, mastro em seções e prato com nervuras."""
    k = Kit('relay-tower'); cream, metal, dark, orange, ink = C['cream'], C['metal'], C['metalDark'], C['orange'], C['inkSoft']
    leg = lambda i, y: V((math.sin(i / 3 * math.tau + math.pi / 6) * (1.27 - y * .355), y, math.cos(i / 3 * math.tau + math.pi / 6) * (1.27 - y * .355)))
    for i in range(3):
        k.tube(leg(i, .06), leg(i, 3.2), .07, metal, .05, 8); f = leg(i, 0); k.lathe([(.2, 0), (.2, .05), (.1, .11)], 10, dark, place((f.x, .0, f.z)))
        for y in (1.75, 2.6): k.tube(leg(i, y), leg((i + 1) % 3, y), .026, metal, seg=5)
        k.tube(leg(i, 1.75), leg((i + 1) % 3, 2.6), .018, dark, seg=4)
        k.tube(leg(i, 3.12), (0, 3.12, 0), .045, metal, seg=6)
    # Moldura do armário (a caixa RL-01 é do jogo).
    for x in (-.55, .55):
        for z in (-.25, .55): k.box((x, .57, z), (.07, 1.06, .07), metal, bevel=.012)
    k.box((0, 1.1, .15), (1.2, .08, .9), ink, bevel=.025); k.box((0, .05, .15), (1.2, .1, .9), ink, bevel=.02)
    for y in (.35, .5, .65): k.box((.58, y, .15), (.03, .05, .5), dark, bevel=0)
    k.box((.3, 1.2, .1), (.32, .14, .4), metal, bevel=.02); k.cable([(.3, 1.24, -.08), (.3, 1.34, -.2), (.1, 1.4, -.14), (.08, 2.3, -.13)], .025, ink)
    # Mastro.
    k.lathe([(.16, 1.12), (.16, 1.2), (.125, 1.24), (.12, 2.95)], 10, cream); k.lathe([(.12, 3.0), (.1, 5.0), (.085, 6.72), (.12, 6.74), (.12, 6.8), (.05, 6.83)], 10, cream)
    for y, s in ((3.0, .19), (4.2, .16), (5.75, .15)): k.lathe([(s, y - .05), (s, y + .05)], 10, orange)
    for i in range(12): y = 1.6 + i * .33; s = 1 if i % 2 else -1; k.tube((0, y, 0), (s * .24, y, 0), .016, dark, seg=4)
    # Travessa com antenas.
    k.box((0, 5.4, 0), (1.7, .08, .08), metal, bevel=.015)
    for s in (-1, 1): k.tube((s * .7, 5.38, 0), (0, 4.75, 0), .018, dark, seg=5)
    k.tube((-.72, 5.4, 0), (-.72, 6.6, 0), .02, metal, .01, 5); k.tube((-.72, 5.4, 0), (-.72, 5.62, 0), .045, orange, seg=8)
    for i in range(4): k.tube((-.95 + i * .11, 5.12, .1), (-.95 + i * .11, 5.12 + .0, .1 + .42 - i * .06), .01, metal, seg=4)
    k.tube((-1.0, 5.12, .12), (-.5, 5.12, .12), .014, metal, seg=4); k.tube((-.72, 5.12, .12), (-.72, 5.4, .02), .014, metal, seg=4)
    d = place((.62, 5.02, .3), (.95, 0, -.28)); up = lambda r: .3 * r * r / .56
    k.lathe([(.02, -.05), (.26, up(.25) - .05), (.52, up(.5) - .05), (.78, up(.75) - .01), (.75, up(.75)), (.5, up(.5)), (.25, up(.25)), (.02, 0)], 20, cream, d)
    for i in range(8): a = i / 8 * math.tau; k.tube(d @ V((math.sin(a) * .1, -.07, math.cos(a) * .1)), d @ V((math.sin(a) * .74, up(.72) - .05, math.cos(a) * .74)), .016, metal, seg=4)
    for i in range(3): a = i / 3 * math.tau; k.tube(d @ V((math.sin(a) * .7, .26, math.cos(a) * .7)), d @ V((0, .62, 0)), .012, dark, seg=4)
    k.tube(d @ V((0, .52, 0)), d @ V((0, .68, 0)), .05, orange, seg=8); k.tube(d @ V((0, -.04, 0)), (.62, 5.36, 0), .035, metal, seg=6)
    return k.finish(None, crease=.6, wear=.08, dusty=.4, reach=.8)


def habitat():
    """Cúpula do habitat: gomos com cintas, chapas de remendo, escotilha no topo e a antecâmara da porta. Porta em +Z."""
    k = Kit('habitat'); cream, metal, dark, petrol, orange = C['cream'], C['metal'], C['metalDark'], C['petrol'], C['orange']; R, T = 2.6, 2.48
    on = lambda a, e, r: V((math.sin(a) * math.cos(e) * r, T + math.sin(e) * r, math.cos(a) * math.cos(e) * r))
    k.lathe([(math.cos(e) * R, T + math.sin(e) * R) for e in (i / 11 * 1.36 for i in range(12))], 40, cream)
    for i in range(10):  # cintas entre os gomos
        a = (i + .5) / 10 * math.tau; p = bmesh.new(); rows = []
        for j in range(11):
            e = .03 + j / 10 * 1.3; w = .045 / max(.25, math.cos(e))
            rows.append([p.verts.new(on(a + s * w / R * 1.2, e, r)) for s, r in ((-1, R - .02), (-1, R + .035), (1, R + .035), (1, R - .02))])
        for lo, hi in zip(rows, rows[1:]):
            for q in range(4): p.faces.new((lo[q], lo[(q + 1) % 4], hi[(q + 1) % 4], hi[q]))
        bmesh.ops.recalc_face_normals(p, faces=p.faces); k.add(p, cream)
    k.ring((0, T + math.sin(.72) * R, 0), math.cos(.72) * R + .01, .035, metal, seg=40, minor=5)
    def patch(a, e, da, de, color):  # chapa rebitada acompanhando a curva
        p = bmesh.new(); g = [[p.verts.new(on(a + (i / 4 - .5) * da, e + (j / 3 - .5) * de, R + .03)) for i in range(5)] for j in range(4)]
        for j in range(3):
            for i in range(4): p.faces.new((g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]))
        p.normal_update(); bmesh.ops.solidify(p, geom=p.faces[:], thickness=.03); k.add(p, color)
        for i in (-.44, 0, .44):
            for j in (-.42, .42): q = on(a + i * da, e + j * de, R + .045); k.box(q, (.05, .05, .05), dark, (0, a + i * da, 0), 0)
    patch(.72, .36, .42, .36, metal); patch(-1.15, .42, .34, .5, orange); patch(2.5, .95, .55, .26, metal); patch(-2.6, .3, .46, .3, petrol)
    k.ring((0, 2.5, 0), R + .03, .08, metal, seg=40, minor=6); k.ring((0, .25, 0), R + .05, .12, C['inkSoft'], seg=32, minor=6)
    k.lathe([(.72, T + 2.46), (.72, T + 2.58), (.62, T + 2.66), (.6, T + 2.72), (.0, T + 2.76)], 20, metal); wheel(k, (0, T + 2.86, 0), .24, orange, small=.03)
    for i in range(6): a = i / 6 * math.tau; k.box((math.sin(a) * .66, T + 2.62, math.cos(a) * .66), (.1, .1, .1), dark, (0, a, 0), .015)
    q = on(2.03, .78, R); k.box((q.x, q.y + .1, q.z), (.52, .42, .52), metal, (0, 2.03, 0), .04)
    for i in range(4): k.box((q.x + math.sin(2.03) * .27, q.y - .02 + i * .08, q.z + math.cos(2.03) * .27), (.4, .025, .05), dark, (.5, 2.03, 0), 0)
    # Antecâmara: arco, vão, folha com nervuras, vigia e volante; pala, corrimão e degrau.
    front = lambda w, h, c: [(-w, 0.08), (w, .08), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c)]
    sw = Matrix(((0, 0, 1, 0), (0, 1, 0, 0), (1, 0, 0, 0), (0, 0, 0, 1)))  # troca X e Z: o contorno fica de frente para +Z
    prism(k, front(.78, 2.2, .3), R - .55, R + .14, cream, .04, sw)
    for w, h, c, a, b, col in ((.62, 2.02, .22, R + .1, R + .18, metal), (.53, 1.92, .18, R + .1, R + .21, petrol)): prism(k, front(w, h, c), a, b, col, .02, sw)
    for y in (.4, .72): k.box((0, y, R + .22), (.8, .08, .04), petrol, bevel=.012)
    k.ring((0, 1.5, R + .22), .17, .035, metal, (math.pi / 2, 0, 0), 16, 5); p = bmesh.new(); bmesh.ops.create_circle(p, cap_ends=True, segments=16, radius=.16); k.add(p, C['ink'], Matrix.Translation((0, 1.5, R + .222)))
    wheel(k, (0, 1.06, R + .27), .15, orange, (math.pi / 2, 0, 0), small=.022)
    prism(k, [(R - .3, 2.24), (R + .55, 2.16), (R + .55, 2.22), (R - .3, 2.32)], -.9, .9, orange, .015)
    for x in (-.8, .8): k.tube((x, 1.85, R + .1), (x, 2.17, R + .48), .025, metal, seg=6); k.cable([(x, .5, R + .12), (x, .5, R + .26), (x, 1.35, R + .26), (x, 1.35, R + .12)], .025, orange, 6)
    k.box((0, .09, R + .42), (1.3, .1, .5), metal, bevel=.025)
    for i in range(3): k.box((0, .15, R + .28 + i * .14), (1.15, .015, .04), dark, bevel=0)
    return k.finish(None, crease=.4, wear=.05, dusty=.12, reach=1.2)


def cut(p, hole):
    """Fura uma peça com outra."""
    a, b = (bpy.data.objects.new('t', bpy.data.meshes.new('t')) for _ in range(2)); col = bpy.context.scene.collection
    for ob, bm in ((a, p), (b, hole)): bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); col.objects.link(ob)
    apply(a, 'BOOLEAN', operation='DIFFERENCE', object=b, solver='EXACT')
    out = bmesh.new(); out.from_mesh(a.data)
    for ob in (a, b): bpy.data.objects.remove(ob)
    return out


def spin(profile, seg):
    q = Kit('t'); q.lathe(profile, seg, 0); q.bm.faces.layers.int.remove(q.layer); return q.bm


POD_HOLE = (0, .1, .47)  # centro (x, y) e raio da escotilha


def pod():
    """Cápsula de fuga deitada: eixo X (escudo em -X), escotilha em +Z com o banco do Cadó lá dentro."""
    k = Kit('pod'); cream, metal, dark, orange, ink = C['cream'], C['metal'], C['metalDark'], C['orange'], C['ink']; side = place((0, 0, 0), (0, 0, -math.pi / 2))
    rad = lambda x: 1.05 - .21 * (x + 1.19) / 2.38
    hull = spin([(1.0, -1.22), (1.05, -1.17), (rad(0), 0), (.84, 1.19), (.8, 1.42), (.68, 1.68), (.48, 1.88), (.34, 1.95)], 32); hull.transform(side)
    hole = bmesh.new(); bmesh.ops.create_cone(hole, cap_ends=True, segments=24, radius1=POD_HOLE[2], radius2=POD_HOLE[2], depth=1.2, matrix=Matrix.Translation((0, .1, .75)))
    k.add(cut(hull, hole), cream)
    # Escudo: disco abaulado em ladrilhos, com lascas faltando, e três bocais.
    k.lathe([(.2, -1.48), (.7, -1.43), (1.02, -1.33), (1.13, -1.22), (1.13, -1.12), (1.04, -1.1)], 28, ink, side)
    rng = random.Random(4)
    for r, n in ((.3, 6), (.62, 11), (.92, 16)):
        for i in range(n):
            if rng.random() < .22: continue
            a = i / n * math.tau; k.box((-1.46 + .13 * r * r, math.cos(a) * r, math.sin(a) * r), (.05, .25, .3), C['inkSoft'], (-a, 0, 0), .012)
    for a in (.5, 2.6, 4.7): m = side @ Matrix.Translation((math.sin(a) * .5, -1.4, math.cos(a) * .5)); k.lathe([(.06, -.05), (.155, -.28), (.17, -.28), (.09, -.08), (.1, 0)], 12, dark, m)
    # Cintas, emendas e anel de acoplagem.
    for x, w, c in ((-.72, .09, orange), (.72, .09, orange), (1.19, .06, metal), (-1.05, .06, metal)): k.lathe([(rad(x) - .01, x - w), (rad(x) + .03, x - w * .8), (rad(x) + .03, x + w * .8), (rad(x) - .02, x + w)], 32, c, side)
    k.lathe([(.4, 1.9), (.4, 2.02), (.33, 2.05), (.3, 2.0), (.28, 1.94), (.02, 1.93)], 18, metal, side)
    for i in range(12):
        a = i / 12 * math.tau
        if abs(math.sin(a) - 1) < .5: continue
        k.box((.96, math.cos(a) * (rad(.96) + .005), math.sin(a) * (rad(.96) + .005)), (.36, .03, .035), cream, (math.pi / 2 - a + math.pi / 2, 0, 0), 0)
    # Moldura da escotilha com parafusos, alças e batente da dobradiça.
    k.lathe([(.6, .72), (.6, .95), (.57, .99), (.5, 1.0), (.47, .985), (.47, .82)], 24, metal, Matrix.Translation((0, .1, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    for i in range(10): a = (i + .5) / 10 * math.tau; k.box((math.cos(a) * .545, .1 + math.sin(a) * .545, .995), (.05, .05, .03), dark, (0, 0, a), 0)
    for y in (-.12, .32): k.box((-.57, y, 1.0), (.14, .09, .1), dark, bevel=.015)
    k.cable([(.72, -.12, .84), (.72, -.12, .96), (.72, .36, .95), (.72, .36, .82)], .025, orange, 6)
    # Lá dentro: forro, encosto, cinto e painel.
    k.box((0, .02, .24), (.52, .72, .14), orange, (-.12, 0, 0), .05); k.box((0, .4, .27), (.34, .17, .12), cream, (-.12, 0, 0), .04); k.box((0, -.27, .5), (.52, .12, .5), orange, (0, 0, 0), .04)
    for s in (-1, 1): k.box((s * .13, .06, .325), (.06, .6, .02), C['ink'], (-.12, 0, s * .1), 0)
    k.box((.36, .2, .45), (.06, .3, .3), C['petrol'], (0, .2, 0), .02); k.box((.325, .24, .45), (.02, .08, .14), C['mustard'], (0, .2, 0), 0)
    # Por fora: jatos de manobra, vigia, tubos e um pé de pouso amassado.
    for a in (.62, -2.4):
        q = V((1.42, math.cos(a) * .84, math.sin(a) * .84)); k.box(q, (.3, .16, .26), metal, (a, 0, 0), .04)
        for d in ((1, 0, 0), (-1, 0, 0)): k.tube(q + V(d) * .13 + V((0, math.cos(a) * .06, math.sin(a) * .06)), q + V(d) * .26 + V((0, math.cos(a) * .1, math.sin(a) * .1)), .03, dark, .06, 8)
    v = place((.98, .52, .7), (.92, 0, 0)); k.lathe([(.2, -.06), (.2, .05), (.16, .08), (.13, .05)], 14, metal, v); k.lathe([(.135, .03), (.0, .055)], 14, C['petrolDark'], v)
    for i in range(3): a = -.3 - i * .1; k.cable([(-1.08, math.cos(a) * 1.07, math.sin(a) * 1.07), (0, math.cos(a) * .98, math.sin(a) * .98), (1.1, math.cos(a) * .88, math.sin(a) * .88)], .02, metal if i % 2 else orange, 5)
    k.tube((.95, -.3, .78), (1.25, -.42, 1.25), .05, metal, seg=8); k.tube((1.25, -.42, 1.25), (1.62, -.5, 1.3), .038, metal, seg=8); k.lathe([(.2, 0), (.22, .03), (.08, .09)], 12, dark, place((1.68, -.52, 1.32), (.3, 0, -.5)))
    k.box((-.35, .93, -.1), (.42, .1, .34), cream, (0, 0, .09), .03); k.box((.35, .88, -.1), (.3, .07, .3), metal, (0, 0, .09), .02)
    def burn(c): return max(0, min(.85, .62 - (c.x + 1.2) * .75 + .5 * noise.noise(V((c.x * .7, c.y * 3, c.z * 3))))) if c.x < .2 and math.hypot(c.y, c.z) > .8 else 0
    return k.finish(None, crease=.5, wear=.1, dusty=0, reach=1., burn=burn)


def pod_door():
    """Porta da escotilha; a origem é a dobradiça e o disco fica em x=0,5."""
    k = Kit('pod-door'); orange, metal, dark = C['orange'], C['metal'], C['metalDark']; m = Matrix.Translation((.5, 0, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    k.lathe([(.4, -.07), (.455, -.05), (.455, -.01), (.5, 0), (.5, .05), (.46, .075), (.4, .075), (.37, .055), (.12, .075)], 24, orange, m); k.lathe([(.02, -.085), (.4, -.071)], 24, dark, m)
    for i in range(6): a = i / 6 * math.tau + .5; k.box((.5 + math.cos(a) * .42, math.sin(a) * .42, .085), (.13, .06, .04), metal, (0, 0, a), .01)
    k.lathe([(.16, .06), (.16, .1), (.12, .115)], 14, metal, m @ Matrix.Translation((0, 0, -.2))); k.lathe([(.12, .1), (.02, .11)], 14, C['petrolDark'], m @ Matrix.Translation((0, 0, -.2)))
    wheel(k, (.5, -.1, .15), .17, metal, (math.pi / 2, 0, 0), small=.024)
    for y in (-.22, .22): k.box((.1, y, .055), (.34, .08, .05), dark, bevel=.012); k.tube((0, y - .07, .03), (0, y + .07, .03), .04, dark, seg=8)
    return k.finish(None, crease=.5, wear=.1, dusty=0, reach=.4)


def air_tank():
    """Cilindro de oxigênio de pé: pé com garras, cintas com fivela, gaiola na válvula, manômetro e mangueira. A luz é do jogo."""
    k = Kit('air-tank'); cream, metal, dark, orange, ink = C['cream'], C['metal'], C['metalDark'], C['orange'], C['ink']
    k.lathe([(.4, 0), (.4, .06), (.34, .1), (.3, .12)], 16, dark)
    for i in range(3): a = i / 3 * math.tau + .5; k.box((math.sin(a) * .33, .16, math.cos(a) * .33), (.12, .3, .07), dark, (0, a, 0), .015)
    k.lathe([(.2, .1), (.285, .16), (.31, .26), (.31, 1.14), (.285, 1.26), (.22, 1.34), (.12, 1.39)], 20, cream)
    for y in (.36, .92):
        k.lathe([(.308, y - .045), (.33, y - .035), (.33, y + .035), (.308, y + .045)], 20, orange); k.box((math.sin(-.9) * .34, y, math.cos(-.9) * .34), (.13, .1, .05), metal, (0, -.9, 0), .012)
    # Válvula protegida por três arcos.
    k.lathe([(.11, 1.36), (.11, 1.44), (.06, 1.46), (.06, 1.55)], 10, metal); k.box((0, 1.49, .07), (.09, .08, .16), metal, bevel=.015)
    wheel(k, (0, 1.58, 0), .11, orange, small=.02)
    for i in range(3): a = i / 3 * math.tau; k.cable([(math.sin(a) * .2, 1.33, math.cos(a) * .2), (math.sin(a) * .23, 1.5, math.cos(a) * .23), (math.sin(a) * .2, 1.66, math.cos(a) * .2)], .017, dark, 5)
    k.ring((0, 1.66, 0), .2, .02, dark, seg=16, minor=5)
    g = place((0, 1.5, .17), (math.pi / 2, 0, 0)); k.lathe([(.055, 0), (.065, .02), (.05, .03), (.0, .031)], 10, cream, g)
    # Mangueira enrolada no gancho, com o bocal.
    k.box((0, .92, .36), (.07, .07, .12), dark, bevel=.01)
    for r, z in ((.17, .355), (.15, .4)): k.ring((0, .76, z), r, .028, ink, (math.pi / 2, 0, 0), 16, 5)
    k.cable([(.05, 1.47, .15), (.16, 1.42, .28), (.2, 1.2, .35), (.18, .95, .37), (.16, .78, .37)], .026, ink, 6); k.tube((-.12, .68, .42), (-.17, .5, .4), .035, orange, .045, 8)
    return k.finish(None, crease=.55, wear=.09, dusty=.3, reach=.6)


def gas_tank():
    """Cilindro que voa quando leva pulso: raio 1, válvula para -Y."""
    k = Kit('gas-tank'); cream, orange, metal, dark = C['cream'], C['orange'], C['metal'], C['metalDark']
    dent = lambda a, r, y: (r * (1 - .13 * max(0, math.cos(a - 1.2)) ** 6 * math.exp(-((y - .15) / .3) ** 2)), y)
    k.lathe([(.3, -1.42), (.56, -1.27), (.7, -1.02), (.72, -.8), (.72, -.2), (.72, .15), (.72, .45), (.72, .8), (.7, 1.02), (.56, 1.27), (.28, 1.44), (.1, 1.47)], 18, cream, None, dent)
    for y in (-.62, .62): k.lathe([(.71, y - .1), (.78, y - .08), (.78, y + .08), (.71, y + .1)], 18, orange)
    k.lathe([(.2, -1.78), (.24, -1.7), (.24, -1.5), (.34, -1.44), (.34, -1.36)], 10, metal); k.ring((0, -1.74, 0), .28, .06, orange, seg=12, minor=5)
    for i in range(3): a = i / 3 * math.tau; k.tube((math.sin(a) * .42, -1.32, math.cos(a) * .42), (math.sin(a) * .42, -1.86, math.cos(a) * .42), .045, dark, seg=5)
    k.ring((0, -1.86, 0), .42, .05, dark, seg=14, minor=5)
    k.box((0, .1, .73), (.34, .3, .04), orange, bevel=.01)
    return k.finish(None, crease=.6, wear=.1, dusty=0, reach=1.2)


def scrap(i):
    """Pedaço de casco no chão, por volta de 1 m: chapa torcida com nervuras atrás, bordas mastigadas. O 4 é um canto de estrutura."""
    k = Kit(f'scrap-{i}'); rng = random.Random(60 + i); metal, dark = C['metal'], C['metalDark']
    if i < 4:
        n = 7; w, d = [(.52, .46), (.6, .3), (.44, .5)][i - 1]; p = bmesh.new(); g = []
        off = V((i * 9.1, 2, 0)); lift = lambda x, z: .16 * (x / w) ** 2 * (1 if i != 2 else -.4) + .12 * noise.noise(V((x * 2.2, z * 2.2, 0)) + off) + (.13 * max(0, x / w - .4) * (z / d + 1) if i == 3 else 0)
        for a in range(n):
            row = []
            for b in range(n):
                x, z = (a / (n - 1) * 2 - 1) * w, (b / (n - 1) * 2 - 1) * d
                if a in (0, n - 1): x *= rng.uniform(.68, 1.08)
                if b in (0, n - 1): z *= rng.uniform(.66, 1.08)
                row.append(p.verts.new((x, lift(x, z) + .05, z)))
            g.append(row)
        for a in range(n - 1):
            for b in range(n - 1): p.faces.new((g[a][b], g[a][b + 1], g[a + 1][b + 1], g[a + 1][b]))
        p.normal_update(); bmesh.ops.solidify(p, geom=p.faces[:], thickness=.035); k.add(p, C['cream'])
        for z in (-.5, .4): q = [(x * w, lift(x * w, z * d) + .0, z * d) for x in (-.95, -.4, .2, .75 + .3 * rng.random())]; k.cable(q, .03, metal, 5)
        if i == 2: k.cable([(x * w, lift(x * w, 0) + .075, .02) for x in (-.9, -.45, 0, .45, .9)], .035, C['orange'], 4)
        for _ in range(4): x, z = rng.uniform(-.7, .7) * w, rng.uniform(-.7, .7) * d; k.box((x, lift(x, z) + .07, z), (.035, .03, .035), dark, bevel=0)
    else:
        k.box((0, .05, 0), (1.1, .09, .1), metal, (0, .1, .03), .015); k.box((-.4, .3, .1), (.09, .62, .1), metal, (.1, 0, .22), .015); k.box((.12, .07, .3), (.1, .09, .62), metal, (.05, .3, 0), .015)
        k.tube((-.3, .5, .1), (.3, .08, .04), .025, dark, seg=5); k.box((.3, .12, .12), (.34, .16, .26), C['cream'], (.2, .5, .1), .03); k.cable([(.42, .16, .1), (.6, .2, .2), (.72, .05, .3), (.85, .03, .22)], .022, C['orange'])
    heavy = .75 if i == 3 else .3
    return k.finish(None, crease=.5, wear=.12, dusty=0, reach=.5, burn=lambda c: max(0, min(.85, heavy - .25 + .9 * noise.noise(c * 2.4 + V((i, 0, 0))))))


# ------------------------------------------------------------------ bichos e meteoros

def lump(k, parts, color, voxel, target, seed, rough=.012, cuts=0, depth=.03, reach=.18, holes=(), freq=5.):
    """Volume orgânico: junta bolas, funde, enruga, tira lascas e simplifica. parts: (centro, tamanho[, rotação])."""
    rng = random.Random(seed); bm = bmesh.new()
    for q in parts: blob(bm, q[0], q[1] if isinstance(q[1], tuple) else (q[1],) * 3, q[2] if len(q) > 2 else None, level=3)
    ob = bpy.data.objects.new('t', bpy.data.meshes.new('t')); bm.to_mesh(ob.data); bm.free(); bpy.context.scene.collection.objects.link(ob)
    apply(ob, 'REMESH', mode='VOXEL', voxel_size=voxel)
    if holes:
        hb = bmesh.new()
        for at, r in holes: blob(hb, at, r if isinstance(r, tuple) else (r,) * 3, level=2)
        h = bpy.data.objects.new('h', bpy.data.meshes.new('h')); hb.to_mesh(h.data); hb.free(); bpy.context.scene.collection.objects.link(h)
        apply(h, 'REMESH', mode='VOXEL', voxel_size=voxel); apply(ob, 'BOOLEAN', operation='DIFFERENCE', object=h, solver='EXACT'); bpy.data.objects.remove(h)
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.normal_update(); off = V((seed * 3.1, seed, 0))
    for v in bm.verts: v.co += v.normal * noise.fractal(v.co * freq + off, 1., 2., 2) * rough
    if cuts: chisel(bm, rng, cuts, reach, depth)
    bm.to_mesh(ob.data); bm.free()
    apply(ob, 'DECIMATE', decimate_type='COLLAPSE', ratio=min(1., target / (2 * len(ob.data.vertices))), use_collapse_triangulate=True)
    bm = bmesh.new(); bm.from_mesh(ob.data); bpy.data.objects.remove(ob); k.add(bm, color)


def crystal(k, at, aim, length, r, color, seg=5, twist=0.):
    """Prisma com ponta, um pouco mais grosso no meio."""
    d = V(aim).normalized(); m = Matrix.Translation(V(at)) @ V((0, 1, 0)).rotation_difference(d).to_matrix().to_4x4() @ Matrix.Rotation(twist, 4, 'Y')
    k.lathe([(r * .7, 0), (r, length * .45), (r * .78, length * .72), (.001, length)], seg, color, m)


SKIN, BELLY, BONE = 0x3F6076, 0x86A9A6, 0xE9DFC6


def saltador():
    """Corpo de sapo-lebre sob placas de rocha: parado, só as placas aparecem. Origem no centro do corpo, frente +Z."""
    k = Kit('saltador-body')
    lump(k, [((0, -.01, -.07), (.28, .23, .32)), ((-.17, -.06, -.17), .17), ((.17, -.06, -.17), .17), ((0, -.05, .14), (.23, .19, .2)), ((0, .03, .25), (.215, .155, .165)), ((0, -.075, .31), (.165, .085, .12))], SKIN, .022, 620, 3)
    # Placas do dorso, da testa ao rabo, uma por cima da outra.
    for i, (at, s, rx) in enumerate((((0, .15, .235), (.245, .085, .17), .2), ((0, .215, .02), (.29, .1, .19), 0.), ((0, .175, -.2), (.28, .1, .19), -.42), ((0, .03, -.36), (.2, .085, .13), -.95))):
        lump(k, [(at, s, Matrix.Rotation(rx, 4, 'X'))], C['rock'], .02, 170, 20 + i, .02, 26, .035, .16)
    for s in (-1, 1):
        lump(k, [((s * .27, .08, -.06), (.075, .12, .17), Matrix.Rotation(-s * .5, 4, 'Z'))], C['rock'], .02, 90, 30 + s, .015, 14, .025, .12)
        lump(k, [((s * .255, .0, -.25), (.06, .1, .12), Matrix.Rotation(-s * .4, 4, 'Z'))], C['rockDark'], .02, 70, 34 + s, .015, 10, .02, .1)
        crystal(k, (s * .085, -.095, .415), (s * .15, 1, .25), .075, .017, BONE, 5); crystal(k, (s * .125, -.09, .375), (s * .3, 1, .1), .05, .013, BONE, 5)
    def tint(c, n, col):
        if c.y > -.05 and c.z > .3 and abs(c.x) < .2 and c.y < .13: return rgb(0x1B2430)  # máscara escura em volta dos olhos
        return col
    k.finish(None, crease=.0, wear=.1, dusty=0, reach=.35, tint=lambda c, n, col, i: tint(c, n, mix(col, rgb(BELLY), (-n.y - .1) * .9)) if i == SKIN else (mix(col, rgb(C['dust']), (n.y - .55) * 1.4) if i in (C['rock'], C['rockDark']) else col))
    # Cristais: duas "orelhas" compridas e uma crista curta (brilham; a cor é do jogo).
    k = Kit('saltador-crystals')
    for s in (-1, 1): crystal(k, (s * .115, .02, .27), (s * .5, 1, -.62), .36, .042, C['cream'], 6, .3); crystal(k, (s * .16, .0, .2), (s * .85, .8, -.7), .19, .03, C['cream'], 5)
    for z, L in ((.06, .17), (-.05, .2), (-.17, .15)): crystal(k, (0, .04 - abs(z) * .25, z), (0, 1, -.75), L, .034, C['cream'], 5, z * 9)
    k.finish(None, crease=0, wear=0, dusty=0, reach=.1)
    # Perna dobrada (origem no quadril) e bracinho (origem no ombro); o outro lado é espelhado no jogo.
    k = Kit('saltador-leg')
    lump(k, [((.0, -.03, .0), (.085, .12, .12)), ((.02, -.08, .075), (.07, .075, .11)), ((.03, -.17, .05), (.045, .1, .05), Matrix.Rotation(.75, 4, 'X')), ((.03, -.255, -.035), (.045, .05, .06)), ((.03, -.31, .06), (.065, .036, .14))], SKIN, .016, 260, 5, .008)
    for x in (-.03, .03, .085): k.tube((x, -.315, .15), (x * 1.15, -.335, .225), .024, SKIN, .012, 5); crystal(k, (x * 1.15, -.332, .215), (0, -.15, 1), .06, .016, BONE, 4)
    lump(k, [((.045, -.03, .09), (.055, .085, .075))], C['rock'], .018, 70, 41, .012, 10, .02, .09)
    k.finish(None, crease=0, wear=.1, dusty=0, reach=.25, tint=lambda c, n, col, i: mix(col, rgb(BELLY), (-n.y - .1) * .8) if i == SKIN else col)
    k = Kit('saltador-arm')
    k.tube((0, .02, -.02), (.02, -.08, .05), .045, SKIN, .034, 7); k.tube((.02, -.08, .05), (.005, -.12, .13), .034, SKIN, .026, 7)
    for x in (-.018, .022): crystal(k, (x, -.12, .12), (x * 4, -.55, 1), .075, .015, BONE, 4)
    k.finish(None, crease=.7, wear=.08, dusty=0, reach=.15)


def band(k, t0, t1, r0, r1, half, color, thick=.028, seg=12, sc=(1.1, .95, 1.05)):
    """Placa de tatu: faixa de esfera entre dois ângulos (em volta de X), com a beira de trás mais alta."""
    p = bmesh.new(); rows = []
    for j in range(4):
        u = j / 3; t = t0 + (t1 - t0) * u; r = r0 + (r1 - r0) * u; row = []
        for i in range(seg + 1):
            f = (i / seg * 2 - 1) * half; wob = 1 + .025 * noise.noise(V((i * .9, t * 4, 1)))
            row.append(p.verts.new((math.sin(f) * r * sc[0] * wob, math.cos(f) * math.sin(t) * r * sc[1] * wob, math.cos(f) * math.cos(t) * r * sc[2] * wob)))
        rows.append(row)
    for a, b in zip(rows, rows[1:]):
        for i in range(seg): p.faces.new((a[i], b[i], b[i + 1], a[i + 1]))
    p.normal_update()
    if sum(f.normal.dot(f.calc_center_median()) for f in p.faces) < 0: bmesh.ops.reverse_faces(p, faces=p.faces); p.normal_update()
    bmesh.ops.solidify(p, geom=p.faces[:], thickness=thick); k.add(p, color)


def pedrisco():
    """Geodo-tatu: placas de basalto em cima, tigela de rocha embaixo e cristal no miolo. Raio ~0,29."""
    rock, dark = 0x6D7078, 0x54575F; rng = random.Random(8)
    k = Kit('pedrisco-shell'); n = 5
    for j in range(n): t = .2 + j * (math.pi - .4) / n; band(k, t, t + (math.pi - .4) / n + .12, .268, .305, 1.28, rock if j % 2 else dark)
    for i in range(9):  # crateras e grãos
        t = rng.uniform(.5, 2.6); f = rng.uniform(-.95, .95); r = .3; q = V((math.sin(f) * r * 1.1, math.cos(f) * math.sin(t) * r * .95, math.cos(f) * math.cos(t) * r * 1.05))
        m = Matrix.Translation(q) @ V((0, 1, 0)).rotation_difference(q.normalized()).to_matrix().to_4x4(); s = rng.uniform(.026, .05)
        k.lathe([(s * 1.25, -.02), (s * 1.1, .012), (s * .85, .016), (s * .55, .002), (.001, -.002)], 8, C['rockLight'], m)
    k.finish(None, crease=0, wear=.12, dusty=0, reach=.12, tint=lambda c, n, col, i: mix(col, rgb(C['dust']), (n.y - .6) * 1.3))
    k = Kit('pedrisco-base')
    lump(k, [((0, -.06, 0), (.29, .19, .275))], dark, .02, 260, 9, .012, 24, .02, .12, holes=[((0, .11, 0), (.4, .13, .4))])
    k.finish(None, crease=0, wear=.12, dusty=0, reach=.2, tint=lambda c, n, col, i: mix(col, rgb(0x8E9096), (-c.y - .1) * 2))
    k = Kit('pedrisco-geode')  # cristais na fresta (cor do jogo)
    for i in range(22):
        a = .85 + i / 21 * (math.tau - 1.7); s = rng.uniform(.8, 1.3); at = V((math.sin(a) * .2, rng.uniform(-.02, .03), math.cos(a) * .19)); crystal(k, at, (math.sin(a), rng.uniform(-.25, .35), math.cos(a)), .085 * s, .024 * s, C['cream'], 5, i)
    k.finish(None, crease=0, wear=0, dusty=0, reach=.1)
    k = Kit('pedrisco-face')  # focinho e antenas; some quando ele se fecha
    lump(k, [((0, .0, .0), (.15, .1, .07)), ((0, -.045, .045), (.075, .05, .055))], SKIN, .014, 200, 12, .006)
    for s in (-1, 1): k.cable([(s * .05, .07, .02), (s * .09, .13, .07), (s * .15, .165, .1)], .011, SKIN, 5); crystal(k, (s * .145, .16, .095), (s * .8, .6, .4), .045, .017, BONE, 5); k.tube((s * .02, -.05, .094), (s * .02, -.05, .101), .007, 0x1B2430, seg=5)
    k.finish(None, crease=.8, wear=.08, dusty=0, reach=.12, tint=lambda c, n, col, i: mix(col, rgb(BELLY), (-c.y - .02) * 14) if i == SKIN else col)
    k = Kit('pedrisco-leg')
    k.tube((0, .035, 0), (0, -.03, .008), .034, SKIN, .028, 7); lump(k, [((0, -.045, .02), (.036, .02, .05))], dark, .009, 50, 14, .004)
    k.finish(None, crease=.6, wear=.08, dusty=0, reach=.1)


def meteor():
    """Meteorito de ferro partido na queda: crosta preta com marcas de dedo, face de metal vivo e a brasa aparecendo na fenda."""
    rng = random.Random(21); crust, iron = 0x5B4F49, 0xC4C0B6
    def pits(c, r, n):
        out = []
        for _ in range(n):
            d = V((rng.gauss(0, 1), rng.gauss(0, 1) * .8 + .3, rng.gauss(0, 1))).normalized(); s = rng.uniform(.07, .13); out.append((tuple(V(c) + d * (r + s * .42)), s))
        return out
    k = Kit('meteor')
    lump(k, [((-.13, .2, 0), (.3, .29, .34)), ((-.2, .12, .12), (.24, .2, .24))], crust, .026, 460, 22, .02, 8, .03, .2, holes=pits((-.15, .2, .03), .32, 15) + [((.27, .3, -.02), (.17, .62, .7))])
    lump(k, [((.27, .13, .05), (.17, .2, .25))], crust, .024, 240, 23, .018, 8, .03, .18, holes=pits((.28, .13, .05), .22, 7) + [((.09, .25, .03), (.08, .5, .5))])
    for i in range(9):  # estilhaços em volta
        a = i / 9 * math.tau + rng.uniform(-.25, .25); d = rng.uniform(.52, .95); s = rng.uniform(.035, .09)
        lump(k, [((math.cos(a) * d, s * .35, math.sin(a) * d), (s * 1.3, s * .8, s), Matrix.Rotation(a, 4, 'Y'))], iron if i % 4 == 0 else crust, s * .3, 26, 50 + i, s * .15, 5, s * .4, s * 1.5)
    def tint(c, n, col, i):
        if i != crust: return col
        gap = max(0, 1 - abs(c.x - .1) / .09) if c.y > .02 and abs(c.z) < .34 else 0
        if gap > 0 and abs(n.x) > .6: return mix(rgb(iron), rgb(0x9C4A22), .35 + .5 * noise.noise(c * 9))  # face partida: metal ainda quente
        return mix(col, rgb(0x9A8672), .5 * max(0, n.y - .3) + .35 * max(0, noise.noise(c * 6)))
    k.finish(None, crease=0, wear=.12, dusty=0, reach=.3, tint=tint)
    k = Kit('meteor-ember')  # a brasa (cor animada no jogo)
    lump(k, [((.08, .13, .02), (.1, .17, .26))], C['orange'], .03, 90, 24, .03, 10, .04, .15)
    k.finish(None, crease=0, wear=0, dusty=0, reach=.1)


# ------------------------------------------------------------------ dentro das raízes (Shepard / Subsolo)

CAVE, CAVE_HI, CAVE_LO, BARK, BARK_HI, MOSS = 0x3E4A6B, 0x66769A, 0x262D48, 0x2F6A66, 0x5FA18F, 0x3F8F7C
TEAL, PINK, AMBER = 0x57FFDE, 0xFF7BA6, 0xFFB852


def catmull(pts, n):
    pts = [V(p) for p in pts]; pts = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]; out = []
    for i in range(1, len(pts) - 2):
        a, b, c, d = pts[i - 1:i + 3]
        for j in range(n): t = j / n; out.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [pts[-2]]


def root(k, pts, r0, r1, color, seg=8, n=5, ridge=.14, phase=0., tip=True):
    """Raiz: afina até a ponta, com sulcos torcidos ao longo do caminho."""
    line = catmull(pts, n); p = bmesh.new(); rows = []; up = V((0, 1, 0)); L = len(line) - 1
    for i, q in enumerate(line):
        d = (line[min(L, i + 1)] - line[max(0, i - 1)]).normalized(); s = d.cross(up)
        s = V((1, 0, 0)) if s.length < .05 else s.normalized()
        u = s.cross(d); t = i / L; r = r0 + (r1 - r0) * t
        if tip and i == L: r *= .15
        r *= 1 + .1 * noise.noise(q * .9 + V((phase, 0, 0)))
        rows.append([p.verts.new(q + (s * math.cos(a) + u * math.sin(a)) * r * (1 + ridge * math.sin(a * 3 + i * .45 + phase))) for a in (j / seg * math.tau for j in range(seg))])
    for a, b in zip(rows, rows[1:]):
        for j in range(seg): p.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    p.faces.new(rows[0]); p.faces.new(rows[-1]); bmesh.ops.recalc_face_normals(p, faces=p.faces); k.add(p, color)
    return line


def lit(c, n, col, i):
    """Pintura de coisa que brilha: a forma aparece pela face, sem depender da luz."""
    k = .5 + .5 * max(-1, min(1, n.x * -.35 + n.y * .8 + n.z * .35)); base = rgb(i)
    return mix(base * (.5 + .5 * k), np.array([255., 255., 255.]), max(0, k - .78) * 1.3)


def chamber():
    rng = random.Random(77)
    k = Kit('root-chamber')
    # Paredes: contrafortes de rocha em volta, altos ao norte e baixos ao sul (a câmera vem de lá).
    parts = []
    for i in range(46):
        a = i / 46 * math.tau; z = math.cos(a); tall = 9.5 if z < .2 else 1.1 if z > .62 else 9.5 - (z - .2) / .42 * 8.4
        h = tall * rng.uniform(.75, 1.15); r = 17.9 + rng.uniform(-.7, .9)
        parts.append(((math.sin(a) * r, h * .32, math.cos(a) * r), (rng.uniform(1.5, 2.3), h * .72, rng.uniform(1.5, 2.3)), Matrix.Rotation(a, 4, 'Y')))
        if rng.random() < .75: s = rng.uniform(.5, 1.1); parts.append(((math.sin(a) * (r - 1.6), s * .25, math.cos(a) * (r - 1.6)), (s * 1.3, s, s)))
    lump(k, parts, CAVE, .42, 5200, 31, .55, 330, .75, 2.6, freq=.32)
    # Chão: laje irregular, sempre um pouco abaixo dos pés, com manchas e trincas.
    p = bmesh.new(); rings = 15; rows = []
    for j in range(rings + 1):
        r = 17.6 * (j / rings) ** .9; n = max(1, int(6 + j * 5)); rows.append([p.verts.new((math.sin(i / n * math.tau + j * .37) * r, -.045 + .04 * noise.noise(V((math.sin(i / n * math.tau + j * .37) * r * .5, 0, math.cos(i / n * math.tau + j * .37) * r * .5))) - (.0 if r < 14 else .1), math.cos(i / n * math.tau + j * .37) * r)) for i in range(n)] if j else [p.verts.new((0, -.04, 0))])
    pts = [v.co.copy() for v in p.verts]
    from mathutils.geometry import delaunay_2d_cdt
    vs, _, fs, *_ = delaunay_2d_cdt([V((q.x, q.z)) for q in pts], [], [], 0, 1e-4); p.free(); p = bmesh.new(); nv = [p.verts.new((v.x, pts[min(range(len(pts)), key=lambda t: (pts[t].x - v.x) ** 2 + (pts[t].z - v.y) ** 2)].y, v.y)) for v in vs]
    for f in fs: p.faces.new([nv[t] for t in f])
    bmesh.ops.recalc_face_normals(p, faces=p.faces); p.normal_update()
    if sum(f.normal.y for f in p.faces) < 0: bmesh.ops.reverse_faces(p, faces=p.faces)
    k.add(p, CAVE_LO)
    for i in range(70):  # pedrinhas
        a = rng.uniform(0, math.tau); r = 4 + 10.5 * math.sqrt(rng.random()); s = rng.uniform(.06, .2)
        m = Matrix.Translation((math.sin(a) * r, s * .1, math.cos(a) * r)) @ Matrix.Rotation(a * 5, 4, 'Y') @ Matrix.Diagonal((s * 1.3, s * .6, s, 1)); q = bmesh.new(); bmesh.ops.create_icosphere(q, subdivisions=1, radius=1, matrix=m); k.add(q, CAVE)
    lump(k, [((-10, .1, 9), (2.2, .5, 1.6)), ((-8.6, .1, 10.2), (1.1, .5, .9)), ((-11.4, .1, 8), (1.2, .7, 1.1))], CAVE, .2, 220, 33, .1, 30, .15, .8, freq=.9)
    # Disco gasto onde a Guardiã aparece.
    at = Matrix.Translation((0, 0, -11)); k.lathe([(3.0, -.05), (2.95, .025), (2.62, .03), (2.55, .0), (2.12, .0), (2.05, .03), (1.55, .03), (1.48, .0), (1.0, .0), (.93, .035), (.0, .04)], 40, 0x55658A, at)
    def tint(c, n, col, i):
        if i == CAVE_LO:
            v = noise.fractal(c * .22, 1., 2., 3); w = noise.cell_vector(c * .8)[0]
            col = mix(mix(col, rgb(CAVE), .45 + .7 * v), rgb(CAVE_HI), .12 * w); wet = max(0, .55 - abs(noise.noise(c * .35 + V((9, 0, 0)))) * 5) * .5
            return mix(col, rgb(MOSS), min(.4, wet * .7))
        if i == CAVE:
            band = noise.cell(V((2, math.floor(c.y / .8 + .5 * noise.noise(c * .3)), 5))); col = mix(mix(col, rgb(CAVE_LO), .4 * band + max(0, (c.y - 3) * .06)), rgb(CAVE_HI), max(0, n.y) * .75)
            return mix(col, rgb(MOSS), max(0, n.y - .35) * .9 * max(0, noise.noise(c * .5) + .35) + max(0, .45 - c.y * .3) * .5)
        return col
    k.finish(None, crease=0, wear=.1, dusty=0, reach=2.4, tint=tint)

    # Raízes grandes: descem da parede e correm pelo chão até o disco. Os veios acendem no jogo.
    b = Kit('root-bark'); v = Kit('root-veins')
    for i in range(11):
        a = (i - 5) * .34; dx, dz = math.sin(a), -math.cos(a); bend = math.sin(i * 4.35) * 1.14; w = rng.uniform(.3, .5)
        pts = [(16.4 * dx, 8.5 + rng.uniform(0, 2.5), 16.4 * dz), (14.6 * dx + bend, 3.6, 14.6 * dz), (13.2 * dx, .35, 13.2 * dz), (10.4 * dx - bend, .1, 11 * dz), (8 * dx, .0, 8.4 * dz), (6 * dx + bend, -.25, 6.4 * dz)]
        line = root(b, pts, w, .1, BARK, 7, 4, phase=i)
        root(v, [q + V((0, w * (1 - t / len(line)) * .95 + .03, 0)) * (1 if t > 6 else .2) + V((-dx, 0, -dz)) * (w * .9 if t <= 7 else 0) for t, q in enumerate(line) if t % 2 == 0], .04, .02, TEAL, 5, 2, 0)
        for s, (j, L) in ((-1, (10, 2.6)), (1, (13, 2.1)), (-1, (15, 1.5))):  # radículas
            q = line[min(j, len(line) - 1)]; side = V((dz, 0, -dx)) * s; root(b, [q, q + side * L * .45 + V((-dx, .06, -dz)) * .5, q + side * L * .8 + V((-dx, -.02, -dz)) * 1.1, q + side * L + V((-dx, -.12, -dz)) * 1.2], w * .42, .03, BARK, 5, 3, phase=i + j)
        for j in (2, 5): q = line[j]; root(b, [q, q + V((dz * .8, -.7, -dx * .8)), q + V((dz * 1.1 - dx * .4, -1.9, -dx * 1.1 - dz * .4))], w * .3, .02, BARK, 5, 3, phase=j)
    for s in (-1, 1):  # as duas que trazem o elevador
        line = root(b, [(s * 1.7, .15, 12), (s * 4, .12, 11.2), (s * 10, .2, 8), (s * 14, 1.2, 3), (s * 15.4, 6, 0), (s * 16, 9, -1)], .3, .46, BARK, 8, 5, phase=s, tip=False)
    root(b, [(-6, .1, -9), (-2, .08, -7), (2, .1, -5), (5, .17, -6), (9.45, .5, -7)], .2, .14, BARK, 7, 5, phase=3); root(v, [(-6, .32, -9), (-2, .29, -7), (2, .3, -5), (5, .36, -6), (9.45, .66, -7)], .04, .035, TEAL, 5, 4, 0)
    # Elevador vivo: ninho trançado e quatro garras.
    for j in range(3): root(b, [(math.sin(a) * (1.72 + .1 * math.sin(a * 5 + j * 2.1)), .1 + .09 * math.cos(a * 5 + j * 2.1), 12 + math.cos(a) * (1.72 + .1 * math.sin(a * 5 + j * 2.1))) for a in (i / 20 * math.tau for i in range(21))], .11, .11, BARK, 6, 2, tip=False)
    for a in (.6, 2.5, 3.8, 5.7): root(b, [(math.sin(a) * 1.75, .1, 12 + math.cos(a) * 1.75), (math.sin(a) * 2.15, .9, 12 + math.cos(a) * 2.15), (math.sin(a) * 1.75, 1.8, 12 + math.cos(a) * 1.75), (math.sin(a) * 1.2, 2.3, 12 + math.cos(a) * 1.2)], .17, .03, BARK, 7, 4, phase=a)
    b.lathe([(1.62, .0), (1.6, .05), (0, .06)], 24, 0x1C2A44, Matrix.Translation((0, 0, 12)))
    # Cama dos esporos.
    for j in range(9):
        a = j * 2.4; r = 0 if j == 0 else 1.4; root(b, [(-6 + math.sin(a) * r, .1, -9 + math.cos(a) * r), (-6 + math.sin(a + .5) * r * .6, .16, -9 + math.cos(a + .5) * r * .6), (-6, .05, -9)], .16, .08, BARK, 6, 3, phase=j)
    b.finish(None, crease=0, wear=.12, dusty=0, reach=.9, tint=lambda c, n, col, i: mix(mix(col, rgb(BARK_HI), max(0, n.y) * .55 + .25 * noise.noise(c * 1.7)), rgb(0x1E3F48), max(0, -n.y) * .7) if i == BARK else col)
    v.finish(None, crease=0, wear=0, dusty=0, reach=.1)

    # O que brilha sozinho: cristais na parede, linha das raízes do elevador, faíscas no chão.
    g = Kit('root-lights')
    for i in range(26):
        a = i / 26 * math.tau + rng.uniform(-.08, .08); z = math.cos(a); h = rng.uniform(1.2, 5.2) if z < .35 else rng.uniform(.5, 1.0); col = PINK if i % 3 == 1 else TEAL; at = V((math.sin(a) * 15.9, h, math.cos(a) * 15.9)); inward = V((-math.sin(a), 0, -math.cos(a))); side = V((math.cos(a), 0, -math.sin(a)))
        for j in range(rng.randint(3, 5)): crystal(g, at - inward * 1.1 + side * rng.uniform(-.35, .35) + V((0, rng.uniform(-.3, .3), 0)), inward + side * rng.uniform(-.7, .7) + V((0, rng.uniform(.1, 1.1), 0)), rng.uniform(1.5, 2.7), rng.uniform(.13, .24), col, 6, j)
    for p0, c0 in (((-11, -1), AMBER), ((10, 4), AMBER), ((-6, -9), TEAL)):
        for j in range(14): a = j * 2.4; r = 1.5 + .9 * (j % 5) / 5; crystal(g, (p0[0] + r * math.sin(a), -.01, p0[1] + r * math.cos(a)), (math.sin(j), 1.6, math.cos(j)), rng.uniform(.08, .2), .028, c0, 4)
    for s in (-1, 1): root(g, [(s * 1.7, .46, 12), (s * 4, .44, 11.2), (s * 10, .54, 8), (s * 13.7, 1.55, 3), (s * 15, 6, .4)], .045, .045, TEAL, 5, 5, 0)
    g.ring((0, .07, 12), 1.45, .05, AMBER, seg=36, minor=5)
    g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lit)

    # Cogumelos (cinza claro: o jogo tinge de turquesa ou rosa).
    s = Kit('root-shroom')
    for x, z, h, r, t in ((0, 0, .72, .34, .1), (.36, .18, .42, .22, -.2), (-.3, .22, .5, .25, .25), (.1, -.32, .27, .15, 0), (-.22, -.2, .2, .11, .1)):
        m = Matrix.Translation((x, 0, z)) @ Matrix.Rotation(t, 4, 'Z'); s.lathe([(r * .26, 0), (r * .16, h * .4), (r * .19, h * .92)], 7, 0x7A6E9E, m)
        s.lathe([(r * .2, h * .86), (r * .8, h * .84), (r, h * .9), (r * .93, h * 1.0), (r * .6, h * 1.0 + r * .34), (.001, h * 1.0 + r * .48)], 10, 0xE8E8E8, m)
        for j in range(4): a = j * 1.7 + x * 9; q = m @ V((math.sin(a) * r * .55, h + r * .36, math.cos(a) * r * .55)); b2 = bmesh.new(); bmesh.ops.create_icosphere(b2, subdivisions=1, radius=r * .1, matrix=Matrix.Translation(q)); s.add(b2, 0xFFFFFF)
    s.finish(None, crease=.5, wear=0, dusty=0, reach=.2, tint=lit)

    # Vagem de esporo: haste curva, cálice de folhas e a luz dentro. A luz é outra peça (origem no centro dela).
    h = Kit('root-pod')
    root(h, [(0, -.95, 0), (.12, -.7, .04), (.04, -.45, 0), (0, -.25, 0)], .13, .075, BARK, 7, 4, tip=False); lump(h, [((0, -.98, 0), (.3, .12, .27))], BARK, .05, 60, 41, .02, freq=2)
    for j in range(5):  # sépalas abraçando a luz
        a = j / 5 * math.tau; o = V((math.sin(a), 0, math.cos(a))); t = V((math.cos(a), 0, -math.sin(a))); p = bmesh.new(); rows = []
        for u in range(6): q = u / 5; r = .07 + .2 * math.sin(q * 2.0) ** .8; y = -.3 + q * .5; w = .125 * math.sin(math.pi * min(1, q * .82 + .16)); c = o * (r + .05 * q ** 4) + V((0, y, 0)); rows.append([p.verts.new(c - t * w - o * w * .3), p.verts.new(c + o * .02), p.verts.new(c + t * w - o * w * .3)])
        for r0, r1 in zip(rows, rows[1:]):
            for e in range(2): p.faces.new((r0[e], r0[e + 1], r1[e + 1], r1[e]))
        p.normal_update(); bmesh.ops.solidify(p, geom=p.faces[:], thickness=.018); bmesh.ops.recalc_face_normals(p, faces=p.faces); h.add(p, MOSS)
    h.finish(None, crease=.4, wear=.1, dusty=0, reach=.3, tint=lambda c, n, col, i: mix(col, rgb(BARK_HI), max(0, n.y) * .5 + max(0, c.y) * .9))
    q = Kit('root-pod-light'); q.lathe([(.001, -.27), (.12, -.2), (.2, -.03), (.19, .12), (.12, .25), (.04, .33), (.001, .36)], 10, 0xF4F4F4)
    q.finish(None, crease=.6, wear=0, dusty=0, reach=.1, tint=lambda c, n, col, i: rgb(0xFFFFFF) * (.62 + .38 * max(0, min(1, .5 + c.y * 1.4 + n.z * .3))))

    # Âmbar: drusa sobre rocha.
    a = Kit('root-amber'); lump(a, [((0, .1, 0), (.95, .3, .65)), ((-.5, .1, .2), (.45, .3, .4)), ((.5, .12, -.1), (.5, .34, .45))], 0x5A4A7A, .09, 170, 44, .05, 26, .08, .4, freq=1.2); a.finish(None, crease=0, wear=.12, dusty=0, reach=.5)
    a = Kit('root-amber-light')
    for x, z, dx, L, r in ((0, 0, .05, 1.75, .24), (-.34, .1, -.42, 1.25, .19), (.36, .02, .45, 1.35, .2), (.12, .3, .2, .85, .15), (-.18, -.26, -.25, .95, .15), (.62, .2, .9, .62, .12), (-.66, .12, -.95, .6, .12), (.0, .42, -.1, .45, .1)): crystal(a, (x, .12, z), (dx, 1, z * .6), L, r, AMBER, 6, x * 5)
    a.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lambda c, n, col, i: mix(lit(c, n, col, i), rgb(0xE0702A), max(0, .6 - c.y) * .9))

    # Bomba e bancada da equipe do C-07.
    e = Kit('root-pump'); e.box((0, .62, 0), (.96, 1.0, .86), C['petrolDark'], bevel=.05); e.box((0, 1.15, 0), (1.04, .09, .94), C['orange'], bevel=.025); e.box((0, .08, 0), (1.06, .16, .98), C['metalDark'], bevel=.03)
    e.box((0, .72, .44), (.8, .66, .05), C['inkSoft'], bevel=.015); e.tube((.62, .15, -.12), (.62, 1.0, -.12), .15, C['cream'], seg=12, bevel=.03)
    for y in (.35, .8): e.ring((.62, y, -.12), .155, .02, C['orange'], seg=12, minor=5)
    e.cable([(.62, 1.0, -.12), (.62, 1.18, -.12), (.4, 1.28, -.1), (.28, 1.18, -.1)], .035, C['metal']); e.cable([(-.5, .3, .2), (-.72, .1, .3), (-1.0, .04, .5)], .045, C['ink']); wheel(e, (-.22, 1.27, .1), .13, C['mustard'], small=.02); e.lathe([(.09, 1.18), (.09, 1.3), (.0, 1.31)], 10, C['cream'], Matrix.Translation((.12, 0, .22)))
    e.finish(None, crease=.5, wear=.1, dusty=0, reach=.6)


# ------------------------------------------------------------------ duelo com o Devorador

NEST, NEST_HI, NEST_LO = 0x3A3356, 0x6A5C8C, 0x1D1930


def duel():
    rng = random.Random(61)
    def rocky(c, n, col, i):
        if i != NEST: return col
        band = noise.cell(V((4, math.floor(c.y / .5 + .5 * noise.noise(c * .7)), 2))); return mix(mix(col, rgb(NEST_LO), .45 * band + max(0, -n.y) * .5), rgb(NEST_HI), max(0, n.y) * .85)
    # Chão do ninho: laje gasta por mordidas, com valas que descem até a brasa.
    k = Kit('duel-floor'); lump(k, [((0, -1.0, 0), (10.6, 1.0, 10.6))] + [((math.sin(a) * 9.8, -1.2, math.cos(a) * 9.8), (1.7, 1.1, 1.7)) for a in (i / 16 * math.tau + rng.uniform(-.1, .1) for i in range(16))], NEST, .3, 1900, 62, .12, 60, .25, 1.6, freq=.6)
    for f in k.bm.verts:
        if math.hypot(f.co.x, f.co.z) < 9.9 and f.co.y > -.75: f.co.y = -.03 + .03 * noise.noise(f.co * .8)
    k.finish(None, crease=0, wear=.12, dusty=0, reach=1.5, tint=lambda c, n, col, i: mix(rocky(c, n, col, i), rgb(NEST_LO), max(0, .6 - abs(noise.noise(c * .33)) * 4) * .8))
    # Fendas acesas (cor do jogo): raios tortos a partir do centro.
    k = Kit('duel-cracks')
    for i in range(11):
        a = i / 11 * math.tau; q = V((math.sin(a) * .5, .02, math.cos(a) * .5)); r = .5
        while r < 9.4:
            a += rng.uniform(-.32, .32); L = rng.uniform(.9, 1.7); e = q + V((math.sin(a) * L, 0, math.cos(a) * L)); w = .13 * (1 - r / 12); s = V((math.cos(a), 0, -math.sin(a))) * w
            p = bmesh.new(); vs = [p.verts.new(t) for t in (q - s, q + s, e + s * .8, e - s * .8)]; p.faces.new(vs); p.normal_update()
            if p.faces[:][0].normal.y < 0: bmesh.ops.reverse_faces(p, faces=p.faces)
            k.add(p, 0xFFFFFF); q = e; r = math.hypot(e.x, e.z)
    k.finish(None, crease=0, wear=0, dusty=0, reach=.1)
    # Parede do ninho em gomos: costela de osso, rocha e cristal. Cada gomo voa sozinho quando o campo liga.
    k = Kit('duel-wall')
    lump(k, [((0, 1.2, 0), (2.1, 2.6, 1.3)), ((-1.0, 3.2, .2), (1.0, 2.4, .9)), ((1.1, 2.4, .1), (.9, 2.7, .9)), ((.2, 4.6, .4), (.8, 1.9, .7)), ((0, -1.2, .2), (1.9, 1.6, 1.3))], NEST, .24, 520, 63, .2, 60, .4, 1.3, freq=.8)
    root(k, [(-1.7, -.6, -.7), (-1.9, 2.6, -1.4), (-1.3, 5.4, -2.3), (-.2, 7.2, -3.6)], .42, .06, BONE, 7, 4, ridge=.08)
    root(k, [(1.8, -.6, -.6), (2.0, 1.8, -1.1), (1.7, 3.7, -1.9)], .3, .05, BONE, 6, 4, ridge=.08)
    k.finish(None, crease=0, wear=.12, dusty=0, reach=1.4, tint=lambda c, n, col, i: rocky(c, n, col, i) if i == NEST else mix(col, rgb(0x6B5442), max(0, .9 - c.y * .22)))
    k = Kit('duel-wall-light')
    for x, y, z, dx, L in ((-.3, .6, -1.1, -.3, 2.2), (.35, .5, -1.15, .35, 1.6), (.9, 2.9, -.7, .4, 1.5), (-.9, 3.9, -.6, -.4, 1.3), (0, .4, -1.2, 0, 1.2)): crystal(k, (x, y, z), (dx, 1, -.75), L, L * .13, 0xFFFFFF, 6, x * 7)
    k.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lit)
    # Pedaços do chão que flutuam: topo plano de raio 1, barriga em estalactite.
    for v in range(3):
        r2 = random.Random(70 + v); k = Kit(f'duel-slab-{v + 1}'); parts = [((0, -.22, 0), (1.0, .26, 1.0))]
        for j in range(6): a = j * 2.4 + v; parts.append(((math.sin(a) * .42, -.45 - .1 * j, math.cos(a) * .42), (.42 - .03 * j, .42 + .07 * j, .42 - .03 * j)))
        lump(k, parts, NEST, .07, 330, 71 + v, .05, 30, .07, .4, freq=2.2)
        for q in k.bm.verts:
            if q.co.y > -.14: q.co.y = 0; d = math.hypot(q.co.x, q.co.z); s = min(1, .99 / max(.01, d)); q.co.x *= s; q.co.z *= s
        k.finish(None, crease=0, wear=.1, dusty=0, reach=.5, tint=rocky)
    # A montanha: rocha escura rasgada, com brasa nas fendas.
    k = Kit('duel-giant'); lump(k, [((0, 0, 0), (.92, .82, .88)), ((.4, .25, .2), (.55, .5, .55)), ((-.45, -.15, .1), (.5, .55, .5)), ((.1, -.4, -.3), (.55, .45, .5))], 0x5B4A46, .055, 900, 75, .06, 70, .09, .5, freq=1.8, holes=[((math.sin(i * 2.4) * .95, math.cos(i * 1.7) * .5, math.cos(i * 2.4) * .95), rng.uniform(.12, .26)) for i in range(9)])
    k.finish(None, crease=0, wear=.12, dusty=0, reach=.4, tint=lambda c, n, col, i: mix(mix(col, rgb(0x2A2020), max(0, noise.noise(c * 3)) * 1.1), rgb(0xE0702A), max(0, .35 - abs(noise.noise(c * 1.6 + V((5, 0, 0)))) * 5)))


# ------------------------------------------------------------------ portais das naves-semente
# Todos no plano XY, atravessados ao longo de Z. O que brilha vai em peças "-light", brancas: a cor vem do jogo.

RUNE, RUNE_HI, RUNE_LO = 0xB3A5B0, 0xE2D6D4, 0x5E5468
GLOW = 0xFFFFFF


def polar(a, r, cy=2.15, z=0.): return V((math.sin(a) * r, cy + math.cos(a) * r, z))


def sector(k, a0, a1, r0, r1, z0, z1, color, bevel=.05, n=3, cy=2.15, m=None, skew=0.):
    """Pedra de arco: fatia de anel com espessura. Ângulo 0 = topo, em sentido horário. `skew` abre as juntas em cunha."""
    p = bmesh.new(); out = [polar(a0 + (a1 - a0) * i / n, r1, cy) for i in range(n + 1)] + [polar(a1 - skew + (a0 - a1 + 2 * skew) * i / n, r0, cy) for i in range(n + 1)]
    f, b = ([p.verts.new((q.x, q.y, z)) for q in out] for z in (z0, z1)); L = len(out)
    for i in range(L): p.faces.new((f[i], f[(i + 1) % L], b[(i + 1) % L], b[i]))
    p.faces.new(f); p.faces.new(b); bmesh.ops.recalc_face_normals(p, faces=p.faces); k.add(p, color, m, bevel)


def runic(c, n, col, i):
    """Pedra lavada: topo claro, barriga escura, faixas de sedimento."""
    if i not in (RUNE, RUNE_LO): return col
    band = noise.cell(V((7, math.floor(c.length * 2.1 + .8 * noise.noise(c * .9)), 3)))
    return mix(mix(mix(col, rgb(RUNE_LO), .28 * band), rgb(RUNE_HI), max(0, n.y - .2) * .75), rgb(RUNE_LO), max(0, -n.y) * .35)


def barky(c, n, col, i):
    return mix(col, rgb(BARK_HI), max(0, n.y) * .6) if i == BARK else runic(c, n, col, i)


def leaf(k, at, aim, L, w, color):
    """Folha dobrada na nervura."""
    d = V(aim).normalized(); s = d.cross(V((0, 0, 1))); s = V((1, 0, 0)) if s.length < .1 else s.normalized(); u = s.cross(d); q = V(at); p = bmesh.new()
    a, b, l, r = (p.verts.new(t) for t in (q, q + d * L - u * L * .18, q + d * L * .45 + s * w + u * w * .35, q + d * L * .45 - s * w + u * w * .35)); m = p.verts.new(q + d * L * .5 - u * w * .1)
    for t in ((a, l, m), (l, b, m), (b, r, m), (r, a, m)): p.faces.new(t)
    p.normal_update()
    if m.normal.dot(u) < 0: bmesh.ops.reverse_faces(p, faces=p.faces)
    back_ = p.copy(); bmesh.ops.reverse_faces(back_, faces=back_.faces); k.add(p, color); k.add(back_, color)


def great_gate():
    rng = random.Random(91); k = Kit('gate-ring'); g = Kit('gate-ring-light'); n = 11
    for i in range(n):  # onze pedras de cunha, cada uma assentada um pouco torta
        a = (i - (n - 1) / 2) * .485; w = .485 * .5 - .018; key = i == n // 2; o = rng.uniform(-.05, .09); d = .4 + rng.uniform(-.03, .05)
        tip = Matrix.Translation(polar(a, 2.65)) @ Matrix.Rotation(rng.uniform(-.035, .035), 4, 'Z') @ Matrix.Rotation(rng.uniform(-.03, .03), 4, 'Y') @ Matrix.Translation(-polar(a, 2.65))
        sector(k, a - w, a + w, 2.3, (3.28 if key else 3.0 + o), -d - .07 * key, d + .07 * key, RUNE, .07, 3, m=tip, skew=.012)
        for s in (-1, 1):  # o canal cavado onde a luz corre, dos dois lados
            sector(k, a - w - .02, a + w + .02, 2.46, 2.58, s * (d + .012 + .07 * key), s * (d - .1), RUNE_LO, 0, 3)
            sector(g, a - w + .02, a + w - .02, 2.49, 2.55, s * (d + .03 + .07 * key), s * (d - .05), GLOW, 0, 3)
            if key: continue
            q = polar(a, 2.8, z=s * (d + .008)); t = i % 3  # um sinal por pedra: os três pulsos, a semente, as três luas
            if t == 0:
                for j in (-1, 0, 1): g.box(polar(a + j * .05, 2.79, z=s * d), (.045, .2 if j else .28, .05), GLOW, (0, 0, -a), 0)
            elif t == 1: crystal(g, polar(a, 2.68, z=s * d), polar(a, 1, 0), .24, .06, GLOW, 4)
            else:
                for j in (-1, 0, 1): g.tube(polar(a + j * .062, 2.79 + (.05 if j == 0 else 0), z=s * (d - .03)), polar(a + j * .062, 2.79 + (.05 if j == 0 else 0), z=s * (d + .03)), .045, GLOW, seg=6)
    for s in (-1, 1):  # olho da pedra-chave
        k.ring(polar(0, 2.86, z=s * .47), .21, .055, RUNE_LO, (math.pi / 2, 0, 0), 14, 5); g.tube(polar(0, 2.86, z=s * .4), polar(0, 2.86, z=s * .5), .17, GLOW, seg=8)
    for s in (-1, 1):  # sapatas: blocos empilhados que seguram o anel no chão
        for x, y, w, h, d, r in ((2.95, .1, 1.35, 1.1, 1.5, .1), (3.02, .78, .95, .62, 1.2, -.12), (3.05, 1.2, .55, .4, .85, .2)): k.box((s * x, y, 0), (w, h, d), RUNE, (0, s * r, s * -.06), .09)
        for z in (-1, 1): k.box((s * 3.35, .05, z * .85), (.62, .5, .55), RUNE, (.1, s * z * .5, 0), .08)
    for x, z, w, d, r in ((0, .95, 1.5, .8, .04), (-1.15, .8, .7, .75, .3), (1.2, .85, .75, .7, -.22), (0, -.95, 1.45, .8, -.05), (1.12, -.82, .7, .72, .26), (-1.18, -.86, .72, .7, -.2), (0, 0, 1.9, .9, 0), (-.6, 1.72, .8, .55, .2), (.5, 1.75, .95, .5, -.15), (.1, -1.75, 1., .5, .1)):
        k.box((x, -.27 - .02 * abs(x), z), (w, .64, d), RUNE, (0, r, 0), .05)  # soleira gasta, rente ao chão
    # A árvore chegou: a raiz sobe pelas duas pernas e se encontra no alto.
    for s, turns, top in ((-1, 2.6, .18), (1, 1.9, .75)):
        pts = [V((s * 3.9, -.2, 1.3)), V((s * 3.5, .18, .85))]
        for j in range(15): t = j / 14; a = s * (2.0 - (2.0 - top) * t); b = turns * t * math.tau * .5 + .5; pts.append(polar(a, 2.68 + math.cos(b) * .5, z=math.sin(b) * .58))
        line = root(k, pts, .2, .05, BARK, 7, 3, phase=s)
        for j in range(8, len(line) - 1, 5):
            q = line[j]; out = (q - V((0, 2.15, 0))).normalized(); z = 1 if q.z > 0 else -1
            leaf(k, q, out + V((rng.uniform(-.5, .5), .4, z * .7)), .42, .13, MOSS); leaf(k, q, out + V((rng.uniform(-.6, .6), .1, z * .4)), .32, .1, BARK_HI)
        root(k, [pts[1], V((s * 3.1, .1, 1.3)), V((s * 2.4, .03, 1.9)), V((s * 1.7, -.12, 2.3))], .12, .03, BARK, 6, 3, phase=2)
    k.finish(None, crease=0, wear=.12, dusty=.5, reach=1.1, tint=barky); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lambda c, n, col, i: rgb(i) * 1.6)

    # O que cresce de cada mundo em cima da pedra.
    k = Kit('gate-vesper'); g = Kit('gate-vesper-light')
    lump(k, [((-3.3, .15, .5), (.7, .5, .7)), ((-2.95, .3, -.75), (.55, .55, .5)), ((3.4, .1, -.5), (.65, .42, .65)), ((3.0, .2, .8), (.4, .36, .4))], 0x7A3426, .09, 300, 92, .06, 26, .08, .45, freq=1.7)
    for x, y, z, ax, ay, L in ((-3.3, .4, .6, -.5, 1, 1.3), (-3.55, .3, .3, -1, .8, .85), (-3.0, .5, .75, .05, 1, .9), (-3.0, .5, -.85, -.3, 1, .95), (3.4, .3, -.6, .6, 1, 1.05), (3.65, .2, -.3, 1, .7, .7), (3.0, .3, .85, .2, 1, .6)): crystal(g, (x, y, z), (ax, ay, z * .4), L, L * .17, GLOW, 5, x)
    for a, L in ((-.5, .95), (-.28, 1.35), (-.08, 1.0), (.14, 1.55), (.36, 1.05), (.58, .7)):  # crista em labareda
        root(k, [polar(a, 2.9), polar(a + .05, 3.1 + L * .45), polar(a + .2, 3.1 + L)], .2, .03, 0xA8502C, 5, 3, ridge=.05, phase=a * 9)
    k.finish(None, crease=0, wear=.15, dusty=.3, reach=.9, tint=lambda c, n, col, i: mix(col, rgb(0xE79A4E), max(0, n.y) * .5 + max(0, (c.y - 5.4) * .35))); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lit)

    k = Kit('gate-nivea'); g = Kit('gate-nivea-light')
    snow = [(polar(a, 3.08 + (.2 if abs(a) < .2 else 0)), (.42, .17, .5), Matrix.Rotation(-a, 4, 'Z')) for a in (-1.0, -.72, -.45, -.2, 0, .24, .5, .78, 1.05)]
    lump(k, snow + [((s * 3.05, 1.42, 0), (.42, .16, .55)) for s in (-1, 1)] + [((s * 3.2, .5, z), (.62, .22, .5)) for s in (-1, 1) for z in (-.6, .6)], 0xE9F6FB, .08, 520, 93, .03, 0, freq=2)
    for i in range(9): a = (i - 4) * .27 + .06; L = .2 + .32 * abs(math.sin(i * 2.7)); q = polar(a, 2.34, z=.18 * (-1) ** i); k.tube(q, q - V((0, L, 0)), .055, 0xBFE8F5, .004, 5)
    for x, y, z, ax, ay, L in ((3.35, .2, .6, .5, 1, 1.75), (3.7, .1, .2, 1, .9, 1.15), (3.0, .3, .9, -.1, 1, 1.1), (3.4, .2, -.7, .6, 1, 1.3), (-3.4, .2, -.6, -.6, 1, 1.5), (-3.75, .1, -.1, -1, .8, .95), (-3.1, .3, .85, -.2, 1, .9)): crystal(g, (x, y, z), (ax, ay, z * .3), L, L * .13, GLOW, 6, x)
    for a, L in ((-.12, .8), (.1, 1.15), (.3, .7)): crystal(g, polar(a, 3.1), polar(a * 1.6, 1, 0), L, L * .13, GLOW, 6, a)
    k.finish(None, crease=.5, wear=.04, dusty=0, reach=.7, tint=lambda c, n, col, i: mix(col, rgb(0x8FC4DD), max(0, -n.y) * .8 + .12)); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lit)


def small_gates():
    rng = random.Random(97)
    def feet(k, x=1.93):
        for s in (-1, 1):
            k.box((s * x, -.1, 0), (1.15, .95, 1.25), RUNE, (0, s * .12, 0), .08); k.box((s * (x + .02), .52, 0), (.86, .42, .95), RUNE, (0, s * -.1, 0), .07)
            root(k, [(s * (x + 1.5), -.15, .7), (s * (x + .8), .15, .75), (s * (x + .15), .5, .62), (s * (x - .25), 1.1, .4)], .13, .03, BARK, 6, 4, phase=s)
        for ex, z, w, r in ((0, 0, 1.7, 0), (-.5, .75, .9, .2), (.55, .7, .8, -.15), (.3, -.72, 1.2, .1)): k.box((ex, -.27, z), (w, .6, .7), RUNE, (0, r, 0), .05)
    def done(k, g): k.finish(None, crease=0, wear=.12, dusty=.5, reach=.9, tint=barky); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lambda c, n, col, i: rgb(i) * 1.6)

    # Inércia: um giroscópio. Dois mancais de pedra e dois anéis que nunca param.
    k = Kit('vault-inertia'); g = Kit('vault-inertia-light'); feet(k)
    for s in (-1, 1):
        k.lathe([(.44, 0), (.33, .9), (.3, 1.25)], 6, RUNE, place((s * 1.98, .6, 0), (0, .5, 0))); k.box((s * 1.98, 2.2, 0), (.5, .85, .8), RUNE, (0, 0, s * .03), .1); k.box((s * 1.98, 2.86, 0), (.36, .5, .56), RUNE, (0, 0, s * -.05), .08); k.lathe([(.26, 0), (.2, .32), (.001, .75)], 5, RUNE, place((s * 1.98, 3.06, 0)))
        for z in (-1, 1): g.ring((s * 1.98, 2.2, z * .41), .2, .035, GLOW, (math.pi / 2, 0, 0), 14, 4); g.box((s * 2.0, 1.25, z * .33), (.05, .75, .05), GLOW, bevel=0)
        k.tube((s * 1.85, 2.2, 0), (s * 1.6, 2.2, 0), .15, RUNE_LO, seg=8)
    done(k, g)
    for name, r, w in (('vault-inertia-outer', 1.6, .17), ('vault-inertia-inner', 1.32, .12)):  # centro na origem
        k = Kit(name)
        for i in range(6): sector(k, i * math.tau / 6 + .03, (i + 1) * math.tau / 6 - .03, r - w, r, -w * .9, w * .9, RUNE, .035, 3, cy=0)
        for i in range(6): sector(k, i * math.tau / 6 - .04, i * math.tau / 6 + .04, r - w * .85, r - w * .15, -w * .7, w * .7, RUNE_LO, 0, 1, cy=0)
        k.lathe([(.2, -.1), (.24, 0), (.2, .1)], 6, RUNE_HI, place((0, r + .02, 0))); k.lathe([(.2, -.1), (.24, 0), (.2, .1)], 6, RUNE_HI, place((0, -r - .02, 0)))
        k.finish(None, crease=0, wear=.1, dusty=0, reach=.4, tint=runic)

    # Marés: duas ondas de pedra que quase se tocam.
    k = Kit('vault-tides'); g = Kit('vault-tides-light'); feet(k)
    big = [(-1.95, .3), (-2.5, 1.45), (-2.42, 2.85), (-1.6, 3.95), (-.35, 4.3), (.7, 3.95), (1.12, 3.4), (.98, 3.0)]
    low = [(1.95, .3), (2.4, 1.0), (2.36, 1.85), (1.95, 2.5), (1.42, 2.62), (1.2, 2.32)]
    for wave, s, w0 in ((big, -1, .5), (low, 1, .4)):  # uma grande quebrando sobre uma pequena
        for j, (z, w, h) in enumerate(((0, w0, 1), (-.36, w0 * .72, .93), (.36, w0 * .72, .93))):
            line = root(k, [(x * (1 if j == 0 else .985), y * h, z) for x, y in wave], w, .07, RUNE, 6, 3, ridge=.04, phase=j)
            if j: root(g, [q + V((0, 0, (1 if z > 0 else -1) * w * .86 * (1 - .82 * t / len(line)))) for t, q in enumerate(line) if 0 < t < len(line) - 2 and t % 2 == 0], .06, .025, GLOW, 5, 2, 0)
            tip = line[-1]; k.lathe([(.001, -.2), (.17, -.04), (.13, .12), (.001, .2)], 6, RUNE_HI, place(tip, (0, j, .4 * s)))
        for t in range(3, len(line) - 1, 3):  # espuma na crista
            q = line[t]; out = (V((q.x, q.y - 2, 0))).normalized(); k.lathe([(.18, -.1), (.2, .05), (.001, .3)], 5, RUNE_HI, Matrix.Translation(q + out * (w0 * .75 * (1 - t / len(line))) - V((0, 0, .36))) @ V((0, 1, 0)).rotation_difference(out).to_matrix().to_4x4())
    for x, y, z, r in ((1.75, 3.3, .1, .15), (1.5, 3.75, -.15, .1), (2.05, 3.0, -.05, .09), (1.95, 3.65, .2, .07)): k.lathe([(.001, -r * 1.2), (r, 0), (.001, r * 1.2)], 5, RUNE_HI, place((x, y, z)))
    done(k, g)
    k = Kit('vault-moon'); lump(k, [((0, 0, 0), .5)], RUNE, .06, 190, 98, .03, 10, .05, .25, holes=[((math.sin(i * 2.4) * .5, math.cos(i * 1.9) * .4, math.cos(i * 2.4) * .5), .15 + .03 * (i % 3)) for i in range(7)], freq=2.5); k.finish(None, crease=0, wear=.1, dusty=0, reach=.3, tint=runic)

    # Eixo: a moldura tem escada nos quatro lados, e a de dentro gira um quarto de volta por vez.
    k = Kit('vault-axis'); g = Kit('vault-axis-light'); feet(k)
    for q in range(4):
        m = Matrix.Translation((0, 2.2, 0)) @ Matrix.Rotation(q * math.pi / 2, 4, 'Z')
        def at(x, y, z, w, h, d, c=RUNE, kit=k, b=.05):
            p = bmesh.new(); bmesh.ops.create_cube(p, size=1, matrix=Matrix.Diagonal((w, h, d, 1))); kit.add(p, c, m @ Matrix.Translation((x, y, z)), b)
        at(0, 2.08, 0, 4.0, .42, .8); at(2.02, 2.02, 0, .62, .66, .98, RUNE_HI, b=.09)
        for j in range(4): at(-1.55 + j * .27, 1.87 - .17 * (3 - j) * .5, 0, .27, .16 + .17 * (3 - j), .56, RUNE, b=.02)  # degraus colados na parede
        for z in (-1, 1): at(.35, 2.08, z * .41, 2.0, .07, .05, GLOW, g, 0); at(2.02, 2.02, z * .5, .2, .2, .05, GLOW, g, 0)
    done(k, g)
    k = Kit('vault-axis-inner')
    for q in range(4):
        m = Matrix.Rotation(q * math.pi / 2, 4, 'Z'); p = bmesh.new(); bmesh.ops.create_cube(p, size=1, matrix=Matrix.Diagonal((2.24, .2, .36, 1))); k.add(p, RUNE, m @ Matrix.Translation((0, 1.12, 0)), .04)
        p = bmesh.new(); bmesh.ops.create_cube(p, size=1, matrix=Matrix.Diagonal((.34, .34, .48, 1))); k.add(p, RUNE_HI, m @ Matrix.Translation((1.12, 1.12, 0)), .05)
    k.finish(None, crease=0, wear=.1, dusty=0, reach=.4, tint=runic)

    # As duas provas da borda. Meia soleira igual; em cima, o bicho que mora do outro lado.
    k = Kit('rim-wing'); g = Kit('rim-wing-light')
    for s in (-1, 1):
        k.box((s * 1.45, -.05, 0), (1.0, .85, 1.05), RUNE, (0, s * .1, s * -.05), .08); k.box((s * 1.55, .5, 0), (.62, .45, .72), RUNE, (0, s * -.15, 0), .07)
        for j in range(8):  # penas de vidro, da curta e baixa à longa que fecha o alto
            t = j / 7; a = s * (2.05 - 1.72 * t); b = polar(a, 1.62, 1.95); L = .75 + 1.15 * t; d = (polar(a - s * .15, 1, 0) + V((s * (.95 - .75 * t), .25 + .3 * t, 0))).normalized(); q = b + d * L; w = d.cross(V((0, 0, 1))) * (.2 + .05 * t); z = .07 * (-1) ** j + .03
            p = bmesh.new(); vs = [V(e) for e in (b - w * .5, b + d * L * .55 - w, q, b + d * L * .62 + w * .9, b + w * .5)]; f, r = ([p.verts.new(e + V((0, 0, h))) for e in vs] for h in (z - .035, z + .035)); n = len(vs)
            for i in range(n): p.faces.new((f[i], f[(i + 1) % n], r[(i + 1) % n], r[i]))
            p.faces.new(f); p.faces.new(r); bmesh.ops.recalc_face_normals(p, faces=p.faces); k.add(p, 0x3E9FB0 if j % 2 else 0x6FCBD0)
            for h in (-1, 1): g.tube(b + V((0, 0, z + h * .04)), b + d * L * .82 + V((0, 0, z + h * .04)), .022, GLOW, .006, 4)
        root(k, [(s * 1.45, .55, 0), (s * 1.72, 1.3, 0), (s * 1.68, 2.3, 0), (s * 1.2, 3.1, 0), (s * .45, 3.52, 0), (s * .05, 3.5, 0)], .2, .07, RUNE, 7, 5, ridge=.05)
    k.finish(None, crease=0, wear=.12, dusty=.5, reach=.7, tint=lambda c, n, col, i: runic(c, n, col, i) if i == RUNE else mix(col, rgb(0xDDF7F4), .25 + .3 * n.y + .15 * noise.noise(c * 3))); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lit)
    k = Kit('rim-spine'); g = Kit('rim-spine-light')
    for s in (-1, 1):
        k.box((s * 1.45, -.05, 0), (1.0, .85, 1.05), RUNE, (0, s * -.1, s * .05), .08); k.box((s * 1.55, .5, 0), (.62, .45, .72), RUNE, (0, s * .15, 0), .07)
        root(k, [(s * 1.45, .5, 0), (s * 1.8, 1.4, 0), (s * 1.65, 2.5, 0), (s * 1.05, 3.25, 0), (s * .3, 3.62, 0), (s * .02, 3.6, 0)], .3, .12, 0x6B2B4A, 8, 5, ridge=.1)
        for j in range(7):
            a = s * (1.95 - .27 * j); b = polar(a, 1.75, 1.95); L = 1.0 + .75 * math.sin(j * .5); o = polar(a, 1, 0); z = .22 * (-1) ** j
            root(k, [b, b + o * L * .5 + V((s * .1, .08, z)), b + o * L + V((s * .05, .35, z * 1.6))], .17, .015, 0xD9A15A, 5, 3, ridge=.06, phase=j); g.tube(b + V((0, 0, z * .5)), b + o * .14 + V((0, 0, z * .5)), .2, GLOW, .19, 7)
    k.finish(None, crease=0, wear=.12, dusty=.5, reach=.7, tint=lambda c, n, col, i: runic(c, n, col, i) if i == RUNE else mix(col, rgb(0x3A1630), max(0, .5 - (c - V((0, 1.95, 0))).length * .1) if i != RUNE else 0)); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lit)


# ------------------------------------------------------------------ outros mundos

ICE, ICE_HI, ICE_LO, SNOW, DRIFT = 0x5FA9D2, 0xBDE8F5, 0x24639C, 0xF1FBFF, 0xB9DCE8
RUST, WINE, SAND, PALE, CHAR = 0xB9502F, 0x7C2F2E, 0xE09A5C, 0xF3C68E, 0x47262E


def icy(c, n, col, i):
    """Gelo: fundo escuro, quina clara, neve no que olha para cima."""
    if i not in (ICE, ICE_HI, ICE_LO): return mix(col, rgb(0x9CCBE2), max(0, .15 - n.y) * .8) if i == SNOW else col
    col = mix(col, rgb(ICE_LO), max(0, .45 - c.y * .5) * .7 + .25 * max(0, noise.noise(c * 2.3)))
    return mix(mix(col, rgb(ICE_HI), max(0, n.x * -.4 + n.y * .5 + n.z * .35) * .6), rgb(SNOW), max(0, min(1, (n.y - .62) * 5)))


def strata(scale=1., seed=0.):
    """Arenito: as mesmas faixas em toda rocha de Véspera."""
    def f(c, n, col, i):
        if i not in (RUST, WINE, SAND): return col
        b = noise.cell(V((3, math.floor(c.y * scale + .5 * noise.noise(c * .5 * scale)), seed))) * .5 + .5
        k = mix(rgb(WINE), rgb(RUST), .4 + b * .75); k = mix(k, rgb(SAND), max(0, b - .6) * .8)
        return mix(k * (1 + .12 * noise.noise(c * 2.1 * min(1, scale * .4))), rgb(SAND), max(0, min(1, (n.y - .6) * 3.2)) * .55)
    return f


def heightmap(k, fn, size, cells, target, color, drop=.12):
    """Montanha: malha de alturas simplificada, sem fundo."""
    bm = bmesh.new(); g = [[None] * (cells + 1) for _ in range(cells + 1)]
    for i in range(cells + 1):
        for j in range(cells + 1): x, z = (i / cells - .5) * 2 * size, (j / cells - .5) * 2 * size; g[i][j] = bm.verts.new((x, max(-drop, fn(x, z)), z))
    for i in range(cells):
        for j in range(cells):
            q = (g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j])
            if max(v.co.y for v in q) > -drop * .9: bm.faces.new(q)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    ob = bpy.data.objects.new('t', bpy.data.meshes.new('t')); bm.to_mesh(ob.data); bm.free(); bpy.context.scene.collection.objects.link(ob)
    apply(ob, 'DECIMATE', decimate_type='COLLAPSE', ratio=min(1., target / (2 * len(ob.data.polygons))), use_collapse_triangulate=True)
    bm = bmesh.new(); bm.from_mesh(ob.data); bpy.data.objects.remove(ob); k.add(bm, color)


def ice_world():
    rng = random.Random(311)
    # Colunas de gelo: raio e altura 1, topo plano (dá para pousar).
    for v in range(3):
        k = Kit(f'ice-spire-{v + 1}'); sides = (6, 7, 5)[v]; tw = v * .7
        def warp(a, r, y, v=v): return (r * (1 + .07 * math.sin(a * 2 + v * 2) * (1.1 - y)), y)
        k.lathe([(1.0, -.35), (.95, .02), (.88, .5), (.8, .9), (.72, 1.0), (.001, 1.0)], sides, ICE, place((0, 0, 0), (0, tw, 0)), warp)
        n = 7 + v
        for i in range(n):  # feixe de prismas encostado: uns quase da altura do topo, outros só na base
            a = i / n * math.tau + rng.uniform(-.2, .2); L = (.93, .4, .7, .26, .84, .5, .33, .62, .3)[(i + v) % 9]; r = rng.uniform(.3, .44); d = .72 + .22 * (1 - L); crystal(k, (math.sin(a) * d, -.12, math.cos(a) * d), (math.sin(a) * .1, 1, math.cos(a) * .1), L + .12, r, (ICE, ICE_HI, ICE_LO)[i % 3], 5 + i % 2, i)
        for i in range(5): a = i * 2.4 + v; crystal(k, (math.sin(a) * 1.15, -.04, math.cos(a) * 1.15), (math.sin(a) * .5, 1, math.cos(a) * .5), .16 + .05 * (i % 3), .16, ICE_HI, 5, i)
        k.finish(None, crease=0, wear=.08, dusty=0, reach=.6, tint=icy)
    # Gêiser: terraços de água que congelou escorrendo, garganta funda e água acesa.
    k = Kit('geyser'); g = Kit('geyser-light')
    def rim(a, r, y): return (r * (1 + .07 * math.sin(a * 5 + r * 3) + .05 * math.sin(a * 9 - r * 2)), y + .02 * math.sin(a * 7 + r * 5))
    prof = [(3.35, -.5), (3.2, -.02), (2.95, .05), (2.9, .0), (2.55, .02), (2.5, .13), (2.34, .16), (2.28, .1), (2.0, .11), (1.94, .24), (1.78, .27), (1.7, .2), (1.5, .22), (1.42, .33), (1.26, .33), (1.14, .16), (.95, -.35), (.55, -1.4)]
    k.lathe(prof, 30, ICE_HI, None, rim)
    for i in range(9):
        a = i / 9 * math.tau + rng.uniform(-.2, .2); r = rng.uniform(2.75, 3.15); L = rng.uniform(.45, 1.15); crystal(k, (math.sin(a) * r, -.15, math.cos(a) * r), (math.sin(a) * .55, 1, math.cos(a) * .55), L, L * .2, ICE if i % 2 else ICE_LO, 5, i)
    def sinter(c, n, col, i):
        if i != ICE_HI: return icy(c, n, col, i)
        r = math.hypot(c.x, c.z)
        if r < 1.15: return mix(rgb(0x0E3F6E), rgb(ICE), max(0, (c.y + .6) * .8))
        return mix(mix(rgb(0x8FD8E8), rgb(SNOW), max(0, n.y - .5) * 1.6), rgb(0xE7C48F), .55 * max(0, .7 - n.y) + .16 * max(0, noise.noise(c * 2.2)))
    k.finish(None, crease=.35, wear=.05, dusty=0, reach=.5, tint=sinter)
    g.lathe([(1.2, .12), (.9, .14), (.001, .15)], 18, GLOW)
    for r, y in ((2.68, .045), (2.12, .145), (1.6, .245)): g.lathe([(r + .16, y - .02), (r + .08, y), (r - .1, y), (r - .17, y - .02)], 26, GLOW, None, rim)
    g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lambda c, n, col, i: rgb(i) * (1.7 if math.hypot(c.x, c.z) < 1.3 else .95))
    # Serras de gelo no horizonte: base de raio 1, altura 1.
    for v in range(3):
        k = Kit(f'ice-range-{v + 1}'); peaks = [((-.35, .1), .62, .72), ((.12, -.05), .8, 1.0), ((.55, .12), .5, .58), ((-.72, -.1), .4, .42)]
        peaks = [((x + .12 * math.sin(v * 3 + j), z), r, h * (1 - .16 * ((j + v) % 3))) for j, ((x, z), r, h) in enumerate(peaks)]
        def fn(x, z, v=v, peaks=peaks):
            h = -1.
            for (px, pz), r, t in peaks:
                d = math.hypot(x - px, (z - pz) * 1.25) / r; a = math.atan2(z - pz, x - px); ridge = abs(math.sin(a * 2.5 + v + px * 5 + 1.2 * noise.noise(V((x * 2, z * 2, v)))))
                h = max(h, t * (1 - d * (1.02 + .35 * ridge)) ** 1. if d < 1.3 else -1.)
            return h + .09 * noise.noise(V((x * 5, z * 5, v * 3))) + .04 * noise.noise(V((x * 11, z * 11, v)))
        heightmap(k, fn, 1.3, 44, 620, ICE)
        k.finish(None, crease=0, wear=.1, dusty=0, reach=.5, tint=lambda c, n, col, i: mix(mix(mix(rgb(ICE_LO), rgb(ICE), .35 + .6 * c.y), rgb(ICE_HI), max(0, -n.x) * .45), rgb(SNOW), max(0, min(1, (n.y - .5 + .5 * (c.y - .45)) * 4))))
    # Afloramento: placas de gelo empurradas para fora do chão (raio 1).
    for v in range(2):
        k = Kit(f'ice-crag-{v + 1}')
        for i in range(11):  # tudo tomba para o mesmo lado, como placa empurrada
            a = i * 2.4 + v; r = .2 * i ** .72; h = (1.75 - .12 * i) * rng.uniform(.75, 1.15); crystal(k, (math.sin(a) * r, -.25, math.cos(a) * r * .8), (.38 + .1 * math.sin(i * 2) + .2 * math.sin(a), 1, .16 * math.cos(a) - .12), max(.45, h), rng.uniform(.2, .34) * (1.15 - .04 * i), (ICE, ICE_LO, ICE_HI)[i % 3], 4 + i % 3, i * 1.3)
        k.lathe([(1.35, -.25), (1.1, -.02), (.75, .1), (.3, .12)], 12, DRIFT, None, lambda a, r, y, v=v: (r * (1 + .22 * math.sin(a * 2 + v) + .12 * math.sin(a * 5)), y))
        k.finish(None, crease=0, wear=.1, dusty=0, reach=.6, tint=icy)
    # Câmara sob o lago: flores de gelo acesas e pingentes do teto.
    k = Kit('ice-bloom'); g = Kit('ice-bloom-light')
    for i in range(9): a = i * 2.4; t = .12 * i ** .7; L = 1.9 - .15 * i; crystal(g if i % 3 != 1 else k, (math.sin(a) * t, 0, math.cos(a) * t), (math.sin(a) * (.08 + .1 * i), 1, math.cos(a) * (.08 + .1 * i)), L, L * .13, GLOW if i % 3 != 1 else ICE_LO, 6, i)
    k.lathe([(.85, -.15), (.7, .06), (.4, .16), (.1, .18)], 9, DRIFT, None, lambda a, r, y: (r * (1 + .15 * math.sin(a * 3)), y))
    k.finish(None, crease=0, wear=.1, dusty=0, reach=.4, tint=icy); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lit)
    k = Kit('ice-fall')
    for i in range(11): a = i * 2.4; r = .2 * i ** .6; L = 2.3 - .16 * i + rng.uniform(-.2, .2); k.lathe([(.001, -L), (.07, -L * .7), (.15, -L * .25), (.26, .1)], 5, ICE if i % 2 else ICE_HI, place((math.sin(a) * r, 0, math.cos(a) * r), (0, a, 0)))
    k.finish(None, crease=0, wear=.08, dusty=0, reach=.4, tint=lambda c, n, col, i: mix(mix(col, rgb(SNOW), max(0, 1 + c.y) * .4), rgb(ICE_LO), max(0, -c.y - 1) * .25))
    # Nave-semente: casca aberta de lado, nervuras de madeira viva e sementes acesas. Eixo Z, popa em +Z.
    HUSK, HUSK_IN, RIB = 0x5A4668, 0x2B1D33, 0xB67D52; k = Kit('seed-ship'); g = Kit('seed-ship-light'); prof = [(-17, .5), (-15.6, 2.0), (-13, 3.2), (-9, 4.3), (-4, 4.9), (1, 5.0), (6, 4.6), (10, 3.8), (13, 2.9), (15.2, 2.2), (16.6, 1.9)]
    for scale, color in ((1., HUSK), (.93, HUSK_IN)):
        p = bmesh.new(); seg = 26; rows = []
        for z, r in prof: rows.append([p.verts.new((math.sin(a) * r * scale * (1 + .035 * math.cos(a * 8)), math.cos(a) * r * scale * .93, z)) for a in (i / seg * math.tau for i in range(seg))])
        for lo, hi in zip(rows, rows[1:]):
            for i in range(seg): p.faces.new((lo[i], hi[i], hi[(i + 1) % seg], lo[(i + 1) % seg]))
        gone = []
        for f in p.faces:  # rasgo do impacto: um lado inteiro e um furo no alto
            c = f.calc_center_median(); a = math.atan2(c.x, c.y); e = .55 * noise.noise(V((c.x * .5, c.y * .5, c.z * .45)))
            if (abs(c.z + 1.5) / 8.2) ** 2 + ((a - 1.35) / .95) ** 2 < 1 + e or (abs(c.z - 7) / 2.6) ** 2 + ((a + .7) / .42) ** 2 < 1 + e: gone.append(f)
        bmesh.ops.delete(p, geom=gone, context='FACES'); p.normal_update()
        out = sum(f.normal.dot(V((f.calc_center_median().x, f.calc_center_median().y, 0))) for f in p.faces) > 0
        if out != (color == HUSK): bmesh.ops.reverse_faces(p, faces=p.faces)
        k.add(p, color)
    for i in range(8):  # nervuras de proa a popa
        a = i / 8 * math.tau; root(k, [V((math.sin(a) * r * 1.03, math.cos(a) * r * .96, z)) for z, r in prof[1::2]], .34, .3, RIB, 6, 3, ridge=.08, phase=i, tip=False)
    for z, r in ((-10.6, 3.95), (-5, 4.85), (.8, 5.05), (6.4, 4.55), (11.4, 3.4)): k.ring((0, 0, 0), 1, .045, RIB, (math.pi / 2, 0, 0), 26, 5); fs = k.bm.verts[:]; n = 26 * 5; [setattr(v, 'co', V((v.co.x * r * 1.05, v.co.y * r * .98, z + v.co.z * 7))) for v in fs[-n:]]
    for i in range(6):  # pétalas da popa, abertas pelo impacto
        a = i / 6 * math.tau + .3; d = V((math.sin(a), math.cos(a), 0)); L = 9 + 2.5 * math.sin(i * 2.6); pts = [d * 1.6 + V((0, 0, 15.5)), d * 3.3 + V((0, 0, 18.5)), d * 4.9 + V((0, 0, 15.5 + L * .7)), d * (4.2 + .8 * (i % 2)) + V((0, 0, 15.5 + L))]
        line = root(k, pts, .42, .06, RIB, 6, 4, phase=i); s = d.cross(V((0, 0, 1))); p = bmesh.new(); left, right = [], []
        for t, q in enumerate(line): w = 1.35 * math.sin(min(1, t / (len(line) - 1) * 1.15) * math.pi) ** .7 if t < len(line) - 1 else .02; left.append(p.verts.new(q - s * w + d * .3 * w)); right.append(p.verts.new(q + s * w + d * .3 * w))
        mid = [p.verts.new(q) for q in line]
        for t in range(len(line) - 1): p.faces.new((left[t], left[t + 1], mid[t + 1], mid[t])); p.faces.new((mid[t], mid[t + 1], right[t + 1], right[t]))
        q = p.copy(); bmesh.ops.reverse_faces(q, faces=q.faces); k.add(p, MOSS); k.add(q, BARK)
    for i in range(16):  # sementes no berço
        a = 1.35 + .8 * math.sin(i * 2.1); z = -8.5 + i * .92; r = 3.1 + .3 * math.sin(i * 3.3); at = V((math.sin(a) * r * .8, math.cos(a) * r * .8 - .6, z)); crystal(g, at, (math.sin(a), math.cos(a), .2 * math.sin(i)), 1.15 + .4 * (i % 3), .3, GLOW, 6, i)
        root(k, [V((-1.8, -1.6, z * .9)), at * .6 + V((-.5, -.4, 0)), at], .16, .07, RIB, 5, 3, phase=i)
    root(k, [V((-1.6, -1.6, -13)), V((-1.9, -1.9, -4)), V((-1.7, -1.5, 5)), V((-.6, -.6, 13))], .55, .4, RIB, 7, 4)
    for x, y, z, r in ((-1.5, -3.6, -12, 2.4), (2.6, -3.4, -9, 2.2), (-3.9, -2.4, -7, 1.9), (3.2, -3.9, -3.5, 1.6), (-3.8, -3.2, -1, 1.5)): lump(k, [((x, y, z), (r, r * .75, r * 1.25))], ICE_HI, .42, 130, int(r * 100), .14, 10, .22, 1., freq=.8)
    k.finish(None, crease=0, wear=.1, dusty=0, reach=3., tint=lambda c, n, col, i: mix(icy(c * .4, n, col, i) if i == ICE_HI else barky(c, n, col, i), rgb(SNOW), max(0, min(1, (V((n.x, n.y * .88 + n.z * .48, 0)).y - .62) * 3)) * (.75 if i in (HUSK, RIB) else 0)))
    g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lit)
    # Espelho do pico: moldura em pétalas de pedra, virada para +Z.
    k = Kit('mirror-frame')
    for i in range(12): a0 = i / 12 * math.tau; sector(k, a0 + .02, a0 + math.tau / 12 - .02, 2.92, 3.32, -.2, .22, RUNE, .05, 2, cy=0)
    for i in range(6):
        a = i / 6 * math.tau; root(k, [polar(a, 3.2, 0), polar(a + .07, 3.9, 0, .15), polar(a + .2, 4.55, 0, .5)], .3, .04, 0xB67D52, 6, 3, phase=i); root(k, [polar(a, 3.1, 0, -.1), polar(a, 1.7, 0, -.75), V((0, 0, -.95))], .15, .2, 0xB67D52, 5, 3, phase=i, tip=False)
    k.lathe([(.5, -.2), (.62, 0), (.5, .22), (.001, .28)], 9, RUNE, place((0, 0, -.95), (-math.pi / 2, 0, 0))); k.finish(None, crease=0, wear=.1, dusty=0, reach=.6, tint=runic)
    k = Kit('mirror-post'); k.lathe([(.95, -.6), (.85, .3), (.55, .55), (.42, 2.6), (.36, 4.7), (.55, 4.9), (.5, 5.3), (.2, 5.45)], 7, RUNE, None, lambda a, r, y: (r * (1 + .05 * math.sin(a * 3 + y)), y)); root(k, [V((1.5, -.2, .4)), V((.75, .35, .4)), V((.2, 1.5, .52)), V((-.42, 2.7, .1)), V((-.1, 3.9, -.42)), V((.35, 4.8, -.1))], .16, .05, BARK, 6, 4)
    k.lathe([(1.7, -.2), (1.3, .05), (.8, .2), (.3, .22)], 11, DRIFT, None, lambda a, r, y: (r * (1 + .15 * math.sin(a * 3)), y)); k.finish(None, crease=0, wear=.1, dusty=0, reach=.7, tint=lambda c, n, col, i: col if i == DRIFT else barky(c, n, col, i))
    # Pedestal das descobertas, nos dois mundos.
    k = Kit('relic-foot'); g = Kit('relic-foot-light'); k.lathe([(1.35, -.4), (1.25, .12), (1.02, .2), (.98, .3)], 8, RUNE); k.lathe([(.82, .26), (.62, .5), (.6, .66), (.86, .84), (.9, .96), (.7, 1.0), (.55, .9), (.001, .88)], 8, RUNE, place((0, 0, 0), (0, .39, 0)))
    for i in range(4): a = i / 4 * math.tau + .4; root(k, [(math.sin(a) * 1.9, -.12, math.cos(a) * 1.9), (math.sin(a + .2) * 1.3, .24, math.cos(a + .2) * 1.3), (math.sin(a + .5) * .72, .62, math.cos(a + .5) * .72), (math.sin(a + .9) * .92, 1.0, math.cos(a + .9) * .92)], .13, .04, BARK, 5, 3, phase=i)
    for i in range(8): a = (i + .5) / 8 * math.tau; g.box((math.sin(a) * 1.135, .14, math.cos(a) * 1.135), (.3, .04, .05), GLOW, (-.45, a, 0), 0)
    g.lathe([(.66, .9), (.5, .92), (.5, .905)], 16, GLOW); k.finish(None, crease=0, wear=.12, dusty=0, reach=.6, tint=barky); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lambda c, n, col, i: rgb(i) * 1.6)


def dust_world():
    rng = random.Random(421)
    # Rochas cavadas pelo vento, em camadas (cabem na esfera de colisão de raio 1, centro a 0,3).
    for v in range(3):
        k = Kit(f'dust-rock-{v + 1}'); prof = []; y = -.62
        while y < 1.0:  # camadas de espessura desigual, umas mais duras que as outras
            r = math.sqrt(max(.02, 1 - ((y - .22) / .93) ** 2)); hard = rng.uniform(-.07, .06); t = rng.uniform(.1, .27); prof += [(max(.08, r + hard - .04), y), (max(.08, r + hard + .02), y + t * .45), (max(.06, r + hard - .05), y + t * .9)]; y += t
        prof.append((.001, max(p[1] for p in prof) + .06))
        def warp(a, r, y, v=v): q = V((math.sin(a) * 1.2, y * .9, math.cos(a) * 1.2 + v * 5)); return (r * (1 + .42 * noise.noise(q) + .13 * math.sin(a * 2 + v * 2) + .08 * noise.noise(q * 3)), y + .17 * noise.noise(q * 1.3) * (1 if y > -.4 else 0) + .12 * r * math.sin(a + v))
        k.lathe(prof, 13, RUST, None, warp)
        for i in range(4): a = rng.uniform(0, math.tau); s = rng.uniform(.1, .22); k.box((math.sin(a) * 1.35, -.02, math.cos(a) * 1.35), (s * 1.5, s, s * 1.2), RUST, (rng.uniform(-.4, .4), a, .3), s * .2)
        k.finish(None, crease=0, wear=.1, dusty=0, reach=.7, tint=lambda c, n, col, i, f=strata(5., v): f(c, n, col, i) if i == RUST else mix(col, rgb(PALE), .3))
    # Chaminés de fada: coluna fina com o chapéu de rocha dura que a protegeu.
    for v in range(2):
        k = Kit(f'hoodoo-{v + 1}'); H = (7.4, 5.2)[v]; prof = [(2.1, -.8), (1.75, .1), (1.35, .8)]
        y = 1.1
        while y < H - 1.3: t = rng.uniform(.3, 1.05); w = 1.16 - .4 * y / H + rng.uniform(-.1, .12); prof += [(w - .05, y), (w + .05, y + t * .5), (w - .08, y + t * .94)]; y += t
        prof += [(.7, H - 1.1), (1.45, H - .86), (1.72, H - .5), (1.5, H - .12), (.8, H + .14), (.001, H + .17)]
        k.lathe(prof, 12, RUST, None, lambda a, r, y, v=v, H=H: (r * (1 + .34 * noise.noise(V((math.sin(a) * 1.1, y * .42, math.cos(a) * 1.1 + v * 4))) + .07 * math.sin(a * 3 + y)) + .3 * math.sin(a + 1 + v) * (y / H) ** 2, y + .14 * math.sin(a * 2 + y) * min(1, r)))
        for i in range(5): a = i * 1.35 + v; s = rng.uniform(.25, .55); k.box((math.sin(a) * 2.5, .08, math.cos(a) * 2.5), (s * 1.4, s, s), RUST, (.3, a, .2), s * .15)
        k.finish(None, crease=0, wear=.1, dusty=0, reach=1.5, tint=lambda c, n, col, i, f=strata(1.7, 7 + v): f(c, n, col, i) if i == RUST else mix(col, rgb(PALE), .3))
    # Fumarola: cone de crosta queimada com a garganta acesa.
    k = Kit('fumarole'); g = Kit('fumarole-light')
    def crust(a, r, y): return (r * (1 + .1 * math.sin(a * 3 + y * 2) + .12 * noise.noise(V((math.sin(a) * 1.6, y * 1.5, math.cos(a) * 1.6)))), y + (.16 * math.sin(a * 2 + .7) if .9 < y < 2.5 and r < 1 else 0))
    k.lathe([(3.1, -.6), (2.7, -.02), (2.2, .14), (1.75, .4), (1.62, .62), (1.25, .86), (1.16, 1.12), (.86, 1.42), (.8, 1.72), (.62, 1.78), (.5, 1.5), (.4, .7)], 18, CHAR, None, crust); g.lathe([(.56, 1.38), (.3, 1.32), (.001, 1.3)], 12, GLOW)
    for i in range(7):  # fendas acesas descendo o cone
        a = i / 7 * math.tau + .3; pts = [V((math.sin(a + j * .07 * (-1) ** i) * r, y, math.cos(a + j * .07 * (-1) ** i) * r)) for j, (r, y) in enumerate(((.9, 1.5), (1.24, 1.04), (1.68, .62), (2.1, .26)))]; root(g, pts[:3 + i % 2], .075, .02, GLOW, 5, 2, 0)
    for i in range(6): a = i * 1.1 + .5; s = rng.uniform(.18, .36); k.box((math.sin(a) * 2.5, .1, math.cos(a) * 2.5), (s, s * .8, s * 1.2), CHAR, (.4, a, .2), s * .2)
    k.finish(None, crease=0, wear=.15, dusty=0, reach=.8, tint=lambda c, n, col, i: mix(mix(col, rgb(0xB5542E), max(0, .5 - abs(c.y - 1.5)) * .9), rgb(SAND), max(0, min(1, (math.hypot(c.x, c.z) - 2.1) * 1.1)))); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lambda c, n, col, i: rgb(i) * 1.6)
    # Mesas do horizonte: base de raio 1, altura 1.
    for v in range(3):
        k = Kit(f'mesa-range-{v + 1}'); plates = [((-.3, .05), .5, .66), ((.25, -.05), .56, 1.0), ((.72, .1), .3, .5), ((-.8, -.05), .26, .36)][:4 - v % 2]
        def fn(x, z, v=v, plates=plates):
            h = -.2
            for j, ((px, pz), r, t) in enumerate(plates):
                a = math.atan2(z - pz, x - px); d = math.hypot(x - px, (z - pz) * 1.2) / r + .12 * math.sin(a * 5 + v + j) + .09 * noise.noise(V((x * 6, z * 6, v))); t *= 1 - .22 * ((v + j) % 3)
                k1 = max(0, min(1, (1 - d) / .1)); k2 = max(0, min(1, (1.42 - d) / .42)); h = max(h, t * (.66 * k1 + .34 * k2 * k2) if d < 1.42 else -.2); e = max(0, min(1, (.62 - d) / .1)); h = max(h, t * (1 + .24 * e) if d < .62 else h)
            return h + .012 * noise.noise(V((x * 9, z * 9, 0)))
        heightmap(k, fn, 1.35, 50, 760, RUST)
        k.finish(None, crease=0, wear=.08, dusty=0, reach=.4, tint=strata(11., 3 + v))
    # Boca do túnel: arco de rocha; o vão tem 6,6 de meia largura e 8,6 de altura.
    k = Kit('tunnel-mouth'); parts = []
    for i in range(15): t = i / 14 * math.pi; s = 1.9 + .55 * math.sin(i * 2.7); parts.append(((math.cos(t) * 8.35, math.sin(t) ** .7 * 10.0 - .2, .5 * math.sin(i * 1.9)), (s, s * .95, 2.7)))
    for s in (-1, 1): parts += [((s * 9.6, .4, 1.9), (2.6, 2.0, 2.3)), ((s * 9.8, .3, -1.8), (2.5, 1.9, 2.4)), ((s * 8.8, 3.2, .3), (2.0, 2.6, 2.5)), ((s * 11.4, -.2, .3), (2.3, 1.3, 2.9))]
    lump(k, parts, RUST, .42, 1500, 431, .28, 70, .5, 2.2, freq=.45, holes=[((0, .2, z), (6.75, 8.75, 3.2)) for z in (-4, -2, 0, 2, 4)])
    k.finish(None, crease=0, wear=.1, dusty=0, reach=2.4, tint=strata(1.15, 2))
    # Forja: cadinho em garras e pilar do salão (raio e altura 1).
    k = Kit('crucible'); g = Kit('crucible-light'); IRON = 0x4A4052; k.lathe([(1.5, -.2), (1.45, .15), (1.0, .3), (1.05, .45), (1.75, .8), (2.12, 1.25), (2.2, 1.55), (2.0, 1.66), (1.82, 1.5), (1.7, 1.38), (.001, 1.36)], 16, IRON); g.lathe([(1.76, 1.42), (1.2, 1.46), (.001, 1.47)], 16, GLOW)
    for i in range(5):
        a = i / 5 * math.tau; o = V((math.sin(a), 0, math.cos(a))); root(k, [o * 2.9 + V((0, -.2, 0)), o * 2.75 + V((0, .5, 0)), o * 2.45 + V((0, 1.3, 0)), o * 2.3 + V((0, 2.1, 0)), o * 1.75 + V((0, 2.45, 0))], .3, .05, RUNE, 6, 4, phase=i); b = a + math.tau / 10; g.box((math.sin(b) * 1.95, 1.02, math.cos(b) * 1.95), (.5, .07, .07), GLOW, (-.65, b, 0), 0)
    k.finish(None, crease=0, wear=.15, dusty=0, reach=1., tint=runic); g.finish(None, crease=0, wear=0, dusty=0, reach=.1, tint=lambda c, n, col, i: rgb(i) * 1.6)
    k = Kit('forge-pillar'); k.lathe([(1.5, -.05), (1.3, .03), (1.0, .1)] + [(.86 + .07 * math.sin(i * 2.4), .14 + i * .08) for i in range(9)] + [(.95, .86), (1.3, .95), (1.7, 1.05)], 10, RUST, None, lambda a, r, y: (r * (1 + .14 * noise.noise(V((math.sin(a) * 1.3, y * 5, math.cos(a) * 1.3)))), y)); k.finish(None, crease=0, wear=.1, dusty=0, reach=.5, tint=strata(9., 5))
    # Coluna larga de topo plano onde brota o âmbar (raio e altura 1).
    k = Kit('dust-column'); prof = [(1.5, -.4), (1.28, .0), (1.12, .06)]
    for i in range(6): prof += [(1.0 + (.07 if i % 2 else -.03), .1 + i * .13), (.99 + (.07 if i % 2 else -.03), .21 + i * .13)]
    k.lathe(prof + [(1.02, .9), (1.04, .97), (.97, 1.0), (.001, 1.0)], 18, RUST, None, lambda a, r, y: (r * (1 + (.09 * noise.noise(V((math.sin(a) * 1.7, y * 2.4, math.cos(a) * 1.7))) if y < .92 else 0)), y)); k.finish(None, crease=0, wear=.1, dusty=0, reach=.6, tint=strata(8., 6))
    # Crânio do colosso, focinho em +Z.
    BONE2, OLD = 0xF3E2C2, 0xCFAE84; k = Kit('colossus-skull')
    lump(k, [((0, .7, -.4), (3.7, 2.9, 4.0)), ((0, 1.9, -1.8), (2.5, 1.7, 2.6)), ((0, -.4, 3.6), (2.5, 1.6, 3.6)), ((0, -.5, 6.6), (1.9, 1.15, 1.9)), ((-2.7, -.3, .8), (1.5, 1.2, 2.2)), ((2.7, -.3, .8), (1.5, 1.2, 2.2)), ((-1.9, 1.9, 2.0), (1.3, .75, 1.3)), ((1.9, 1.9, 2.0), (1.3, .75, 1.3))], BONE2, .27, 1700, 441, .1, 26, .22, 1.3, freq=.7,
         holes=[((s * 2.75, .95, 2.75), (1.25, 1.05, 1.35)) for s in (-1, 1)] + [((s * .75, .25, 7.9), (.42, .5, .9)) for s in (-1, 1)] + [((s * 3.6, .1, -1.6), (.8, .9, 1.2)) for s in (-1, 1)] + [((.5, 3.6, -.8), (.32, .9, 1.7)), ((0, -2.6, 3), (1.5, 1.3, 4.4))])
    for s in (-1, 1):
        root(k, [(s * 2.3, 2.3, -2.0), (s * 3.9, 3.7, -3.4), (s * 5.3, 4.2, -5.6), (s * 5.5, 5.6, -7.6)], .85, .06, OLD, 8, 5, ridge=.1, phase=s); root(k, [(s * 1.4, 2.9, -2.6), (s * 1.9, 4.3, -3.9), (s * 1.8, 5.2, -5.5)], .5, .05, OLD, 7, 4, ridge=.1)
        for i in range(8): z = 1.6 + i * .78; x = s * (2.15 - max(0, i - 3) * .23); L = 1.0 + .55 * math.sin(i * 1.9) ** 2 + (.7 if i == 6 else 0); k.lathe([(.001, -L), (.12, -L * .55), (.24, 0), (.2, .3)], 6, OLD, place((x, -1.35, z), (0, 0, s * .12)))
        root(k, [(s * 3.0, -1.9, -.8), (s * 2.9, -2.8, 1.8), (s * 2.2, -3.0, 5.0), (s * .7, -2.7, 7.4)], .62, .42, OLD, 7, 4, ridge=.05, tip=False)
    k.finish(None, crease=0, wear=.12, dusty=0, reach=2., tint=lambda c, n, col, i: mix(mix(col, rgb(0x8E5B3E), max(0, -.9 - c.y) * .28 + .3 * max(0, noise.noise(c * .8))), rgb(0x4B2A2C), max(0, 1 - (c - V((math.copysign(2.75, c.x), .95, 2.75))).length / 1.5) * .9))
    # Flor de vento: roda de seis pétalas (plano XY) e o tronco de 11 m.
    k = Kit('wind-wheel'); RIB = 0xB67D52
    for i in range(6):
        m = Matrix.Rotation(i / 6 * math.tau, 4, 'Z'); p = bmesh.new(); L, W = 7, 5; g_ = []
        for a in range(L + 1):
            t = a / L; w = 1.25 * math.sin(math.pi * min(1, .12 + t * .92)) ** .6 * (1 if a < L else .05); g_.append([p.verts.new((w * (b / W * 2 - 1) + .55 * t * t, .8 + 5.2 * t, .32 * (b / W * 2 - 1) + .12 * math.sin(b / W * math.pi) - .25 * t)) for b in range(W + 1)])
        for a in range(L):
            for b in range(W): p.faces.new((g_[a][b], g_[a][b + 1], g_[a + 1][b + 1], g_[a + 1][b]))
        q = p.copy(); bmesh.ops.reverse_faces(q, faces=q.faces); col = MOSS if i % 2 else 0xF0A35C; k.add(p, col, m); k.add(q, col, m)
        root(k, [m @ V(t) for t in ((0, .3, .05), (.05, 2.4, .1), (.25, 4.4, -.04), (.55, 6.1, -.2))], .15, .03, RIB, 6, 3)
        for t, x in ((1.7, .95), (2.9, 1.0), (4.0, .8)): root(k, [m @ V((.05, t, .08)), m @ V((x, t + .75, .32))], .06, .02, RIB, 4, 2, 0); root(k, [m @ V((.05, t, .08)), m @ V((-x * .85, t + .75, -.25))], .06, .02, RIB, 4, 2, 0)
    k.lathe([(.55, -.5), (.85, -.2), (.9, .2), (.6, .55), (.25, .75), (.001, .8)], 10, RUNE, place((0, 0, .05), (math.pi / 2, 0, 0))); k.finish(None, crease=.5, wear=.1, dusty=0, reach=1., tint=lambda c, n, col, i: runic(c, n, col, i) if i == RUNE else mix(col, rgb(PALE), max(0, noise.noise(c * 1.4)) * .3))
    k = Kit('wind-mast'); k.lathe([(1.5, -.8), (1.2, .1), (.8, .5), (.55, 1.6), (.42, 5), (.36, 9), (.45, 10.2), (.7, 10.6), (.6, 11.0), (.3, 11.1)], 8, RUNE, None, lambda a, r, y: (r * (1 + .06 * math.sin(a * 3 + y * .8)), y))
    for s in (0, 1, 2): pts = [V((math.sin(s * 2.1) * 2.6, -.3, math.cos(s * 2.1) * 2.6))] + [V((math.sin(s * 2.1 + j * .85) * (1.0 - .06 * j), .4 + j * 1.35, math.cos(s * 2.1 + j * .85) * (1.0 - .06 * j))) for j in range(8)]; root(k, [q if j == 0 else V((q.x * .75, q.y, q.z * .75)) for j, q in enumerate(pts)], .26, .05, BARK if s else RIB, 6, 3, phase=s)
    k.finish(None, crease=0, wear=.12, dusty=0, reach=1., tint=barky)


# ------------------------------------------------------------------ exportação

def export():
    rows = []
    for ob in sorted((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: o.name):
        bm = back(ob); bm.transform(TO_BLENDER); bm.transform(TO_GAME @ ob.matrix_world)
        bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update(); bm.verts.ensure_lookup_table()
        layer = bm.loops.layers.color.get('Cor') or bm.loops.layers.color.active
        pts = np.array([v.co[:] for v in bm.verts]); scale = float(np.abs(pts).max() / 32000)
        idx = np.array([[v.index for v in f.verts] for f in bm.faces], np.uint16)
        col = np.array([[round(max(0, min(1, x)) * 255) for x in f.loops[0][layer][:3]] for f in bm.faces], np.uint8)
        assert len(pts) < 65535
        b = lambda a: base64.b64encode(a.tobytes()).decode()
        rows.append((ob.name, len(idx), f"  '{ob.name}': {{ scale: {scale:.8f}, crease: {float(ob.get('quina', 0)):.2f},\n    position: '{b(np.round(pts / scale).astype(np.int16))}',\n    index: '{b(idx)}',\n    color: '{b(col)}' }},\n"))
        bm.free()
    ids = ' | '.join(f"'{r[0]}'" for r in rows)
    OUT.write_text("// Gerado por tools/blender/build.py a partir de moonhold_mapa.blend. Não editar à mão.\nimport type { PackedModel } from './mapModel.ts';\n\n"
                   f"export type MapModelId = {ids};\n\nexport const mapModels: Readonly<Record<MapModelId, PackedModel>> = {{\n" + ''.join(r[2] for r in rows) + '};\n', encoding='utf-8')
    for r in rows: print(f'{r[0]:10} {r[1]:6} triângulos')
    print('total', sum(r[1] for r in rows), 'triângulos,', OUT.stat().st_size // 1024, 'KB')


if '--so-exportar' in sys.argv:
    bpy.ops.wm.open_mainfile(filepath=str(BLEND))
else:
    fresh()
    for i in range(5): loose_rock(i)
    crag(); mesa(); pocket(); chawla(); tear(); fin()
    canteen(); workshop(); greenhouse(); relay_tower(); habitat(); pod(); pod_door(); air_tank(); gas_tank()
    for i in range(1, 5): scrap(i)
    saltador(); pedrisco(); meteor(); chamber(); duel(); great_gate(); small_gates(); ice_world(); dust_world()
    mat = bpy.data.materials.new('Pintura'); mat.use_nodes = True; nt = mat.node_tree
    at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Cor'
    shader = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if shader: nt.links.new(at.outputs['Color'], shader.inputs['Base Color'])
    for ob in bpy.data.objects: ob.data.materials.append(mat)
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)
export()
