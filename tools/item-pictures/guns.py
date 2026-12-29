"""Side-view weapon drawings, built from simple parts (barrel, receiver, stock...).

Original art: each gun is described by the general build of its type, not traced
from any game's picture. Drawn facing right, then flipped to face left."""

W, H = 192, 96
FIN = {  # finish: light, mid, dark
    "black": ("#8b95a5", "#4d5665", "#262c37"), "steel": ("#dfe6ee", "#98a4b3", "#566070"), "tan": ("#e3cfa4", "#b89a68", "#77603c"),
    "wood": ("#d29a62", "#97602f", "#583517"), "olive": ("#aeb98c", "#74804f", "#434b2c"), "gray": ("#b9c2cd", "#7a8593", "#454e5b"),
    "gold": ("#ffe6a0", "#d6a53c", "#80591a"), "blue": ("#a9c6ea", "#5f83b3", "#33496b"), "white": ("#f4f6f9", "#c4ccd6", "#838d9b"),
}


def poly(pts, f):
    return f'<polygon points="{" ".join(f"{x:.1f},{y:.1f}" for x, y in pts)}" fill="url(#{f})"/>'


def box(x, y, w, h, f, r=1.0):
    return f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{r}" fill="url(#{f})"/>'


def line(x1, y1, x2, y2, o=.45, w=.8):
    return f'<path d="M{x1:.1f} {y1:.1f}L{x2:.1f} {y2:.1f}" stroke="#0a0e15" stroke-opacity="{o}" stroke-width="{w}" fill="none"/>'


def shape(d, f):
    return f'<path d="{d}" fill="url(#{f})"/>'


def svg(parts, bbox):
    x0, y0, x1, y1 = bbox
    k = min((W - 10) / (x1 - x0), (H - 12) / (y1 - y0), 1.9)
    used = [f for f in FIN if any(f"url(#{f})" in q for q in parts)]  # unused gradients make cairosvg slow
    defs = "".join(f'<linearGradient id="{f}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{FIN[f][0]}"/>'
                   f'<stop offset=".45" stop-color="{FIN[f][1]}"/><stop offset="1" stop-color="{FIN[f][2]}"/></linearGradient>' for f in used)
    tx, ty = W / 2 + k * (x0 + x1) / 2, H / 2 - k * (y0 + y1) / 2
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}"><defs>{defs}</defs>'
            f'<g transform="translate({tx:.2f} {ty:.2f}) scale({-k:.3f} {k:.3f})" stroke="#0d121b" stroke-width=".9" stroke-linejoin="round">'
            + "".join(parts) + "</g></svg>")


def scope(x, y, n, f):
    p = [box(x + n * .22, y - 1, 3, 4, f), box(x + n * .68, y - 1, 3, 4, f), box(x, y - 5.5, n, 5, f, 2),
         box(x - 2, y - 7, n * .22, 8, f, 2), box(x + n * .8, y - 7.5, n * .26, 9, f, 2), box(x + n * .45, y - 9, 5, 4, f, 1)]
    return p, 9.5


def long_gun(fin="black", furn=None, barrel=40, hg=30, rec=34, h=11, stock="fixed", mag="curved", mlen=20, sight="rail", muzzle="brake",
             bull=False, bipod=False, pump=False, tube=0, vert=False, slots=3, thick=3, grip="pistol", magx=None, hgh=9, barrels=1):
    """x=0 is the back of the trigger; the gun points to +x. y grows downwards."""
    f, u = fin, furn or fin
    p, top, bot = [], -h / 2, h / 2
    front = rec - 6 if not bull else rec - 12
    back = front - rec
    # barrel and muzzle
    tip = front + hg + barrel
    p.append(box(front, -thick / 2 - 1, tip - front, thick, f, .6))
    if barrels == 2:
        p.append(box(front, thick / 2 - 1, tip - front, thick, f, .6))
    if tube:
        p.append(box(front, 2, hg + tube, 3.4, f, 1))
    if muzzle == "brake":
        p += [box(tip - 2, -thick / 2 - 2.2, 9, thick + 2.4, f), line(tip + 1, -2, tip + 1, 1), line(tip + 4, -2, tip + 4, 1)]
        tip += 7
    elif muzzle == "supp":
        p += [box(tip - 6, -5, 36, 8, f, 1.5), line(tip - 1, -5, tip - 1, 3), line(tip + 25, -5, tip + 25, 3)]
        tip += 30
    elif muzzle == "big":
        p += [poly([(tip - 1, -4.5), (tip + 9, -6), (tip + 9, 4), (tip - 1, 2.5)], f), line(tip + 3, -5, tip + 3, 3), line(tip + 6, -5, tip + 6, 3)]
        tip += 9
    elif muzzle == "cone":
        p.append(poly([(tip - 1, -2.6), (tip + 9, -5), (tip + 9, 3), (tip - 1, .8)], f))
        tip += 9
    # stock
    s0 = back
    if bull:
        p += [poly([(back + 4, top), (back - 26, top + 1), (back - 28, bot + 7), (back - 20, bot + 7), (back - 8, bot + 1), (back + 6, bot)], u), line(back - 24, top + 2, back - 25, bot + 6)]
        s0 = back - 28
    elif stock == "fixed":
        p += [poly([(back + 1, top + 1), (back - 32, top + 1), (back - 34, bot + 11), (back - 28, bot + 11), (back - 8, bot), (back + 1, bot - 1)], u), line(back - 29, top + 2, back - 30, bot + 10)]
        s0 = back - 34
    elif stock == "tele":
        p += [box(back - 26, top + 1.5, 27, 5, f), poly([(back - 10, top), (back - 28, top), (back - 30, bot + 9), (back - 25, bot + 9), (back - 18, bot), (back - 10, bot - 1)], u), line(back - 26, top + 1, back - 27, bot + 8)]
        s0 = back - 30
    elif stock == "wood":
        p.append(shape(f"M{back + 2} {top + 1}L{back - 4} {top + 1}L{back - 40} {top + 5}L{back - 41} {bot + 13}L{back - 36} {bot + 13}Q{back - 14} {bot + 4} {back + 2} {bot}Z", u))
        s0 = back - 41
    elif stock == "sport":  # rifle stock with a built-in grip
        p.append(shape(f"M{back + 6} {top + 2}L{back - 6} {top + 3}Q{back - 12} {top + 1} {back - 18} {top + 1}L{back - 44} {top + 3}L{back - 45} {bot + 12}L{back - 39} {bot + 12}L{back - 20} {bot + 6}Q{back - 8} {bot + 14} {back - 4} {bot + 8}Q{back} {bot} {back + 6} {bot}Z", u))
        s0 = back - 45
    elif stock == "thumb":
        p.append(shape(f"M{back + 4} {top + 1}L{back - 40} {top + 2}L{back - 41} {bot + 11}L{back - 34} {bot + 11}L{back - 20} {bot + 6}L{back - 10} {bot + 16}L{back - 3} {bot + 15}L{back + 4} {bot}Z"
                       f"M{back - 8} {bot - 1}L{back - 24} {bot - 1}L{back - 20} {bot + 3}L{back - 11} {bot + 6}Z", u).replace("<path", '<path fill-rule="evenodd"'))
        s0 = back - 41
    elif stock == "skel":
        p.append(f'<path d="M{back} {top + 2}L{back - 30} {top + 2}L{back - 30} {bot + 9}L{back} {bot - 2}" fill="none" stroke="#0d121b" stroke-width="4.6"/>'
                 f'<path d="M{back} {top + 2}L{back - 30} {top + 2}L{back - 30} {bot + 9}L{back} {bot - 2}" fill="none" stroke="{FIN[f][1]}" stroke-width="2.8"/>')
        s0 = back - 32
    elif stock == "wire":
        p.append(f'<path d="M{back} {top + 3}L{back - 24} {top + 3}M{back - 24} {top + 1}L{back - 24} {bot + 8}" fill="none" stroke="#0d121b" stroke-width="4"/>'
                 f'<path d="M{back} {top + 3}L{back - 24} {top + 3}M{back - 24} {top + 1.8}L{back - 24} {bot + 7.2}" fill="none" stroke="{FIN[f][1]}" stroke-width="2.4"/>')
        s0 = back - 26
    # magazine
    mx = magx if magx is not None else (back - 16 if bull else front - 13)
    low = bot
    if mag == "curved":
        p += [shape(f"M{mx} {bot - 1}L{mx + 10} {bot - 1}Q{mx + 11} {bot + mlen * .6} {mx + 15} {bot + mlen}L{mx + 5} {bot + mlen + 2}Q{mx} {bot + mlen * .5} {mx} {bot - 1}Z", f), line(mx + 5, bot + 2, mx + 9.5, bot + mlen)]
    elif mag == "banana":
        p += [shape(f"M{mx} {bot - 1}L{mx + 10} {bot - 1}Q{mx + 12} {bot + mlen * .5} {mx + 22} {bot + mlen}L{mx + 12} {bot + mlen + 5}Q{mx} {bot + mlen * .6} {mx} {bot - 1}Z", f),
              line(mx + 2, bot + 6, mx + 11, bot + 5), line(mx + 4, bot + 12, mx + 13, bot + 10), line(mx + 8, bot + 18, mx + 17, bot + 14)]
    elif mag == "straight":
        p += [poly([(mx, bot - 1), (mx + 9, bot - 1), (mx + 10, bot + mlen), (mx + 1, bot + mlen + 1)], f), line(mx + 4.5, bot + 2, mx + 5.5, bot + mlen)]
    elif mag == "thin":
        p += [poly([(mx, bot - 1), (mx + 6, bot - 1), (mx + 6.5, bot + mlen), (mx + .5, bot + mlen)], f)]
    elif mag == "drum":
        r = mlen * .5
        p += [box(mx, bot - 1, 9, 6, f), f'<circle cx="{mx + 4.5}" cy="{bot + r + 2}" r="{r}" fill="url(#{f})"/>', f'<circle cx="{mx + 4.5}" cy="{bot + r + 2}" r="{r * .45}" fill="none" stroke-opacity=".5"/>']
        low = max(low, bot + 2 * r + 2)
    elif mag == "beltbox":
        p += [box(mx - 5, bot + 1, 20, mlen, u, 1.5), line(mx - 2, bot + 5, mx + 12, bot + 5), box(mx - 3, bot - 4, 14, 5, "gold", .5)] + [line(mx + i, bot - 4, mx + i, bot + 1) for i in (0, 3, 6, 9)]
    elif mag == "helix":
        p += [box(front - 14, bot + .5, hg + 14, 7, f, 3), line(front, bot + 1, front, bot + 7), line(front + 10, bot + 1, front + 10, bot + 7)]
        mlen = 8
    elif mag == "top":
        p += [box(back - 4, top - 5, rec + 6, 5.5, u, 1.5), line(back + 8, top - 5, back + 8, top), line(back + 20, top - 5, back + 20, top)]
        mlen = 0
    elif mag == "pan":
        p += [box(mx - 12, top - 6, 34, 6, f, 3)]
        mlen = 0
    else:
        mlen = 0
    low = max(low, bot + mlen + 3)
    # grip and trigger guard
    if grip == "pistol":
        p += [poly([(-9, bot - 1), (-1, bot - 1), (-5, bot + 15), (-13, bot + 14)], u if furn == "wood" else f), line(-8, bot + 5, -4, bot + 6), line(-9.5, bot + 9, -5.5, bot + 10)]
        low = max(low, bot + 15)
    elif grip == "bird":
        p.append(shape(f"M{back + 4} {top + 1}Q{back - 10} {top + 2} {back - 17} {bot + 13}L{back - 9} {bot + 16}Q{back - 5} {bot + 4} {back + 6} {bot}Z", u))
        s0, low = min(s0, back - 17), max(low, bot + 16)
    p.append(f'<path d="M0 {bot}Q1 {bot + 6} 5 {bot + 6}L8 {bot + 6}Q10 {bot + 5} 10 {bot}" fill="none" stroke="#0d121b" stroke-width="1.7"/><path d="M4 {bot}Q3 {bot + 2.5} 5 {bot + 4.5}" fill="none" stroke-width="1.3"/>')
    # handguard, then the receiver on top
    if hg:
        p.append(box(front - 1, -hgh / 2 - .5, hg + 1, hgh, u, 1.6))
        for i in range(slots):
            p.append(f'<rect x="{front + 4 + i * (hg - 6) / max(slots, 1):.1f}" y="-1.6" width="{(hg - 6) / max(slots, 1) * .6:.1f}" height="2.6" rx="1.2" fill="#0a0e15" fill-opacity=".55" stroke="none"/>')
    if pump:
        px0 = front + hg * .45
        p += [box(px0, 0, 20, 7, u, 2)] + [line(px0 + i, 1, px0 + i, 6) for i in (4, 8, 12, 16)]
    if vert:
        p.append(poly([(front + hg * .45, 3), (front + hg * .45 + 6, 3), (front + hg * .45 + 5, 16), (front + hg * .45 + 1, 16)], u))
        low = max(low, 16)
    p += [box(back, top, rec, h, f, 1.8), line(back + 2, top + h * .55, front - 2, top + h * .55, .4), box(front - 16, top + 1.6, 10, 3, f, .5), line(back + 7, bot - 1, back + 7, top + h * .55)]
    p.append(f'<circle cx="{back + 11}" cy="{bot - 2.4}" r="1" fill="#0a0e15" stroke="none"/>')
    # sights
    up = top
    if sight == "scope":
        q, u2 = scope(back + rec * .2, top - 2, 32, f)
        p += q
        up = top - 2 - u2
    elif sight == "carry":
        p.append(shape(f"M{back + 2} {top}L{back + 4} {top - 7}L{front - 4} {top - 6}L{front - 1} {top}L{front - 6} {top}L{front - 8} {top - 3}L{back + 9} {top - 3}L{back + 8} {top}Z", f))
        up = top - 7
    elif sight == "rail":
        p += [box(back + 2, top - 2, rec - 4 + hg * .8, 2.4, f, .3)] + [line(back + 5 + i * 4, top - 2, back + 5 + i * 4, top, .5) for i in range(int((rec - 6 + hg * .8) / 4))]
        up = top - 2
    elif sight == "dot":
        p += [box(back + 2, top - 2, rec - 4, 2.4, f, .3), box(back + rec * .35, top - 8, 12, 6.5, f, 1.5), f'<rect x="{back + rec * .35 + 2.4}" y="{top - 6.6}" width="7" height="3.6" rx="1" fill="#7fe0ff" stroke="none"/>']
        up = top - 8
    elif sight == "optic":
        p += [box(back + 3, top - 7, 18, 5, f, 2), box(back + 8, top - 2.5, 8, 3, f, .5)]
        up = top - 7
    if sight in ("iron", "carry") and not (muzzle == "supp" and barrel < 12):
        fx = front + hg + min(barrel * .5, 10)
        p.append(poly([(fx - 2, -2), (fx, -8), (fx + 2, -8), (fx + 4, -2)], f))
        if sight == "iron":
            p.append(poly([(back + rec * .45, top + .5), (back + rec * .45 + 1.5, top - 3), (back + rec * .45 + 6, top - 3), (back + rec * .45 + 8, top + .5)], f))
        up = min(up, top - 3, -8)
    if bipod:
        bx = front + hg + 2
        p.append(f'<path d="M{bx} 1L{bx - 5} 20M{bx} 1L{bx + 7} 20" stroke="#0d121b" stroke-width="3.6" fill="none"/><path d="M{bx} 1L{bx - 5} 20M{bx} 1L{bx + 7} 20" stroke="{FIN[f][1]}" stroke-width="2" fill="none"/>')
        low = max(low, 21)
    if grip == "bird":
        s0 = back - 17
    return svg(p, (s0, up - 1, tip + 1, low))


def pistol(fin="black", furn=None, slide=44, h=10, grip=24, supp=False, ext=0, comp=False, slim=False, rail=True, cut=False, frontmag=0):
    f, u = fin, furn or fin
    p, low = [], 5 + grip
    p.append(poly([(-12, 3), (3, 3), (-1, 5 + grip), (-15, 4 + grip)] if not slim else [(-10, 3), (1, 3), (-3, 5 + grip), (-13, 4 + grip)], u))
    p += [line(-10 + i * .1, 9 + i * 3.4, -1 - i * .8, 10 + i * 3.4) for i in range(int(grip / 4.5))]
    if ext:
        p.append(poly([(-14, 4 + grip), (-2, 5 + grip), (-4, 5 + grip + ext), (-16, 4 + grip + ext)], f))
        low += ext
    p.append(box(-14, 0, slide - 2, 5, f, 1.2))
    if frontmag:
        p.append(poly([(16, 4), (24, 4), (25, 4 + frontmag), (17, 5 + frontmag)], f))
        low = max(low, 6 + frontmag)
    p.append(f'<path d="M2 5Q3 13 8 13L12 13Q15 12 15 5" fill="none" stroke="#0d121b" stroke-width="2"/><path d="M8 5Q6 8 8 11" fill="none" stroke-width="1.5"/>')
    if rail:
        p += [box(16, 4, slide - 32, 2.6, f, .4)]
    p.append(box(-16, -h + 1, slide, h, f, 1.4))
    p += [line(-13 + i * 2, -h + 3, -14 + i * 2, -.5, .6, .9) for i in range(5)]
    p.append(box(4, -h + 2.2, 11, 3, f, .5))
    if cut:
        p.append(box(slide - 32, -h + 2.5, 12, 3.4, "gold", .8))
    p += [poly([(-15, -h + 1), (-14, -h - 1.6), (-11, -h - 1.6), (-10, -h + 1)], f), poly([(slide - 21, -h + 1), (slide - 20, -h - 1.2), (slide - 18, -h + 1)], f)]
    tip = slide - 16
    if comp:
        p += [box(tip, -h + 1.5, 9, h + 1, f), line(tip + 3, -h + 2, tip + 3, 2), line(tip + 6, -h + 2, tip + 6, 2)]
        tip += 9
    if supp:
        p += [box(tip, -h + 1.4, 3, 6, f), box(tip + 2, -h, 36, h - 1, f, 1.5), line(tip + 7, -h, tip + 7, -1)]
        tip += 38
    return svg(p, (-17, -h - 2, tip + 1, low + 1))


def revolver(fin="steel", furn="wood", barrel=30, rib=True):
    p = [shape("M-10 0Q-14 10 -21 22Q-20 29 -11 28Q-6 16 2 8L2 0Z", furn), box(-10, -9, 34, 13, fin, 2),
         box(22, -8, barrel, 6, fin, 1), box(22, -1.5, barrel * .8, 3, fin, 1),
         box(2, -8, 16, 11, fin, 2.4), line(3, -4.6, 17, -4.6, .6, 1.6), line(3, .2, 17, .2, .6, 1.6),
         poly([(-10, -8), (-15, -13), (-11, -13), (-6, -8)], fin), poly([(18 + barrel, -8), (19 + barrel, -11), (21.5 + barrel, -11), (22 + barrel, -8)], fin),
         '<path d="M1 4Q2 12 7 12L10 12Q14 11 14 4" fill="none" stroke="#0d121b" stroke-width="2"/><path d="M7 4Q5 7 7 10" fill="none" stroke-width="1.5"/>']
    if rib:
        p += [box(22, -9.4, barrel - 4, 1.8, fin, .3)]
    return svg(p, (-22, -14, 23 + barrel, 29))


def pair(one):
    """Two of the same gun, one behind the other."""
    head, g = one.split("<g ", 1)
    g = "<g " + g.replace("</svg>", "")
    return f'{head}<g transform="translate(26 -4) scale(.8)">{g}</g><g transform="translate(4 20) scale(.8)">{g}</g></svg>'


def launcher(kind):
    f = "olive"
    p = []
    if kind == "rpg":
        p = [box(-46, -4, 92, 7, f, 2), box(-14, -6, 34, 11, "wood", 2), poly([(-46, -4), (-56, -8), (-56, 7), (-46, 3)], f),
             poly([(46, -2.5), (54, -2.5), (62, -8), (72, -7), (86, -.5), (72, 6), (62, 7), (54, 1.5), (46, 1.5)], f)]
        bb = (-57, -14, 87, 24)
        gx = 2
    elif kind == "tube":
        p = [box(-52, -9, 112, 16, f, 3), box(-56, -11, 10, 20, f, 2), box(52, -11, 12, 20, f, 2), box(-2, -19, 20, 10, "black", 2), line(-30, -9, -30, 7), line(34, -9, 34, 7)]
        bb = (-57, -20, 65, 26)
        gx = 4
    elif kind == "smart":
        p = [box(-50, -7, 104, 12, "gray", 3), poly([(54, -9), (66, -9), (66, 7), (54, 7)], "gray"), box(0, -22, 26, 15, "black", 2), '<rect x="3" y="-19" width="7" height="8" rx="1" fill="#7fe0ff" stroke="none"/>', box(-58, -9, 10, 16, "gray", 2), box(26, 5, 16, 8, "black", 2)]
        bb = (-59, -23, 67, 24)
        gx = 4
    else:  # drum grenade launcher
        p = [box(16, -5, 38, 9, "black", 1.5), box(50, -6.5, 6, 12, "black", 1.5), box(-20, -7, 24, 12, "black", 2), '<circle cx="8" cy="2" r="13" fill="url(#gray)"/>', *[f'<circle cx="{8 + 7.5 * a:.1f}" cy="{2 + 7.5 * b:.1f}" r="2.8" fill="#0a0e15"/>' for a, b in ((0, -1), (.87, -.5), (.87, .5), (0, 1), (-.87, .5), (-.87, -.5))],
             poly([(-20, -5), (-48, -5), (-50, 12), (-44, 12), (-34, 3), (-20, 3)], "black")]
        bb = (-51, -13, 57, 24)
        gx = -14
    y = 5 if kind != "drum" else 4
    p += [poly([(gx - 5, y), (gx + 4, y), (gx + 1, 22), (gx - 8, 21)], "black"), f'<path d="M{gx + 4} {y}Q{gx + 5} {y + 7} {gx + 9} {y + 7}Q{gx + 13} {y + 6} {gx + 13} {y}" fill="none" stroke="#0d121b" stroke-width="2"/>']
    return svg(p, bb)


def L(**k):
    return lambda: long_gun(**k)


def P(**k):
    return lambda: pistol(**k)


AR = dict(stock="tele", mag="curved", barrel=20, hg=34, sight="rail")
AK = dict(stock="wood", furn="wood", mag="banana", sight="iron", barrel=30, hg=24, slots=2)
SNIPE = dict(stock="sport", grip="none", mag="straight", mlen=7, sight="scope", barrel=66, hg=26, slots=0, rec=38)

COD = {
    "han-86": L(bull=True, fin="gray", furn="black", barrel=24, hg=26, sight="carry"), "m4": L(**AR), "hyeon-burst": L(**{**AR, "fin": "gray", "furn": "tan", "stock": "fixed", "barrel": 28}),
    "patriot-xmr": L(**{**AR, "hg": 40, "furn": "olive", "muzzle": "cone", "vert": True}), "kastov-762": L(**{**AK, "furn": "black", "stock": "tele"}), "oden": L(bull=True, h=13, barrel=20, hg=30, hgh=12, muzzle="big", mag="straight", mlen=16, fin="tan", furn="black"),
    "axion": L(fin="white", furn="black", stock="thumb", grip="none", mag="straight", hg=30, barrel=18, sight="dot", slots=1), "cronen-squall": L(**{**AR, "fin": "tan", "mag": "straight", "mlen": 15, "barrel": 32, "sight": "optic"}),
    "iso-nightshade": L(stock="tele", mag="straight", mlen=26, hg=20, barrel=2, rec=30, muzzle="supp"), "vel-46": L(stock="wire", mag="thin", mlen=22, magx=-9, hg=14, barrel=8, rec=34, vert=True, sight="dot"), "wz-55-striga": L(stock="skel", mag="thin", mlen=30, hg=18, barrel=14, h=8, sight="iron", fin="gray"),
    "ppsh-41": L(stock="wood", furn="wood", grip="none", mag="drum", mlen=24, hg=30, barrel=6, sight="iron", fin="gray", slots=5, h=9), "x-58-nyx": L(stock="tele", mag="drum", mlen=18, hg=20, barrel=8, rec=32, fin="blue", furn="black", sight="dot"),
    "rezi-12": L(stock="fixed", pump=True, mag="none", hg=22, barrel=44, tube=26, thick=4, sight="iron", muzzle="none", slots=0), "warlord": L(stock="tele", mag="drum", mlen=24, hg=30, barrel=20, thick=4, muzzle="big", fin="gray", furn="black"),
    "finn-lmg": L(stock="skel", mag="beltbox", mlen=18, hg=30, barrel=34, bipod=True, sight="rail", rec=42, magx=8), "type-73": L(stock="wood", furn="wood", mag="beltbox", mlen=18, hg=22, barrel=50, bipod=True, sight="iron", rec=42, magx=8, h=12), "apoc-338": L(stock="tele", mag="beltbox", mlen=22, hg=40, barrel=40, bipod=True, muzzle="big", rec=46, h=14, fin="tan", furn="black", magx=8),
    "mar-9": L(stock="fixed", mag="straight", mlen=14, hg=40, barrel=34, sight="scope", fin="olive", furn="black"), "oris-8-6": L(stock="thumb", grip="none", mag="straight", mlen=14, hg=36, barrel=10, muzzle="supp", sight="scope", fin="gray", furn="tan"), "mosin-nagant": L(**{**SNIPE, "furn": "wood", "fin": "gray", "hg": 58, "barrel": 34, "mag": "straight", "mlen": 5, "muzzle": "none"}),
    "kg-7-vulcan": L(bull=True, h=13, mag="straight", mlen=14, hg=36, barrel=56, muzzle="big", bipod=True, sight="scope", fin="olive", furn="black"), "astaroth-57": L(**{**SNIPE, "stock": "thumb", "muzzle": "big", "thick": 4, "fin": "tan", "furn": "black", "bipod": True}), "signal-50": L(stock="skel", mag="straight", mlen=16, hg=34, barrel=70, muzzle="big", bipod=True, sight="scope", h=13, rec=46, thick=4),
    "sang-9mm": P(slide=42, furn="tan"), "krait-p68": P(fin="steel", furn="black", slide=48, comp=True, ext=8), "50-gs": P(fin="steel", furn="black", slide=54, h=13, grip=26), "mojave-357": lambda: revolver("steel", "wood", 34),
    "pila": lambda: launcher("tube"), "rpg-8": lambda: launcher("rpg"), "jokr": lambda: launcher("smart"), "pm-40-anvil": lambda: launcher("drum"),
}
CS2 = {
    "galil-ar": L(stock="skel", mag="banana", mlen=18, hg=30, barrel=26, sight="iron", fin="gray", furn="black"), "ak-47": L(**AK), "sg-553": L(stock="skel", mag="curved", hg=26, barrel=20, sight="scope", fin="olive", furn="black"),
    "famas": L(bull=True, sight="carry", mag="straight", mlen=14, hg=28, barrel=24, bipod=False, rec=46), "m4a4": L(**{**AR, "sight": "rail"}), "m4a1-s": L(**{**AR, "muzzle": "supp", "barrel": 6, "sight": "carry"}), "aug": L(bull=True, fin="black", furn="olive", mag="curved", hg=20, barrel=34, vert=True, sight="optic", rec=48),
    "mac-10": L(stock="none", mag="thin", mlen=30, magx=-8, hg=0, barrel=8, rec=32, h=13, grip="none", sight="iron", muzzle="none"), "mp9": L(stock="wire", mag="thin", mlen=26, magx=-8, hg=10, barrel=4, rec=36, vert=True, grip="none", furn="gray", sight="rail"),
    "mp7": L(stock="wire", mag="thin", mlen=24, magx=-8, hg=10, barrel=8, rec=38, vert=True, grip="none", sight="dot"), "mp5-sd": L(stock="wire", mag="curved", mlen=20, hg=20, barrel=2, muzzle="supp", rec=34, h=9, sight="iron"), "ump-45": L(stock="skel", mag="straight", mlen=26, hg=24, barrel=8, h=12, sight="iron", fin="gray", furn="black"),
    "pp-bizon": L(stock="skel", mag="helix", hg=26, barrel=16, sight="iron", rec=36), "p90": L(bull=True, mag="top", hg=6, barrel=10, rec=50, h=13, sight="none", vert=False, slots=0), "nova": L(stock="fixed", pump=True, mag="none", hg=24, barrel=48, tube=34, thick=4, muzzle="none", sight="none", slots=0),
    "xm1014": L(stock="skel", mag="none", hg=34, barrel=34, tube=18, thick=4, muzzle="none", sight="rail", slots=2), "sawed-off": L(stock="none", grip="bird", furn="wood", fin="gray", mag="none", hg=16, barrel=20, thick=4, barrels=2, muzzle="none", sight="none", slots=0, rec=26), "mag-7": L(stock="none", mag="straight", mlen=26, magx=-10, grip="none", pump=True, hg=24, barrel=18, thick=5, muzzle="none", sight="none", slots=0, fin="gray", furn="black"),
    "negev": L(stock="skel", mag="beltbox", mlen=20, hg=26, barrel=34, bipod=True, sight="iron", rec=40, magx=8, furn="olive"), "m249": L(stock="fixed", mag="beltbox", mlen=20, hg=28, barrel=42, bipod=True, sight="carry", rec=42, magx=8), "ssg-08": L(**{**SNIPE, "furn": "olive", "stock": "sport"}),
    "awp": L(**{**SNIPE, "furn": "olive", "stock": "thumb", "muzzle": "big", "barrel": 60, "mlen": 9}), "g3sg1": L(stock="fixed", mag="straight", mlen=13, hg=36, barrel=40, sight="scope", bipod=True, fin="black"), "scar-20": L(stock="fixed", mag="straight", mlen=14, hg=44, barrel=36, sight="scope", fin="tan", furn="tan"),
    "glock-18": P(slide=42, rail=True), "usp-s": P(slide=42, supp=True), "p2000": P(slide=42, fin="gray", furn="black"), "dual-berettas": lambda: pair(pistol(fin="steel", furn="wood", slide=46, cut=False)), "p250": P(slide=38, grip=22, furn="tan"),
    "tec-9": P(slide=60, h=9, frontmag=30, rail=False, fin="gray", furn="black"), "five-seven": P(slide=48, slim=True, h=9), "cz75-auto": P(slide=44, frontmag=18, fin="steel", furn="black", rail=False), "desert-eagle": P(slide=56, h=14, grip=26, fin="steel", furn="black"), "r8-revolver": lambda: revolver("gray", "wood", 40),
}
DF = {
    "car-15": L(**{**AR, "sight": "carry", "hg": 24, "barrel": 18, "slots": 4}), "m16a4": L(**{**AR, "stock": "fixed", "hg": 38, "barrel": 32, "sight": "carry"}), "aks-74": L(**{**AK, "stock": "skel", "mlen": 18, "muzzle": "big"}), "as-val": L(stock="skel", mag="curved", mlen=14, hg=8, barrel=0, muzzle="supp", rec=36, sight="iron"),
    "ptr-32": L(stock="fixed", mag="banana", mlen=18, hg=30, barrel=22, sight="iron", fin="gray", furn="olive"), "ak-12": L(**{**AK, "stock": "tele", "furn": "black", "sight": "rail"}), "akm": L(**{**AK, "fin": "gray", "muzzle": "cone"}), "m4a1": L(**{**AR, "vert": True, "sight": "dot"}), "qbz95-1": L(bull=True, sight="carry", mag="curved", hg=24, barrel=30, rec=46),
    "k416": L(**{**AR, "fin": "gray", "furn": "tan", "hg": 38}), "sg-552": L(stock="skel", mag="curved", hg=20, barrel=12, sight="iron", fin="gray", furn="black"), "sr-3m-compact": L(stock="skel", mag="curved", mlen=16, hg=16, barrel=8, sight="iron", vert=True, h=10), "aug": L(bull=True, fin="black", furn="tan", mag="curved", hg=20, barrel=34, vert=True, sight="optic", rec=48),
    "g3": L(stock="fixed", mag="straight", mlen=14, hg=40, barrel=28, sight="iron", furn="olive"), "scar-h": L(stock="fixed", mag="straight", mlen=16, hg=30, barrel=26, sight="rail", fin="tan", furn="tan"), "m7": L(**{**AR, "fin": "tan", "mag": "straight", "mlen": 17, "muzzle": "supp", "barrel": 6, "sight": "optic"}), "ash-12": L(bull=True, h=14, mag="straight", mlen=18, hg=26, hgh=11, barrel=10, muzzle="big", sight="carry", thick=5),
    "uzi": L(stock="wire", mag="thin", mlen=28, magx=-8, grip="none", hg=12, barrel=10, rec=40, h=12, muzzle="none", sight="iron", slots=0), "mp5": L(stock="wire", mag="curved", mlen=20, hg=22, barrel=12, rec=34, h=9, sight="iron", muzzle="none"), "vityaz": L(stock="skel", mag="curved", mlen=20, hg=22, barrel=8, rec=36, sight="rail"),
    "bizon": L(stock="skel", mag="helix", hg=26, barrel=12, sight="dot", rec=36, fin="gray", furn="black"), "vector": L(stock="skel", mag="straight", mlen=30, magx=10, hg=10, barrel=8, rec=38, h=16, sight="rail", slots=0), "smg-45": L(stock="skel", mag="straight", mlen=26, hg=22, barrel=10, h=12, sight="dot", furn="tan"), "p90": L(bull=True, mag="top", hg=6, barrel=10, rec=50, h=13, sight="none", slots=0, furn="gray"),
    "m870": L(stock="wood", furn="wood", grip="none", pump=True, mag="none", hg=22, barrel=50, tube=30, thick=4, muzzle="none", sight="none", slots=0), "m1014": L(stock="skel", mag="none", hg=34, barrel=38, tube=22, thick=4, muzzle="none", sight="dot", slots=2, furn="gray"), "s12k": L(**{**AK, "furn": "black", "stock": "fixed", "mag": "curved", "mlen": 18, "thick": 4, "muzzle": "none"}),
    "m249": L(stock="fixed", mag="beltbox", mlen=20, hg=28, barrel=42, bipod=True, sight="rail", rec=42, magx=8, fin="gray", furn="black"), "pkm-universal": L(stock="skel", furn="wood", mag="beltbox", mlen=20, hg=12, barrel=66, bipod=True, sight="iron", rec=44, magx=8),
    "mini-14": L(stock="wood", furn="wood", grip="none", mag="straight", mlen=14, hg=30, barrel=36, sight="iron", fin="steel", muzzle="none", slots=0), "m14": L(stock="wood", furn="wood", grip="none", mag="straight", mlen=16, hg=40, barrel=40, sight="iron", fin="gray", slots=1), "sr-25": L(**{**AR, "stock": "fixed", "hg": 46, "barrel": 26, "mag": "straight", "mlen": 13, "sight": "scope", "fin": "tan", "furn": "black"}),
    "vss": L(stock="thumb", furn="wood", grip="none", mag="straight", mlen=9, hg=8, barrel=0, muzzle="supp", rec=36, sight="scope"), "sks": L(stock="wood", furn="wood", grip="none", mag="curved", mlen=7, hg=36, barrel=40, sight="iron", fin="gray", muzzle="none", slots=1), "svd": L(stock="thumb", furn="wood", grip="none", mag="curved", mlen=11, hg=28, barrel=54, sight="scope"),
    "r93": L(**{**SNIPE, "furn": "black", "fin": "gray", "bipod": True}), "sv-98": L(**{**SNIPE, "furn": "wood", "muzzle": "supp", "barrel": 36}), "m700": L(**{**SNIPE, "furn": "tan", "muzzle": "none", "mag": "none"}), "awm": L(**{**SNIPE, "furn": "tan", "stock": "thumb", "muzzle": "big", "barrel": 60, "mlen": 9, "bipod": True}),
    "g17": P(slide=42), "qsz-92g": P(slide=43, fin="gray", furn="gray", grip=23), "g18": P(slide=42, ext=14, comp=True), "93r": P(slide=48, comp=True, frontmag=0, fin="gray", furn="black", ext=6), "desert-eagle": P(slide=56, h=14, grip=26, fin="gold", furn="black"), "revolver": lambda: revolver("steel", "wood", 28),
}
