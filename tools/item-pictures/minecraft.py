"""Minecraft item pictures, drawn from Pixel Perfection CE (CC BY-SA 4.0).

No Mojang textures are used. Items the pack doesn't have yet are recoloured or
drawn here, and stay under the same licence. Every item gets an explicit or
rule-based picture; an unknown name raises instead of falling back silently."""
import math
import pathlib

import numpy as np
from PIL import Image

from glyphs import glyph

TEX = None  # set by gen.py: .../assets/minecraft/textures
SIZE = 128


# ---------- textures (16x16 RGBA float arrays) ----------
def t(name):
    if isinstance(name, np.ndarray):
        return name
    p = TEX / (name + ".png")
    if not p.exists():
        p = TEX / "block" / (name + ".png")
    im = Image.open(p).convert("RGBA")
    im = im.crop((0, 0, im.width, im.width))  # first frame of animations
    if im.width != 16:
        im = im.resize((16, 16), Image.NEAREST)
    return np.asarray(im).astype(float)


def item(name):
    return t("item/" + name)


def rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)


def recol(tex, color, contrast=1.0):
    """Keep the shading of a texture, replace its colour."""
    a = t(tex).copy()
    lum = a[..., :3] @ [0.3, 0.59, 0.11]
    m = lum[a[..., 3] > 0].mean()
    k = 1 + (lum / m - 1) * contrast
    a[..., :3] = np.clip(k[..., None] * rgb(color), 0, 255)
    return a


def over(base, top):
    b, o = t(base).copy(), t(top)
    al = o[..., 3:] / 255
    b[..., :3] = o[..., :3] * al + b[..., :3] * (1 - al)
    b[..., 3] = np.maximum(b[..., 3], o[..., 3])
    return b


def alpha(tex, k):
    a = t(tex).copy()
    a[..., 3] *= k
    return a


def solid(color):
    a = np.zeros((16, 16, 4))
    a[..., :3], a[..., 3] = rgb(color), 255
    return a


def px(rows, **pal):
    """Pixel art from text rows; '.' is empty, letters come from pal."""
    a = np.zeros((16, 16, 4))
    y0 = (16 - len(rows)) // 2
    for y, r in enumerate(rows):
        x0 = (16 - len(r)) // 2
        for x, c in enumerate(r):
            if c != ".":
                a[y + y0, x + x0, :3], a[y + y0, x + x0, 3] = rgb(pal[c]), 255
    return a


def speck(base, color, every=5, seed=1):
    a = t(base).copy()
    r = np.random.default_rng(seed)
    m = (r.random((16, 16)) < 1 / every) & (a[..., 3] > 0)
    a[m, :3] = rgb(color) * r.uniform(.8, 1.15, (m.sum(), 1)).clip(0, 1.2)
    a[..., :3] = a[..., :3].clip(0, 255)
    return a


def frame(base, color, w=1):
    a = t(base).copy()
    m = np.ones((16, 16), bool)
    m[w:-w, w:-w] = False
    a[m, :3], a[m, 3] = rgb(color), 255
    return a


def window(base, color, x0, y0, x1, y1):
    a = t(base).copy()
    a[y0:y1, x0:x1, :3], a[y0:y1, x0:x1, 3] = rgb(color), 255
    return a


# ---------- drawing ----------
def flat(tex):
    a = Image.fromarray(t(tex).astype("uint8"), "RGBA")
    out = Image.new("RGBA", (SIZE, SIZE))
    out.paste(a.resize((112, 112), Image.NEAREST), (8, 8))
    return out


def tall(top, bottom):
    a = np.vstack([t(top), t(bottom)]).astype("uint8")
    im = Image.fromarray(a, "RGBA")
    im = im.crop(im.getbbox())
    k = min(120 // im.height, 120 // im.width)
    im = im.resize((im.width * k, im.height * k), Image.NEAREST)
    out = Image.new("RGBA", (SIZE, SIZE))
    out.paste(im, ((SIZE - im.width) // 2, (SIZE - im.height) // 2))
    return out


def model(boxes, zoom=1.0):
    """Isometric picture of boxes: (x0,y0,z0,x1,y1,z1, top, left[, right]) in 0..16."""
    S, C = 2, math.cos(math.pi / 6)
    n = SIZE * S
    pts = [((x - z) * C, (x + z) / 2 - y) for b in boxes for x in (b[0], b[3]) for y in (b[1], b[4]) for z in (b[2], b[5])]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    k = min(n * .94 / (max(xs) - min(xs)), n * .94 / (max(ys) - min(ys)), 7.6 * 1.45) * zoom
    ox, oy = n / 2 - k * (max(xs) + min(xs)) / 2, n / 2 - k * (max(ys) + min(ys)) / 2
    out = np.zeros((n, n, 4))
    gy, gx = np.mgrid[0:n, 0:n] + .5
    px_, py_ = (gx - ox) / k, (gy - oy) / k

    def paint(tex, u, v, m, shade):
        a = t(tex)
        ui, vi = np.clip(u, 0, 15.999).astype(int), np.clip(v, 0, 15.999).astype(int)
        c = a[vi, ui]
        al = c[..., 3] / 255 * m
        out[..., :3] = c[..., :3] * shade * al[..., None] + out[..., :3] * (1 - al[..., None])
        out[..., 3] = al * 255 + out[..., 3] * (1 - al)

    for b in sorted(boxes, key=lambda b: (b[0] + b[3] + b[1] + b[4] + b[2] + b[5])):
        x0, y0, z0, x1, y1, z1, top, left = b[:8]
        right = b[8] if len(b) > 8 else left
        d = px_ / C
        # left face: z = z1
        x = d + z1
        y = (x + z1) / 2 - py_
        paint(left, x, 16 - y, (x >= x0) & (x < x1) & (y >= y0) & (y < y1), .82)
        # right face: x = x1
        z = x1 - d
        y = (x1 + z) / 2 - py_
        paint(right, 16 - z, 16 - y, (z >= z0) & (z < z1) & (y >= y0) & (y < y1), .62)
        # top face: y = y1
        s = 2 * (py_ + y1)
        x, z = (s + d) / 2, (s - d) / 2
        paint(top, x, z, (x >= x0) & (x < x1) & (z >= z0) & (z < z1), 1.0)
    im = Image.fromarray(out.clip(0, 255).astype("uint8"), "RGBA")
    return im.resize((SIZE, SIZE), Image.BOX)


def cube(side, top=None, right=None):
    top = side if top is None else top
    return model([(0, 0, 0, 16, 16, 16, top, side, side if right is None else right)])


def slab(tex):
    return model([(0, 0, 0, 16, 8, 16, tex, tex)])


def stairs(tex):
    return model([(0, 0, 0, 16, 8, 16, tex, tex), (0, 8, 0, 16, 16, 8, tex, tex)])


def carpet(tex, h=1.5):
    return model([(0, 0, 0, 16, h, 16, tex, tex)])


def button(tex):
    return model([(5, 0, 6, 11, 3, 10, tex, tex)], .55)


def plate(tex):
    return model([(1, 0, 1, 15, 1.5, 15, tex, tex)])


def fence(tex):
    return model([(6, 0, 1, 10, 16, 5, tex, tex), (6, 0, 11, 10, 16, 15, tex, tex),
                  (7, 12, 5, 9, 15, 11, tex, tex), (7, 6, 5, 9, 9, 11, tex, tex)])


def gate(tex):
    return model([(7, 5, 0, 9, 16, 2, tex, tex), (7, 5, 14, 9, 16, 16, tex, tex), (7, 6, 6, 9, 15, 10, tex, tex),
                  (7, 6, 2, 9, 9, 6, tex, tex), (7, 12, 2, 9, 15, 6, tex, tex),
                  (7, 6, 10, 9, 9, 14, tex, tex), (7, 12, 10, 9, 15, 14, tex, tex)])


def wall(tex):
    return model([(4, 0, 4, 12, 16, 12, tex, tex), (5, 0, 0, 11, 13, 4, tex, tex), (5, 0, 12, 11, 13, 16, tex, tex)])


def head(face, side, top):
    return model([(4, 0, 4, 12, 8, 12, top, face, side)], .8)


def ent(path, x, y, w, h, scale=None):
    """A part of an entity texture stretched over a 16x16 face."""
    im = Image.open(TEX / "entity" / (path + ".png")).convert("RGBA")
    k = im.width / (scale or 64)
    im = im.crop((round(x * k), round(y * k), round((x + w) * k), round((y + h) * k))).resize((16, 16), Image.NEAREST)
    return np.asarray(im).astype(float)


def mob_head(path, scale=64):
    def f(a):  # place the 8x8 face where the 8-wide head box samples it
        b = np.zeros((16, 16, 4))
        b[8:16, 4:12] = a[::2, ::2]
        return b
    top = np.zeros((16, 16, 4))
    top[4:12, 4:12] = ent(path, 8, 0, 8, 8, scale)[::2, ::2]
    return head(f(ent(path, 8, 8, 8, 8, scale)), f(ent(path, 0, 8, 8, 8, scale)), top)


def mark(base, icon, color="#2a1c14", size=58, dy=0):
    """A small symbol on top of a flat picture (sherds, patterns, templates)."""
    out = flat(base) if isinstance(base, np.ndarray) else base.copy()
    g = glyph(icon, 20).resize((size, size), Image.NEAREST)
    ink = Image.new("RGBA", g.size, tuple(int(c) for c in rgb(color)) + (255,))
    out.paste(ink, ((SIZE - size) // 2, (SIZE - size) // 2 + dy), g)
    return out


# ---------- materials the pack doesn't have ----------
def M(name):
    return MATS[name]()


GREEN, SPRUCE, BIRCH = "#5f9b3c", "#4f7f52", "#7ba653"
DS, TUFF, MUD, RESIN, CINN, SULF, CALC, COPPER = "#4b4b52", "#6c7067", "#8a6a50", "#e2702a", "#b23a34", "#d8c04a", "#dcdcd6", "#c4704c"
MATS = {
    "deepslate": lambda: recol("basalt_side", DS, .7), "cobbled_ds": lambda: recol("cobblestone", DS),
    "ds_bricks": lambda: recol("stone_bricks", DS), "ds_tiles": lambda: recol("polished_blackstone_bricks", DS),
    "tuff": lambda: recol("andesite", TUFF), "tuff_bricks": lambda: recol("stone_bricks", TUFF),
    "calcite": lambda: recol("diorite", CALC, .5), "copper": lambda: recol("polished_granite", COPPER, .7),
    "cut_copper": lambda: recol("quartz_bricks", COPPER, .9), "mud": lambda: recol("clay", "#3f3a3e"),
    "bamboo": lambda: recol("stripped_oak_log", "#d3b553"), "mangrove": lambda: recol("oak_log", "#6a4a38"),
    "amethyst": lambda: recol("packed_ice", "#8f63cf", 1.6), "moss": lambda: recol("green_wool", "#6b8a32"),
    "pale_moss": lambda: recol("green_wool", "#a5aca0"), "sculk": lambda: speck(solid("#0c1f27"), "#1c8f98", 7, 3),
    "sulfur": lambda: recol("sandstone_top", SULF), "cinnabar": lambda: recol("netherrack", CINN),
    "resin": lambda: recol("honeycomb_block", RESIN), "creak": lambda: recol("dark_oak_log", "#6f6a68"),
    "frogl": lambda: recol("shroomlight", "#f2dc96", .6), "drip": lambda: recol("granite", "#8c6b5a"),
    "trial": lambda: frame(speck(solid("#2b3e48"), "#3d5a66", 3, 5), "#4d6b77"),
}


def ore(kind, base="deepslate"):
    """Put the ore spots of a stone ore onto another rock."""
    a, s = t(kind), t("stone")
    d = np.abs(a[..., :3] - s[..., :3]).sum(-1) > 60
    b = M(base).copy()
    b[d] = a[d]
    return b


def pottery(icon):
    sherd = px(["...aabba......", "..abbbbbba....", ".abbbbbbbbba..", ".abbbbbbbbbba.", "abbbbbbbbbbbba", "abbbbbbbbbbbba", "abbbbbbbbbbbba",
                "abbbbbbbbbbba.", ".abbbbbbbbbbba", ".abbbbbbbbbbba", "..abbbbbbbbba.", "...abbbbbba...", ".....aabba...."], a="#6f3a28", b="#a85e42")
    return mark(sherd, icon, "#43180f", 60)


def template(icon, color):
    p = px(["..aaaaaaaa..", ".abbbbbbbba.", "abbbbbbbbbba", "abbbbbbbbbba", "abbbbbbbbbba", "abbbbbbbbbba", "abbbbbbbbbba",
            "abbbbbbbbbba", "abbbbbbbbbba", "abbbbbbbbbba", "abbbbbbbbbba", ".abbbbbbbba.", "..aabbbbaa..", "....aaaa...."], a="#2c3036", b=color)
    return mark(p, icon, "#14161a", 60, -4)


def bucket(icon, color):
    out = flat(item("water_bucket"))
    g = glyph(icon, 18).resize((54, 54), Image.NEAREST)
    out.paste(Image.new("RGBA", g.size, tuple(int(c) for c in rgb(color)) + (255,)), (37, 6), g)
    return out


def bottle(color, base="potion"):
    return flat(over(item(base), recol(item("potion_overlay"), color, .4)))


def pane(tex, a=1.0):
    return flat(alpha(tex, a))


def door(name, color=None):
    top, bot = t(name + "_door_top"), t(name + "_door_bottom")
    if color:
        top, bot = recol(top, color), recol(bot, color)
    return tall(top, bot)


def chest(front, top, lock="#d8d8d8"):
    f = window(window(front, "#2a1a0e", 0, 6, 16, 7), lock, 7, 5, 9, 9)
    return model([(1, 0, 1, 15, 14, 15, top, f, window(front, "#2a1a0e", 0, 6, 16, 7))])


def head_col(c, eye="#101010"):
    f = window(window(solid(c), eye, 5, 11, 7, 13), eye, 9, 11, 11, 13)
    return head(f, solid(c), solid(c))


def vault(glow):
    f = window(window(M("trial"), "#11181c", 4, 4, 12, 12), glow, 6, 6, 10, 10)
    return cube(f, frame(M("trial"), "#5f7f8b", 2))


def spawner(glow):
    f = M("trial").copy()
    f[3:13:3, 2:14], f[2:14, 3:13:3] = np.append(rgb("#141c20"), 255), np.append(rgb("#141c20"), 255)
    return cube(window(f, glow, 6, 6, 10, 10), M("trial"))


def sensor(tip):
    return model([(0, 0, 0, 16, 8, 16, frame(M("sculk"), "#123c47", 2), M("sculk")), (2, 8, 2, 4, 14, 4, solid(tip), solid(tip)),
                  (12, 8, 2, 14, 14, 4, solid(tip), solid(tip)), (2, 8, 12, 4, 14, 14, solid(tip), solid(tip)), (12, 8, 12, 14, 14, 14, solid(tip), solid(tip))])


def flower(petal, core, stem="#3f7a33"):
    return flat(px(["....pp....", "..pppppp..", ".pppccppp.", ".ppccccpp.", ".pppccppp.", "..pppppp..", "....ps....", ".....s....",
                    "..ss.s....", "...sss.ss.", ".....sss..", ".....s....", ".....s...."], p=petal, c=core, s=stem))


def petals(*cols):
    a = np.zeros((16, 16, 4))
    for i, (x, y) in enumerate([(3, 3), (10, 2), (6, 7), (12, 9), (2, 11), (8, 12)]):
        c = rgb(cols[i % len(cols)])
        for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
            a[y + dy, x + dx] = [*c, 255]
        a[y, x] = [*rgb("#f4d95a"), 255]
    return flat(a)


def spear_art(tip="#d9dde2"):
    a = np.zeros((16, 16, 4))
    for i in range(11):
        a[15 - i, i] = [*rgb("#7a5230"), 255]
        a[15 - i, i + 1] = [*rgb("#5a3a20"), 255]
    for x, y in ((11, 4), (12, 3), (13, 2), (14, 1), (11, 3), (12, 2), (13, 1), (12, 4), (13, 3), (14, 2), (10, 4), (11, 5)):
        a[y, x] = [*rgb(tip), 255]
    return flat(a)


def lying(tex):
    return model([(0, 0, 0, 16, .6, 16, tex, solid("#000000") * 0)])


SHERDS = dict(angler="fishing-pole", archer="archer", arms_up="muscle-up", blade="broadsword", brewer="standing-potion", burn="flame",
              danger="hazard-sign", explorer="treasure-map", flow="whirlwind", friend="smitten", guster="tornado", heart="hearts",
              heartbreak="broken-heart", howl="wolf-howl", miner="war-pick", mourner="tombstone", plenty="locked-chest", prize="trophy",
              scrape="wood-axe", sheaf="wheat", shelter="house", skull="death-skull", snort="snout")
BANNERS = dict(bordure_indented="square", field_masoned="brick-wall", flow="whirlwind", guster="tornado", thing="star-swirl")
PACK_BANNERS = dict(creeper_charge="creeper", flower_charge="flower", globe="globe", skull_charge="skull", snout="piglin")
TRIMS = dict(bolt=("bolt-shield", "#b87a54"), coast=("wave-crest", "#6f8f94"), dune=("desert", "#c9ae74"), eye=("eye-target", "#8fa08a"),
             flow=("whirlwind", "#6fa0b8"), host=("person", "#a87a5c"), raiser=("up-card", "#b08a5a"), rib=("ribcage", "#8a4a44"),
             sentry=("watchtower", "#8f8f8f"), shaper=("clay-brick", "#b5694a"), silence=("silence", "#33505a"), snout=("pig-face", "#5a5058"),
             spire=("tower-flag", "#a789b0"), tide=("big-wave", "#5f9a92"), vex=("fairy-wings", "#7d8a96"), ward=("guards", "#3f5a62"),
             wayfinder=("compass", "#b8895a"), wild=("leaf-swirl", "#6f8a4a"))
PLANKS, STONE = "oak_planks", "stone"
CROSS = {"brown", "red"}


def build_table():
    B, I = {}, {}
    m, r = M, recol
    lt, ls = "oak_log_top", "oak_log"
    B.update({
        "log": lambda: cube(ls, lt), "stripped_log": lambda: cube("stripped_oak_log", "stripped_oak_log_top"),
        "wood": lambda: cube(ls), "stripped_wood": lambda: cube("stripped_oak_log"),
        "block_of_bamboo": lambda: cube(r("oak_log", "#7f9a3a", .6), r("oak_log_top", "#c9b65a")),
        "block_of_stripped_bamboo": lambda: cube(m("bamboo"), r("oak_log_top", "#d8c06a")),
        "bamboo_mosaic": lambda: cube(r("bricks", "#cfae52", .7)), "planks": lambda: cube(PLANKS),
        "deepslate": lambda: cube(m("deepslate"), r("basalt_top", DS)), "chiseled_deepslate": lambda: cube(r("chiseled_stone_bricks", DS)),
        "cobbled_deepslate": lambda: cube(m("cobbled_ds")), "polished_deepslate": lambda: cube(r("smooth_stone", DS)),
        "deepslate_bricks": lambda: cube(m("ds_bricks")), "cracked_deepslate_bricks": lambda: cube(r("cracked_stone_bricks", DS)),
        "deepslate_tiles": lambda: cube(m("ds_tiles")), "cracked_deepslate_tiles": lambda: cube(r("cracked_polished_blackstone_bricks", DS)),
        "tuff": lambda: cube(m("tuff")), "chiseled_tuff": lambda: cube(r("chiseled_stone_bricks", TUFF)), "polished_tuff": lambda: cube(r("smooth_stone", TUFF)),
        "tuff_bricks": lambda: cube(m("tuff_bricks")), "chiseled_tuff_bricks": lambda: cube(r("chiseled_polished_blackstone", TUFF), m("tuff_bricks")),
        "packed_mud": lambda: cube(r("coarse_dirt", MUD)), "mud_bricks": lambda: cube(r("bricks", MUD)),
        "resin_bricks": lambda: cube(r("bricks", RESIN)), "chiseled_resin_bricks": lambda: cube(r("chiseled_nether_bricks", RESIN)),
        "smooth_sandstone": lambda: cube("sandstone_top"), "smooth_red_sandstone": lambda: cube("red_sandstone_top"),
        "cinnabar": lambda: cube(m("cinnabar")), "chiseled_cinnabar": lambda: cube(r("chiseled_stone_bricks", CINN)),
        "polished_cinnabar": lambda: cube(r("smooth_stone", CINN)), "cinnabar_bricks": lambda: cube(r("stone_bricks", CINN)),
        "sulfur": lambda: cube(m("sulfur")), "chiseled_sulfur": lambda: cube(r("chiseled_stone_bricks", SULF)),
        "polished_sulfur": lambda: cube(r("smooth_stone", SULF)), "sulfur_bricks": lambda: cube(r("stone_bricks", SULF)),
        "packed_ice_bricks": lambda: cube(r("stone_bricks", "#8fbdf0", .6)), "chiseled_packed_ice": lambda: cube(r("chiseled_stone_bricks", "#8fbdf0", .6)),
        "snow_bricks": lambda: cube(r("stone_bricks", "#e4eef4", .4)), "calcite": lambda: cube(m("calcite")),
        "polished_calcite": lambda: cube(r("smooth_stone", CALC, .5)), "polished_calcite_bricks": lambda: cube(r("stone_bricks", CALC, .5)),
        "calcite_pillar": lambda: cube(r("quartz_pillar", CALC, .8), r("quartz_pillar_top", CALC, .8)),
        "basalt": lambda: cube("basalt_side", "basalt_top"), "polished_basalt": lambda: cube("polished_basalt_side", "polished_basalt_top"),
        "smooth_basalt": lambda: cube(r("stone", "#4a4a4e")),
        "sandstone": lambda: cube("sandstone", "sandstone_top"), "red_sandstone": lambda: cube("red_sandstone", "red_sandstone_top"),
        "block_of_quartz": lambda: cube("quartz_block_side", "quartz_block_top"), "smooth_quartz_block": lambda: cube("quartz_block_bottom"),
        "quartz_pillar": lambda: cube("quartz_pillar", "quartz_pillar_top"), "chiseled_quartz_block": lambda: cube("chiseled_quartz_block", "chiseled_quartz_block_top"),
        "purpur_pillar": lambda: cube("purpur_pillar", "purpur_pillar_top"),
        "block_of_copper": lambda: cube(m("copper")), "chiseled_copper": lambda: cube(r("chiseled_stone_bricks", COPPER)),
        "cut_copper": lambda: cube(m("cut_copper")), "copper_grate": lambda: cube(r("iron_trapdoor", COPPER)),
        "block_of_amethyst": lambda: cube(m("amethyst")), "block_of_netherite": lambda: cube("netherite_block", "netherite_block_top"),
        "block_of_lapis_lazuli": lambda: cube("lapis_block"),
        **{"block_of_" + k: (lambda k=k: cube(k + "_block")) for k in ("iron", "gold", "coal", "diamond", "emerald", "redstone")},
        "reinforced_deepslate": lambda: cube(frame(m("ds_tiles"), "#7f8a6a", 2), frame(m("ds_tiles"), "#9aa67c", 3)),
        "chiseled_soulshale": lambda: cube(r("chiseled_stone_bricks", "#5a4438")),
        "blackstone": lambda: cube("blackstone", "blackstone_top"),
        "bars": lambda: flat("iron_bars"), "iron_bars": lambda: flat(r("iron_bars", "#9aa0a8")), "copper_bars": lambda: flat(r("iron_bars", COPPER)),
        "chain": lambda: flat("item/chain"), "iron_chain": lambda: flat(r("item/chain", "#8a919c")), "copper_chain": lambda: flat(r("item/chain", COPPER)),
        "fence": lambda: fence(PLANKS), "wooden_fence": lambda: fence("spruce_planks"), "nether_brick_fence": lambda: fence("nether_bricks"),
        "slab": lambda: slab("smooth_stone"), "cut_copper_slab": lambda: slab(m("cut_copper")), "wooden_slab": lambda: slab(PLANKS),
        "stairs": lambda: stairs("stone_bricks"), "cut_copper_stairs": lambda: stairs(m("cut_copper")), "wooden_stairs": lambda: stairs(PLANKS),
        "wall": lambda: wall("cobblestone"),
        "wool": lambda: cube("white_wool"), "wool_slab": lambda: slab("light_blue_wool"), "wool_stairs": lambda: stairs("pink_wool"),
        "carpet": lambda: carpet("red_wool"), "stained_terracotta": lambda: cube("cyan_terracotta"), "glazed_terracotta": lambda: cube("light_blue_glazed_terracotta"),
        "concrete": lambda: cube("orange_concrete"), "concrete_slab": lambda: slab("lime_concrete"), "concrete_stairs": lambda: stairs("yellow_concrete"),
        "concrete_powder": lambda: cube("purple_concrete_powder"), "glass": lambda: cube("glass"), "glass_pane": lambda: pane("glass"),
        "tinted_glass": lambda: cube(over(solid("#2d2636"), r("glass", "#5a4d6a"))), "stained_glass": lambda: cube("blue_stained_glass"),
        "stained_glass_pane": lambda: pane("magenta_stained_glass"),
        "candle": lambda: model([(6.5, 0, 6.5, 9.5, 9, 9.5, solid("#f3e3bd"), r("white_wool", "#ead6a6", .5)), (7.6, 9, 7.6, 8.4, 11, 8.4, solid("#ffb636"), solid("#ff9d1e"))], .9),
        "end_rod": lambda: model([(6, 0, 6, 10, 1, 10, solid("#c8b9c8"), solid("#b5a5b5")), (7, 1, 7, 9, 16, 9, solid("#fffdf2"), solid("#f3ead9"))]),
        "froglight": lambda: cube(m("frogl"), r("shroomlight", "#fbf0c4", .4)), "jack_o_lantern": lambda: cube("jack_o_lantern", "pumpkin_top", "pumpkin_side"),
        "lantern": lambda: flat("item/lantern"), "soul_lantern": lambda: flat("item/soul_lantern"), "copper_lantern": lambda: flat(copper_lantern()),
        "torch": lambda: flat("torch"), "soul_torch": lambda: flat("soul_torch"), "copper_torch": lambda: flat(green_flame("torch")),
        "dirt_path": lambda: model([(0, 0, 0, 16, 15, 16, "grass_path_top", "grass_path_side")]),
        "grass_block": lambda: cube("grass_block_side", r("grass_block_top", "#5a9a3a")), "mycelium": lambda: cube("mycelium_side", "mycelium_top"),
        "podzol": lambda: cube("podzol_side", "podzol_top"), "rooted_dirt": lambda: cube(speck("dirt", "#c9a27a", 7)), "mud": lambda: cube(m("mud")),
        "crimson_nylium": lambda: cube("crimson_nylium_side", "crimson_nylium"), "warped_nylium": lambda: cube("warped_nylium_side", "warped_nylium"),
        "magma_block": lambda: cube("magma"), "sulfur_spike": lambda: flat(spike(SULF)), "potent_sulfur": lambda: cube(r("sandstone_top", "#f0d020", 1.6)),
        "pointed_dripstone": lambda: flat(spike("#8c6b5a")), "dripstone_block": lambda: cube(m("drip")),
        "amethyst_bud": lambda: flat(crystal(5)), "amethyst_cluster": lambda: flat(crystal(9)),
        "budding_amethyst": lambda: cube(window(frame(m("amethyst"), "#6a43a6"), "#d9b8ff", 6, 6, 10, 10)),
        "ancient_debris": lambda: cube("ancient_debris_side", "ancient_debris_top"),
        "copper_ore": lambda: cube(tint_ore("stone")), "deepslate_copper_ore": lambda: cube(tint_ore("deepslate")),
        "lapis_lazuli_ore": lambda: cube("lapis_ore"), "deepslate_lapis_lazuli_ore": lambda: cube(ore("lapis_ore")),
        **{f"deepslate_{k}_ore": (lambda k=k: cube(ore(k + "_ore"))) for k in ("coal", "diamond", "emerald", "gold", "iron", "redstone")},
        "block_of_raw_copper": lambda: cube(r("cobblestone", COPPER, 1.3)), "block_of_raw_gold": lambda: cube(r("cobblestone", "#e3a92f", 1.3)),
        "block_of_raw_iron": lambda: cube(r("cobblestone", "#c9a184", 1.3)),
        "azalea": lambda: bush("#6f8f3a"), "flowering_azalea": lambda: bush("#6f8f3a", "#d86bc4"),
        "bamboo": lambda: flat("item/bamboo"), "big_dripleaf": lambda: dripleaf(16), "small_dripleaf": lambda: dripleaf(9),
        "bush": lambda: flat(r("fern", "#6f9a45")), "firefly_bush": lambda: flat(speck(r("fern", "#4f7a3a"), "#f6e76a", 7, 2)),
        "cactus": lambda: model([(1, 0, 1, 15, 16, 15, "cactus_top", "cactus_side")]),
        "creaking_heart": lambda: cube(window(m("creak"), "#f08a24", 6, 4, 10, 12), r("dark_oak_log_top", "#8a8078")),
        "fern": lambda: flat(r("fern", GREEN)), "large_fern": lambda: tall(r("large_fern_top", GREEN), r("large_fern_bottom", GREEN)),
        "hanging_roots": lambda: flat(r("crimson_roots", "#a87c5a")[::-1]), "leaf_litter": lambda: lying(r("vine", "#a5602c")),
        **{k: (lambda n=n, c=c: cube(r(n, c))) for k, n, c in (
            ("leaves", "oak_leaves", GREEN), ("oak_leaves", "oak_leaves", "#4f8a2e"), ("jungle_leaves", "jungle_leaves", "#3f9a28"),
            ("acacia_leaves", "acacia_leaves", "#8a9a3a"), ("dark_oak_leaves", "dark_oak_leaves", "#3f6f28"), ("mangrove_leaves", "oak_leaves", "#5a8a3f"),
            ("cherry_leaves", "oak_leaves", "#eeaad0"), ("pale_oak_leaves", "dark_oak_leaves", "#9aa394"), ("azalea_leaves", "acacia_leaves", "#6f8f3a"),
            ("poplar_leaves", "birch_leaves", "#c9b83a"), ("spruce_leaves", "spruce_leaves", SPRUCE), ("birch_leaves", "birch_leaves", BIRCH))},
        "mangrove_propagule": lambda: flat(px(["..gg..", ".gggg.", "..gg..", "..gg..", "..gg..", "..lg..", "..lg..", "..lg..", "..lg..", "..ll..", "...l.."], g="#4f7a34", l="#8ab04a")),
        "mangrove_roots": lambda: cube(roots(None), roots(None)), "muddy_mangrove_roots": lambda: cube(roots("#3f3a3e"), roots("#3f3a3e")),
        "moss_block": lambda: cube(m("moss")), "moss_carpet": lambda: carpet(m("moss")), "pale_moss_block": lambda: cube(m("pale_moss")),
        "pale_moss_carpet": lambda: carpet(m("pale_moss")), "pale_hanging_moss": lambda: flat(r("weeping_vines", "#a5aca0")),
        "red_shrub": lambda: flat(r("dead_bush", "#b8402c")), "resin_clump": lambda: flat(clump(RESIN)), "block_of_resin": lambda: cube(m("resin")),
        "sapling": lambda: flat("oak_sapling"), "short_dry_grass": lambda: flat(r("grass", "#c9a860")), "tall_dry_grass": lambda: flat(r("tall_grass_bottom", "#c9a860")),
        "short_grass": lambda: flat(r("grass", GREEN)), "tall_grass": lambda: tall(r("tall_grass_top", GREEN), r("tall_grass_bottom", GREEN)),
        "vines": lambda: flat(r("vine", "#4f8a2e")),
        "cactus_flower": lambda: flower("#ee5a96", "#f9d25a", "#4f8a3a"), "golden_dandelion": lambda: flat(r("dandelion", "#f2c12a", 1.2)),
        "eyeblossom": lambda: flower("#8f8a90", "#f08a24", "#6a7068"), "open_eyeblossom": lambda: flower("#6f6a72", "#ffa62e", "#5a6058"),
        "closed_eyeblossom": lambda: flat(px(["...pp...", "..pppp..", "..pppp..", "..pppp..", "...ss...", "....s...", ".ss.s...", "..sss...", "....s...", "....s..."], p="#8f8a90", s="#6a7068")),
        "lilac": lambda: tall("lilac_top", "lilac_bottom"), "peony": lambda: tall("peony_top", "peony_bottom"), "rose_bush": lambda: tall("rose_bush_top", "rose_bush_bottom"),
        "sunflower": lambda: tall(over("sunflower_top", "sunflower_front"), "sunflower_bottom"),
        "pink_petals": lambda: petals("#f5b5d8", "#ee94c4"), "wildflowers": lambda: petals("#f4d95a", "#ffffff", "#f0c02e"),
        "pitcher_plant": lambda: flat(px(["..pp.pp...", ".ppppppp..", ".pcccccp..", "..pcccp...", "..ppppp...", "...ppp....", "....s.....", ".ss.s.ss..", "..sssss...", "....s.....", "....s....."], p="#7a8fe0", c="#bcd8f0", s="#4a8a5a")),
        "pitcher_pod": lambda: flat(pod()), "spore_blossom": lambda: flower("#e07ab8", "#f6d0e8", "#6b8a32"), "torchflower": lambda: flower("#f07a24", "#7a3fb0", "#3f8a4a"),
        "torchflower_seeds": lambda: flat(r("item/beetroot_seeds", "#8a5fb0")), "tulip": lambda: flat("red_tulip"),
        "carrot": lambda: flat("item/carrot"), "potato": lambda: flat("item/potato"), "chorus_plant": lambda: cube("chorus_plant"), "chorus_flower": lambda: cube("chorus_flower"),
        "glow_berries": lambda: flat(r("item/sweet_berries", "#f0a030", 1.1)), "melon": lambda: cube("melon_side", "melon_top"), "pumpkin": lambda: cube("pumpkin_side", "pumpkin_top"),
        "carved_pumpkin": lambda: cube("carved_pumpkin", "pumpkin_top", "pumpkin_side"), "hay_bale": lambda: cube("hay_block_side", "hay_block_top"),
        "sugar_cane": lambda: flat("item/sugar_cane"),
        "shelf_mushroom": lambda: model([(0, 0, 4, 12, 3, 16, r("brown_mushroom_block", "#c98a4a"), solid("#e8d0a0")), (4, 7, 6, 14, 10, 16, r("brown_mushroom_block", "#d89a54"), solid("#e8d0a0"))]),
        "mushroom_blocks": lambda: cube("red_mushroom_block"), "glow_lichen": lambda: flat(r("vine", "#7fb8a4")),
        "nether_wart_block": lambda: cube("nether_wart_block"), "warped_wart_block": lambda: cube("warped_wart_block"), "shroomlight": lambda: cube("shroomlight"),
        "bee_nest": lambda: cube("bee_nest_front", "bee_nest_top", "bee_nest_side"), "beehive": lambda: cube("beehive_front", "beehive_end", "beehive_side"),
        "bone_block": lambda: cube("bone_block_side", "bone_block_top"), "cobweb": lambda: flat("cobweb"),
        "dragon_egg": lambda: model([(3, 0, 3, 13, 3, 13, "dragon_egg", "dragon_egg"), (1, 3, 1, 15, 9, 15, "dragon_egg", "dragon_egg"), (3, 9, 3, 13, 13, 13, "dragon_egg", "dragon_egg"), (5, 13, 5, 11, 16, 11, "dragon_egg", "dragon_egg")]),
        "dried_ghast": lambda: head(window(window(r("bone_block_side", "#8f8680", .4), "#3a3230", 5, 11, 7, 12), "#3a3230", 9, 11, 11, 12), r("bone_block_side", "#8f8680", .4), r("bone_block_side", "#a59c94", .4)),
        "infested_block": lambda: cube(speck("stone", "#4a4642", 9, 6)), "sniffer_egg": lambda: egg("#b8402c", "#4f8a4a"), "turtle_egg": lambda: flat("item/turtle_egg"),
        "coral": lambda: flat("tube_coral"), "dead_coral": lambda: flat("dead_tube_coral"), "coral_block": lambda: cube("brain_coral_block"), "dead_coral_block": lambda: cube("dead_brain_coral_block"),
        "coral_fan": lambda: flat("fire_coral_fan"), "dead_coral_fan": lambda: flat("dead_fire_coral_fan"),
        "frogspawn": lambda: flat(px(["..aa..aa....", ".abba.abba..", ".abba.abba..", "..aa..aa.aa.", "....aa..abba", ".aaabba.abba", "abbabba..aa.", "abba.aa.....", ".aa........."], a="#a5b8c4", b="#2f3a40")),
        "kelp": lambda: flat("item/kelp"), "dried_kelp_block": lambda: cube("dried_kelp_side", "dried_kelp_top"), "lily_pad": lambda: lying(over(r("lily_pad", "#3f8a34"), r("lily_pad", "#3f8a34"))),
        "sea_pickle": lambda: flat("item/sea_pickle"), "seagrass": lambda: flat("item/seagrass"),
        "sculk": lambda: cube(m("sculk")), "sculk_catalyst": lambda: cube(window(m("sculk"), "#d8dcc4", 0, 10, 16, 16), window(m("sculk"), "#d8dcc4", 4, 4, 12, 12)),
        "sculk_sensor": lambda: sensor("#2fb8c0"), "calibrated_sculk_sensor": lambda: sensor("#b07ae8"),
        "sculk_shrieker": lambda: model([(0, 0, 0, 16, 8, 16, window(m("sculk"), "#050d10", 3, 3, 13, 13), m("sculk")), (1, 8, 1, 15, 11, 3, solid("#d8dcc4"), solid("#c4c8b0")), (1, 8, 13, 15, 11, 15, solid("#d8dcc4"), solid("#c4c8b0"))]),
        "sculk_vein": lambda: flat(r("vine", "#1c8f98")), "lava": lambda: cube("lava_still"), "water": lambda: cube(alpha("water_still", .9)),
        "bubble_column": lambda: cube(speck("water_still", "#d8f0ff", 9, 4)), "ice": lambda: cube(alpha("ice", .9)), "brittle_ice": lambda: cube("frosted_ice_3"),
        "ice_crystal": lambda: flat(crystal(9, "#a8dcf8", "#e4f6ff", "#6fb0dc")), "icicle": lambda: flat(spike("#a8dcf8")[::-1]),
        "snow": lambda: model([(0, 0, 0, 16, 2.5, 16, "snow", "snow")]), "powder_snow": lambda: cube(speck("snow", "#c4dcec", 6, 8)), "snow_block": lambda: cube("snow"),
        "anvil": lambda: model([(2, 0, 2, 14, 4, 14, "anvil_base", "anvil_base"), (5, 4, 5, 11, 10, 11, "anvil_base", "anvil_base"), (3, 10, 0, 13, 16, 16, "anvil_top", "anvil_base")]),
        "barrel": lambda: cube("barrel_side", "barrel_top"), "beacon": lambda: model([(0, 0, 0, 16, 3, 16, "obsidian", "obsidian"), (3, 3, 3, 13, 14, 13, "beacon", "beacon")]),
        "brewing_stand": lambda: flat("item/brewing_stand"), "cartography_table": lambda: cube("cartography_table_side1", "cartography_table_top", "cartography_table_side2"),
        "chest": lambda: chest(PLANKS, "barrel_top"), "trapped_chest": lambda: chest(PLANKS, "barrel_top", "#c0392b"), "ender_chest": lambda: chest("obsidian", "obsidian", "#4fd0a0"),
        "copper_chest": lambda: chest(m("copper"), m("copper"), "#7fe0c0"),
        "crafting_table": lambda: cube("crafting_table_front", "crafting_table_top", "crafting_table_side"),
        "enchanting_table": lambda: model([(0, 0, 0, 16, 12, 16, "enchanting_table_top", "enchanting_table_side")]),
        "furnace": lambda: cube("furnace_front", "furnace_top", "furnace_side"), "blast_furnace": lambda: cube("blast_furnace_front", "blast_furnace_top", "blast_furnace_side"),
        "smoker": lambda: cube("smoker_front", "smoker_top", "smoker_side"),
        "grindstone": lambda: model([(2, 0, 6, 4, 9, 10, "dark_oak_log", "dark_oak_log"), (12, 0, 6, 14, 9, 10, "dark_oak_log", "dark_oak_log"), (4, 4, 2, 12, 16, 14, "grindstone_round", "stone", "stone")]),
        "lectern": lambda: model([(0, 0, 0, 16, 2, 16, "lectern_base", "lectern_base"), (4, 2, 4, 12, 13, 12, PLANKS, "lectern_front"), (1, 13, 1, 15, 16, 15, "lectern_top", PLANKS)]),
        "loom": lambda: cube("loom_front", "loom_top", "loom_side"), "shulker_box": lambda: cube(window(r("purple_terracotta", "#976997", .6), "#5a3a5a", 0, 9, 16, 10), frame(r("purple_terracotta", "#a87aa8", .6), "#7a547a", 2)),
        "sign": lambda: flat("item/oak_sign"), "hanging_sign": lambda: flat(hanging_sign()), "smithing_table": lambda: cube("smithing_table_front", "smithing_table_top", "smithing_table_side"),
        "stonecutter": lambda: model([(0, 0, 0, 16, 9, 16, "stonecutter_top", "stonecutter_side"), (1, 9, 7.8, 15, 16, 8, solid("#000000") * 0, saw(), solid("#000000") * 0)]),
        "banner": lambda: flat(banner("#e8e8e8", "#c4c4c4")), "ominous_banner": lambda: mark(banner("#d8dcdc", "#6f8a86"), "death-skull", "#2f4a48", 34, -6),
        "bed": lambda: flat("item/bed"), "straw_bed": lambda: flat(r("item/bed", "#d3b04a")), "bell": lambda: flat("item/bell"),
        "bookshelf": lambda: cube("bookshelf", PLANKS), "chiseled_bookshelf": lambda: cube(shelf(3), frame(PLANKS, "#6a4a28", 2), PLANKS), "shelf": lambda: model([(0, 2, 0, 16, 14, 5, PLANKS, shelf(1), PLANKS)]),
        "cake": lambda: flat("item/cake"), "campfire": lambda: flat("item/campfire"), "soul_campfire": lambda: flat("item/soul_campfire"), "cauldron": lambda: flat("item/cauldron"),
        "composter": lambda: cube("composter_side", "composter_compost"), "conduit": lambda: model([(5, 5, 5, 11, 11, 11, "conduit", "conduit")], .8),
        "copper_golem_statue": lambda: model([(4, 0, 6, 7, 4, 10, m("copper"), m("copper")), (9, 0, 6, 12, 4, 10, m("copper"), m("copper")), (4, 4, 5, 12, 9, 11, m("copper"), m("copper")), (2, 3, 6, 4, 9, 10, m("copper"), m("copper")), (12, 3, 6, 14, 9, 10, m("copper"), m("copper")),
                                             (3, 9, 4, 13, 14, 12, m("copper"), window(window(m("copper"), "#5a2f1e", 4, 4, 7, 6), "#5a2f1e", 9, 4, 12, 6), m("copper")), (7, 14, 7, 9, 16, 9, solid("#e08a5e"), solid("#c4704c"))]),
        "decorated_pot": lambda: model([(1, 0, 1, 15, 13, 15, "terracotta", window(window("terracotta", "#6f3a28", 5, 6, 11, 7), "#6f3a28", 7, 4, 9, 12)), (5, 13, 5, 11, 14, 11, "terracotta", "terracotta"), (4, 14, 4, 12, 16, 12, window("terracotta", "#3a1c12", 6, 6, 10, 10), "terracotta")]),
        "end_gateway": lambda: cube(stars("#2a4a6a")), "end_portal": lambda: carpet(stars("#1c6a5a"), 3),
        "end_portal_frame": lambda: model([(0, 0, 0, 16, 13, 16, "end_portal_frame_top", "end_portal_frame_side"), (4, 13, 4, 12, 16, 12, solid("#2f8a6a"), solid("#1f6a4e"))]),
        "farmland": lambda: model([(0, 0, 0, 16, 15, 16, "farmland_moist", "dirt")]), "fletching_table": lambda: cube("fletching_table_front", "fletching_table_top", "fletching_table_side"),
        "flower_pot": lambda: flat("item/flower_pot"), "frosted_ice": lambda: cube("frosted_ice_0"),
        "head": lambda: mob_head("alex"), "player_head": lambda: mob_head("steve"), "skeleton_skull": lambda: mob_head("skeleton/skeleton"), "wither_skeleton_skull": lambda: mob_head("skeleton/wither_skeleton"),
        "zombie_head": lambda: mob_head("zombie/zombie"), "creeper_head": lambda: mob_head("creeper/creeper"),
        "piglin_head": lambda: head(window(window(window(solid("#e8a080"), "#1a1210", 4, 11, 6, 12), "#1a1210", 10, 11, 12, 12), "#c4785c", 6, 13, 10, 15), solid("#d88f70"), solid("#eeb090")),
        "dragon_head": lambda: model([(3, 4, 0, 13, 14, 9, solid("#26242a"), solid("#1c1a20")), (4, 4, 9, 12, 9, 16, solid("#2f2c34"), window(solid("#1c1a20"), "#0a090c", 5, 9, 11, 10)), (4, 14, 2, 6, 16, 5, solid("#8a8790"), solid("#75727a")), (10, 14, 2, 12, 16, 5, solid("#8a8790"), solid("#75727a")), (4, 9.5, 8.6, 6, 11.5, 9.2, solid("#c06aee"), solid("#c06aee")), (10, 9.5, 8.6, 12, 11.5, 9.2, solid("#c06aee"), solid("#c06aee"))]),
        "heavy_core": lambda: model([(4, 0, 4, 12, 8, 12, window(r("netherite_block_top", "#59636f"), "#1a1e24", 7, 7, 9, 9), r("netherite_block", "#59636f"))], .8),
        "jukebox": lambda: cube("jukebox_side", "jukebox_top"), "ladder": lambda: flat("ladder"), "lodestone": lambda: cube("lodestone_side", "lodestone_top"), "monster_spawner": lambda: cube("spawner"),
        "nether_portal": lambda: cube(alpha("nether_portal", 1)), "respawn_anchor": lambda: cube("respawn_anchor_side3", "respawn_anchor_top"),
        "scaffolding": lambda: cube("scaffolding_side", "scaffolding_top"), "suspicious_gravel": lambda: cube(window("gravel", "#5f5a58", 5, 5, 11, 11)), "suspicious_sand": lambda: cube(window("sand", "#b89a62", 5, 5, 11, 11)),
        "tnt": lambda: cube("tnt_side", "tnt_top"), "trial_spawner": lambda: spawner("#f0a030"), "ominous_trial_spawner": lambda: spawner("#4fc8e8"), "vault": lambda: vault("#f0a030"), "ominous_vault": lambda: vault("#4fc8e8"),
        "button": lambda: button(PLANKS), "wooden_button": lambda: button("spruce_planks"), "stone_button": lambda: button("stone"), "polished_blackstone_button": lambda: button("polished_blackstone"),
        "copper_bulb": lambda: cube(window(frame(m("copper"), "#8a4a30", 2), "#ffd27a", 5, 5, 11, 11)), "crafter": lambda: cube(window(r("dispenser_front", "#8a8580"), "#3a2a20", 4, 10, 12, 12), "crafting_table_top", "furnace_side"),
        "daylight_detector": lambda: model([(0, 0, 0, 16, 6, 16, "daylight_detector_top", "daylight_detector_side")]), "dispenser": lambda: cube("dispenser_front", "furnace_top", "furnace_side"), "dropper": lambda: cube("dropper_front", "furnace_top", "furnace_side"),
        "door": lambda: door("oak"), "wooden_door": lambda: door("spruce"), "iron_door": lambda: door("iron"), "copper_door": lambda: door("iron", COPPER),
        "honey_block": lambda: cube("honey_block_side", "honey_block_top"), "hopper": lambda: flat("item/hopper"), "lever": lambda: flat("lever"),
        "lightning_rod": lambda: model([(6, 12, 6, 10, 16, 10, m("copper"), m("copper")), (7, 0, 7, 9, 12, 9, m("copper"), m("copper"))]), "note_block": lambda: cube("note_block"),
        "observer": lambda: cube("observer_front", "observer_top", "observer_side"), "piston": lambda: cube("piston_side", "piston_top"), "sticky_piston": lambda: cube("piston_side", "piston_top_sticky"),
        "pressure_plate": lambda: plate("birch_planks"), "wooden_pressure_plate": lambda: plate(PLANKS), "stone_pressure_plate": lambda: plate("stone"), "polished_blackstone_pressure_plate": lambda: plate("polished_blackstone"),
        "heavy_weighted_pressure_plate": lambda: plate(solid("#c9ccd0")), "light_weighted_pressure_plate": lambda: plate("gold_block"),
        "rail": lambda: flat("rail"), "activator_rail": lambda: flat("activator_rail"), "detector_rail": lambda: flat("detector_rail"), "powered_rail": lambda: flat("powered_rail"),
        "redstone_dust": lambda: flat("item/redstone"), "redstone_comparator": lambda: flat("item/comparator"), "redstone_repeater": lambda: flat("item/repeater"), "redstone_torch": lambda: flat("redstone_torch"),
        "slime_block": lambda: cube("slime_block"), "target": lambda: cube("target_side", "target_top"), "trapdoor": lambda: flat("trapdoor"), "copper_trapdoor": lambda: flat(r("iron_trapdoor", COPPER)), "iron_trapdoor": lambda: flat("iron_trapdoor"),
        "wooden_trapdoor": lambda: flat("spruce_trapdoor"), "fence_gate": lambda: gate(PLANKS), "tripwire_hook": lambda: flat("tripwire_hook"), "string": lambda: flat("item/string"),
        "barrier": lambda: flat("item/barrier"), "structure_void": lambda: flat("item/structure_void"), "structure_block": lambda: cube("structure_block"),
        "command_block": lambda: cube("command_block_front", "command_block_side", "command_block_side"), "chain_command_block": lambda: cube("chain_command_block_front", "chain_command_block_side", "chain_command_block_side"),
        "repeating_command_block": lambda: cube("repeating_command_block_front", "repeating_command_block_side", "repeating_command_block_side"), "jigsaw_block": lambda: cube("jigsaw_side", "jigsaw_top"),
        "light": lambda: flat(px(["....y....", ".y..y..y.", "..y...y..", "...www...", "yy.www.yy", "...www...", "..y...y..", ".y..y..y.", "....y...."], y="#f6d34a", w="#fff6c8")), "petrified_oak_slab": lambda: slab(r(PLANKS, "#b0935a", .8)),
    })
    I.update({
        **{k: (lambda k=k: flat("item/iron_" + k)) for k in ("axe", "hoe", "pickaxe", "shovel", "sword", "helmet", "chestplate", "leggings", "boots", "horse_armor")},
        "brush": lambda: flat(px(["...........ff", "..........fff", ".........fff.", "........cff..", ".......cc....", "......wc.....", ".....ww......", "....ww.......", "...ww........", "..ww.........", ".ww.........."], f="#e8d8b8", c=COPPER, w="#7a5230")),
        "shield": lambda: flat(px(["aabbbbbbaa", "abbbccbbba", "abbbccbbba", "abbbccbbba", "abccccccba", "abccccccba", "abbbccbbba", "abbbccbbba", "abbbccbbba", ".abbccbba.", ".abbbbbba.", "..abbbba..", "...aaaa..."], a="#9aa0a8", b="#7a5230", c="#c9ccd0")),
        "crossbow": lambda: flat("item/crossbow_standby"), "spear": lambda: spear_art(),
        "mace": lambda: flat(px([".......kkkk..", "......kddddk.", ".....kddlddk.", ".....kdllddk.", ".....kddddk..", "......kkkk...", ".....bk......", "....bb.......", "...bb........", "..bb.........", ".bb.........."], k="#23272e", d="#4a525e", l="#8a95a5", b="#6a8fd0")),
        "turtle_shell": lambda: flat("item/turtle_helmet"),
        "harness": lambda: flat(px([".rrrrrrrrrr.", "rrwwrrrrwwrr", "rrwwrrrrwwrr", "rrrrrrrrrrrr", "gg........gg", "gkg......gkg", "gkkgggggkkg.", ".ggg....ggg."], r="#c0392b", w="#eceff1", g="#6a4a30", k="#8fc8e0")),
        "nautilus_armor": lambda: mark(recol("item/iron_horse_armor", "#8a95a5"), "nautilus-shell", "#e0a080", 46), "wolf_armor": lambda: flat(recol("item/leather_horse_armor", "#b07a6a")),
        "glow_item_frame": lambda: flat(recol("item/item_frame", "#7fd0b0", 1.1)),
        "powder_snow_bucket": lambda: flat(whiten(item("milk_bucket"))), "bucket_of_axolotl": lambda: bucket("axolotl", "#f29ac4"), "bucket_of_cod": lambda: flat("item/cod_bucket"),
        "bucket_of_pufferfish": lambda: flat("item/pufferfish_bucket"), "bucket_of_salmon": lambda: flat("item/salmon_bucket"), "bucket_of_tropical_fish": lambda: flat("item/tropical_fish_bucket"),
        "bucket_of_sulfur_cube": lambda: bucket("cube", "#e8cc3a"), "bucket_of_tadpole": lambda: bucket("tadpole", "#6a4a30"),
        "water_bottle": lambda: bottle("#3f6fd8"), "potion": lambda: bottle("#d84f8f"), "splash_potion": lambda: bottle("#e0523a", "splash_potion"), "lingering_potion": lambda: bottle("#8f5fd8", "lingering_potion"),
        "bottle_o_enchanting": lambda: flat("item/experience_bottle"), "ominous_bottle": lambda: bottle("#1f3f4a"),
        "book_and_quill": lambda: flat("item/writable_book"), "compass": lambda: flat("item/compass_00"), "lodestone_compass": lambda: flat(recol("item/compass_00", "#a88fd0", 1.1)), "recovery_compass": lambda: flat(recol("item/compass_00", "#3f8f9a", 1.1)),
        "eye_of_ender": lambda: flat("item/ender_eye"), "map": lambda: flat("item/filled_map"), "empty_map": lambda: flat("item/map"), "explorer_map": lambda: mark(item("map"), "treasure-map", "#7a3a24", 52),
        "spyglass": lambda: flat(px(["..........ccc", ".........cccc", "........gcccc", ".......cgcc..", "......ccc....", ".....ccc.....", "....gcc......", "...ccg.......", "..ccc........", ".bcc.........", ".bb.........."], c=COPPER, g="#8a4a30", b="#a8d8f0")),
        "glow_berries": B["glow_berries"], "enchanted_golden_apple": lambda: glint(flat("item/golden_apple")),
        **{"raw_" + k: (lambda n=n: flat("item/" + n)) for k, n in dict(beef="beef", chicken="chicken", mutton="mutton", porkchop="porkchop", rabbit="rabbit", cod="cod", salmon="salmon").items()},
        "steak": lambda: flat("item/cooked_beef"), "pitcher_pod": B["pitcher_pod"], "torchflower_seeds": B["torchflower_seeds"],
        "amethyst_shard": lambda: flat(recol("item/prismarine_shard", "#a873e8", 1.1)), "armadillo_scute": lambda: flat(recol("item/scute", "#b8756a")), "turtle_scute": lambda: flat("item/scute"),
        "breeze_rod": lambda: flat(recol("item/blaze_rod", "#9aa8e0")), "disc_fragment": lambda: flat(px(["...kkkk...", ".kkkkkkk..", ".kkkttkkk.", "..kktckkk.", "...kkkkk..", ".....kkk..", "......k..."], k="#23272b", t="#2f9aa0", c="#0c1f27")),
        "dragon_s_breath": lambda: flat("item/dragon_breath"), "echo_shard": lambda: flat(recol("item/prismarine_shard", "#1f5f6a", 1.3)),
        "blue_egg": lambda: flat(recol("item/egg", "#8fc8d8")), "brown_egg": lambda: flat(recol("item/egg", "#a8714a")), "glow_ink_sac": lambda: flat(recol("item/ink_sac", "#3fc8b0")),
        "nether_quartz": lambda: flat("item/quartz"), "rabbit_s_foot": lambda: flat("item/rabbit_foot"), "resin_clump": B["resin_clump"], "slimeball": lambda: flat("item/slime_ball"),
        "raw_copper": lambda: flat(recol("item/coal", COPPER, 1.2)), "raw_gold": lambda: flat(recol("item/coal", "#e8b030", 1.2)), "raw_iron": lambda: flat(recol("item/coal", "#d0a88a", 1.2)), "redstone_dust": lambda: flat("item/redstone"),
        "elytra": lambda: flat("item/elytra"), "netherite_upgrade": lambda: template("metal-bar", "#7a4a42"), "beetroot_seeds": lambda: flat("item/beetroot_seeds"), "book": lambda: flat("item/book"),
        **{k + "_pottery_sherd": (lambda v=v: pottery(v)) for k, v in SHERDS.items()},
        **{k + "_banner_pattern": (lambda v=v: mark(item("map"), v, "#5a3a24", 50)) for k, v in BANNERS.items()},
        **{k + "_banner_pattern": (lambda v=v: flat(f"item/{v}_banner_pattern")) for k, v in PACK_BANNERS.items()},
        **{k + "_armor_trim": (lambda v=v: template(*v)) for k, v in TRIMS.items()},
    })
    return B, I


# ---------- small drawings used above ----------
def copper_lantern():
    a = recol("item/lantern", COPPER, 1.0)
    src = item("lantern")
    warm = (src[..., 0] > 180) & (src[..., 3] > 0)
    a[warm] = np.append(rgb("#8fe8b0"), 255)
    return a


def green_flame(name):
    a = t(name).copy()
    m = (a[..., 0] > 190) & (a[..., 3] > 0)
    a[m, :3] = a[m][:, [2, 0, 1]] * [.6, 1, 1]
    return a


def whiten(a):
    return speck(a, "#ffffff", 9, 3)


def tint_ore(base):
    a = ore("gold_ore", base) if base != "stone" else t("gold_ore").copy()
    s = t("gold_ore")
    d = np.abs(s[..., :3] - t("stone")[..., :3]).sum(-1) > 60
    r = np.random.default_rng(4).random((16, 16))
    a[d & (r < .65), :3], a[d & (r >= .65), :3] = rgb("#d0774f"), rgb("#4fa58a")
    return a


def spike(c):
    k = rgb(c)
    hx = lambda f: "#%02x%02x%02x" % tuple(int(v) for v in (k * f).clip(0, 255))
    return px(["...a...", "...a...", "...ab..", "..aab..", "..aab..", "..aabb.", ".aaabb.", ".aaabb.", ".aaabbc", "aaaabbc", "aaaabbc", "aaaabbc"], a=hx(1.15), b=hx(.85), c=hx(.6))


def crystal(h, c="#a873e8", hi="#e0c4ff", lo="#6a43a6"):
    a = np.zeros((16, 16, 4))
    for cx, hh, w in ((7, h + 4, 1), (3, h - 1, 1), (12, h, 1), (5, h // 2 + 1, 0), (10, h // 2 + 2, 0)):
        for i in range(hh):
            for dx in range(-w if i < hh - 2 else 0, w + 1 if i < hh - 2 else 1):
                a[15 - i, cx + dx] = [*rgb(hi if dx < 0 else lo if dx > 0 else c), 255]
    return a


def clump(c):
    return recol(px(["..aab....", ".aabbb.a.", ".abbbbaab", "..bbb.abb", "...b...b.", ".aab.....", "aabbb.aa.", ".bbb.aabb", "......bb."], a="#ffffff", b="#b0b0b0"), c)


def pod():
    return px(["....s....", "...ss....", "..bbbb...", ".bbppbb..", ".bppppbb.", ".bbppppb.", "..bbppbb.", "...bbbb.."], s="#4a8a5a", b="#6a4a3a", p="#4fa0b0")


def bush(green, bloom=None):
    top = recol("oak_leaves", green)
    top[..., 3] = 255
    side = top.copy()
    if bloom:
        top, side = speck(top, bloom, 5, 2), speck(side, bloom, 6, 5)
    return model([(7, 0, 7, 9, 7, 9, "oak_log", "oak_log"), (1, 7, 1, 15, 16, 15, top, side)])


def dripleaf(w):
    o = (16 - w) / 2
    leaf = recol("green_wool", "#5f9a34", .8)
    return model([(7, 0, 7, 9, 13, 9, solid("#7fa84a"), solid("#6f983a")), (o, 13, o, 16 - o, 15, 16 - o, frame(leaf, "#8ac04a"), leaf)])


def roots(fill):
    a = recol("oak_trapdoor", "#7a5a44", .8)
    a[..., 3] = 0
    log = recol("oak_log", "#7a5a44")
    for i in range(16):
        for f in (lambda i: i, lambda i: 15 - i, lambda i: (i // 2 + 4)):
            for w in (0, 1):
                a[i, (f(i) + w) % 16] = log[i, (f(i) + w) % 16]
    a[0:2], a[14:16] = log[0:2], log[14:16]
    return over(speck(solid(fill), "#5a5254", 6), a) if fill else over(alpha(solid("#2a1e18"), .55), a)


def egg(a, b):
    s1 = speck(recol("red_terracotta", a, .5), b, 3, 9)
    return model([(3, 0, 4, 13, 3, 12, s1, s1), (2, 3, 3, 14, 11, 13, s1, s1), (4, 11, 5, 12, 15, 11, s1, s1)])


def hanging_sign():
    return px(["wwwwwwwwwwwwww", "dddddddddddddd", "..k........k..", "..k........k..", ".dwwwwwwwwwwd.", ".dwwwwwwwwwwd.", ".dwkkwkkkwkwd.", ".dwwwwwwwwwwd.", ".dwkkkwkkwwwd.", ".dwwwwwwwwwwd.", ".dddddddddddd."], w="#b0854f", d="#7a5530", k="#33302e")


def saw():
    a = np.zeros((16, 16, 4))
    for y in range(16):
        for x in range(16):
            d = math.hypot(x - 7.5, y - 7.5)
            if d < 6.4 + ((x + y) % 2):
                a[y, x] = [*(rgb("#b8bcc4") if d > 2 else rgb("#6a6e76")), 255]
    return a


def banner(c, d):
    return px(["bbbbbbbbbb", ".cccccccc.", ".cccccccd.", ".cccccccd.", ".cccccccd.", ".cccccccd.", ".cccccccd.", ".cccccccd.", ".cccccccd.", ".cccccccd.", ".ccccccdd.", ".dddddddd.", "....bb....", "....bb....", "....bb...."], b="#7a5530", c=c, d=d)


def shelf(rows):
    a = frame(PLANKS, "#6a4a28")
    cols = ["#b03a30", "#3a6ab0", "#4a8a3a", "#c09a30", "#7a4a9a"]
    for r in range(2 if rows > 1 else 1):
        y0 = 2 + r * 7 if rows > 1 else 4
        a[y0:y0 + 5 if rows > 1 else 12, 2:14] = np.append(rgb("#2a1a0e"), 255)
        for i in range(6):
            if (i + r) % 4 != 3:
                a[y0:y0 + 5 if rows > 1 else 12, 2 + i * 2] = np.append(rgb(cols[(i + r * 2) % 5]), 255)
    return a


def stars(c):
    a = speck(solid("#05070d"), c, 6, 11)
    return speck(a, "#c4e8ff", 28, 12)


def glint(im):
    a = np.asarray(im).astype(float).copy()
    y, x = np.mgrid[0:SIZE, 0:SIZE]
    k = (np.sin((x + y) / 9) * .5 + .5)[..., None] * .5
    a[..., :3] = a[..., :3] * (1 - k) + rgb("#b06af0") * k
    return Image.fromarray(a.astype("uint8"), "RGBA")


FLAT_CATS = {"Plants", "Flowers", "Crops", "Fungi"}


def draw(ext, category):
    """The item's picture, enlarged when it would only fill a small part of the tile."""
    im = _draw(ext, category)
    x0, y0, x1, y1 = im.getbbox()
    k = 100 / max(x1 - x0, y1 - y0)
    if k <= 1.15:
        return im
    k = min(k, 2.6)
    part = im.crop((x0, y0, x1, y1)).resize((round((x1 - x0) * k), round((y1 - y0) * k)), Image.NEAREST)
    out = Image.new("RGBA", (SIZE, SIZE))
    out.paste(part, ((SIZE - part.width) // 2, (SIZE - part.height) // 2))
    return out


def _draw(ext, category):
    global _T
    if "_T" not in globals():
        _T = build_table()
    sec, name = ext.split("/")
    name = name.replace("-", "_")
    table = _T[0] if sec == "blocks" else _T[1]
    if name in table:
        return table[name]()
    if sec == "blocks" and category not in FLAT_CATS and (TEX / "block" / f"{name}.png").exists():
        return cube(name)
    if (TEX / "item" / f"{name}.png").exists():
        return flat("item/" + name)
    return flat(name)  # raises if the pack has no such texture
