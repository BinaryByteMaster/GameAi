"""Draws the original game banners in frontend/public/img/preview/.

Every shape is made here from code. Nothing is traced or copied from a game:
no characters, logos, maps or official screenshots.
Usage: python tools/preview-art/render.py   (needs Playwright with Chromium, and Pillow)
"""
import io, math, pathlib, random
from PIL import Image
from playwright.sync_api import sync_playwright

W, H = 964, 314
OUT = pathlib.Path(__file__).resolve().parents[2] / 'frontend/public/img/preview'


def ridge(seed, base, amp, color, rough=0.55, extra=''):
    """A jagged mountain layer made with midpoint displacement."""
    r = random.Random(seed)
    pts = [r.uniform(-amp, amp) for _ in range(5)]
    a = amp
    for _ in range(5):
        a *= rough
        nxt = []
        for p, q in zip(pts, pts[1:]):
            nxt += [p, (p + q) / 2 + r.uniform(-a, a)]
        pts = nxt + [pts[-1]]
    s = W / (len(pts) - 1)
    d = ' '.join(f'L{i * s:.1f} {base + p:.1f}' for i, p in enumerate(pts))
    return f'<path d="M0 {H} {d} L{W} {H}Z" fill="{color}" {extra}/>'


def dots(seed, n, y0, y1, color, rmin=.5, rmax=1.6, blur=''):
    r = random.Random(seed)
    return ''.join(f'<circle cx="{r.uniform(0, W):.0f}" cy="{r.uniform(y0, y1):.0f}" r="{r.uniform(rmin, rmax):.1f}" '
                   f'fill="{color}" opacity="{r.uniform(.3, 1):.2f}" {blur}/>' for _ in range(n))


def sky(*stops):
    g = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
    return f'<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">{g}</linearGradient>', f'<rect width="{W}" height="{H}" fill="url(#sky)"/>'


def glow(x, y, r, c, o=1.0):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}" opacity="{o}" filter="url(#b30)"/>'


def spire(x, y, w, h, c, lit):
    """A slim stone tower with a floating gem above it."""
    return (f'<path d="M{x - w} {y} L{x - w * .6} {y - h} L{x - w * .95} {y - h - 12} H{x + w * .95} L{x + w * .6} {y - h} L{x + w} {y}Z" fill="{c}"/>'
            f'<path d="M{x} {y - h * .8} v{h * .45}" stroke="{lit}" stroke-width="3" opacity=".8"/>'
            + glow(x, y - h - 34, 20, lit, .7) +
            f'<path d="M{x} {y - h - 54} l9 20 l-9 22 l-9 -22Z" fill="{lit}"/><path d="M{x} {y - h - 54} l9 20 l-9 4Z" fill="#fff" opacity=".6"/>')


def lol():
    d, s = sky((0, '#0b0a2e'), (.55, '#3a2a86'), (1, '#8a5bd0'))
    b = s + dots(1, 90, 0, 170, '#dfe4ff') + glow(500, 170, 90, '#b98cff', .7)
    b += ridge(3, 170, 45, '#32297a') + ridge(8, 205, 35, '#231d5c')
    b += '<path d="M430 314 C470 270 560 255 520 228 C500 212 505 205 512 200 C530 212 560 214 590 236 C640 270 600 290 640 314Z" fill="#4aa6e8"/><path d="M500 314 C520 280 590 262 548 232 C524 216 508 212 512 200 C530 212 560 214 590 236 C625 268 580 290 590 314Z" fill="#8fdcff" opacity=".55"/>'
    b += ridge(12, 262, 16, '#17133f', extra='opacity=".0"')
    b += '<path d="M0 314 V236 Q180 214 330 262 Q410 288 440 314Z" fill="#15113c"/><path d="M964 314 V228 Q800 208 700 258 Q640 286 628 314Z" fill="#15113c"/>'
    b += spire(250, 250, 26, 96, '#0d0a2a', '#5fd0ff') + spire(120, 236, 18, 62, '#1b164c', '#5fd0ff')
    b += spire(735, 252, 26, 96, '#0d0a2a', '#ff7bd5') + spire(870, 234, 18, 62, '#1b164c', '#ff7bd5')
    return d, b


def valorant():
    d, s = sky((0, '#10202c'), (.6, '#1f5563'), (1, '#f0a47c'))
    r = random.Random(4)
    b = s + glow(640, 230, 80, '#ffcfa0', .8)
    for layer, (col, lo, hi) in enumerate((('#2d6471', 70, 150), ('#1b414e', 50, 115))):
        x = -20
        while x < W:
            w = r.randint(48, 105); h = r.randint(lo, hi)
            b += f'<path d="M{x} {H} V{H - h - 40} l{w} {r.choice((-16, 0, 14))} V{H}Z" fill="{col}"/>'
            for _ in range(5 if layer else 0):
                b += f'<rect x="{x + r.randint(8, w - 14)}" y="{H - h + r.randint(-20, 40)}" width="8" height="4" fill="#ffd9a8" opacity=".75"/>'
            x += w + r.randint(2, 22)
    b += '<path d="M0 314 V262 H300 V236 H470 V314Z" fill="#0c1a23"/><path d="M964 314 V250 H760 V278 H600 V314Z" fill="#0c1a23"/>'
    b += '<path d="M318 236 v-46 h64 v46" fill="#13303c"/><path d="M318 190 h64" stroke="#ff5a5f" stroke-width="4"/>'
    b += '<path d="M800 250 L800 150 M786 170 h28 M790 186 h20" stroke="#0c1a23" stroke-width="5"/>' + glow(800, 148, 12, '#ff5a5f') + '<circle cx="800" cy="148" r="4" fill="#ffb3a8"/>'
    # a curved energy wall
    b += '<path d="M470 300 C520 210 560 210 602 300" fill="none" stroke="#7ff3e6" stroke-width="22" opacity=".28" filter="url(#b6)"/><path d="M470 300 C520 210 560 210 602 300" fill="none" stroke="#c9fff8" stroke-width="3"/>'
    return d, b


def dota2():
    d, s = sky((0, '#1a0709'), (.5, '#6a1a14'), (1, '#f08a3c'))
    b = s + glow(480, 205, 100, '#ffb253', .8) + ridge(21, 190, 28, '#5a1713')
    b += '<path d="M330 314 L440 128 L462 136 L484 124 L512 138 L528 128 L650 314Z" fill="#2e0c0c"/>'
    b += glow(484, 120, 34, '#ff6a2a', .9)
    b += '<path d="M462 136 L484 124 L506 136 L496 170 L508 206 L488 250 L506 314 H470 L476 250 L466 210 L478 172Z" fill="#ff7a2e"/><path d="M478 134 L488 130 L488 172 L494 206 L482 250 L490 314 H480 L478 250 L480 208 L484 172Z" fill="#ffd873"/>'
    b += ''.join(f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="#1c0808" opacity=".55" filter="url(#b14)"/>' for x, y, rx, ry in ((500, 66, 90, 24), (590, 40, 130, 24), (720, 26, 140, 20)))
    b += ridge(33, 262, 14, '#1b0707')

    def fort(x, f, c, flag):
        m = f'translate({x} 268) scale({f} 1)'
        t = ''.join(f'<rect x="{i * 14}" y="-92" width="8" height="10" fill="{c}"/>' for i in range(5))
        return (f'<g transform="{m}"><rect y="-84" width="64" height="130" fill="{c}"/>{t}<rect x="64" y="-46" width="120" height="100" fill="{c}"/>'
                + ''.join(f'<rect x="{68 + i * 16}" y="-54" width="9" height="9" fill="{c}"/>' for i in range(7)) +
                f'<path d="M32 -92 V-138" stroke="{c}" stroke-width="4"/><path d="M34 -138 q18 -8 34 2 q-14 6 0 18 q-18 -8 -34 0Z" fill="{flag}"/>'
                f'<path d="M26 -50 q6 -10 12 0 v18 h-12Z M112 54 v-52 q14 -20 28 0 v52Z" fill="{flag}" opacity=".85"/></g>')
    b += fort(70, 1, '#120505', '#7fd06a') + fort(894, -1, '#120505', '#ff5a3c')
    return d, b + dots(6, 70, 40, 300, '#ffb45c', .8, 2.4)


def minecraft():
    d, s = sky((0, '#2f86c9'), (.6, '#9fdcf2'), (1, '#fdf0c4'))
    b = s + glow(700, 90, 60, '#fff6cf', .95) + '<circle cx="700" cy="90" r="26" fill="#fffbe6"/>'
    for x, y, k in ((160, 60, 1), (430, 42, .7), (860, 58, .9)):
        b += f'<g transform="translate({x} {y}) scale({k})" fill="#fff" opacity=".9"><ellipse rx="62" ry="14"/><circle cx="-18" cy="-10" r="18"/><circle cx="14" cy="-16" r="24"/></g>'
    b += ridge(41, 170, 30, '#7fb7c9') + ridge(44, 205, 20, '#5b9d87')
    b += '<path d="M0 314 V240 Q220 180 460 246 T964 226 V314Z" fill="#4f9a4b"/>'
    # hill with a mine entrance, rails and crystals
    b += '<path d="M150 292 Q190 130 320 126 Q450 130 500 292Z" fill="#6d6a72"/><path d="M176 220 Q220 128 320 126 Q420 130 470 214 Q420 180 380 196 Q330 170 280 194 Q230 180 176 220Z" fill="#5aa94f"/>'
    b += '<path d="M270 292 V232 Q325 180 380 232 V292Z" fill="#1b1720"/>' + glow(325, 262, 22, '#ffb347', .8)
    b += '<path d="M264 292 V228 M386 292 V228 M254 226 H396" stroke="#8a5a30" stroke-width="11" stroke-linecap="round"/>'
    b += '<path d="M325 226 v14" stroke="#caa15a" stroke-width="2"/><circle cx="325" cy="246" r="7" fill="#ffd36b"/>'
    for x, y, c in ((205, 262, '#69e0ff'), (430, 252, '#c58bff'), (446, 270, '#69e0ff')):
        b += f'<path d="M{x} {y - 22} l8 10 l-4 20 h-9 l-4 -18Z" fill="{c}"/><path d="M{x} {y - 22} l8 10 l-8 4Z" fill="#fff" opacity=".6"/>'
    b += '<path d="M0 314 V288 Q300 272 520 286 T964 270 V314Z" fill="#3b7f3c"/>'
    b += '<path d="M306 290 L276 314 M344 290 L374 314" stroke="#4a3b30" stroke-width="5"/><path d="M300 296 H350 M290 306 H362" stroke="#7a5433" stroke-width="5"/>'
    # cottage
    b += '<path d="M632 280 V222 H752 V280Z" fill="#e9d3a8"/><path d="M616 228 L656 180 H728 L768 228Z" fill="#a5492f"/><rect x="722" y="166" width="16" height="34" fill="#7b6f6c"/>'
    b += '<path d="M680 280 v-34 q13 -14 26 0 v34Z" fill="#6b4226"/><g fill="#ffe08a" stroke="#6b4226" stroke-width="3"><circle cx="656" cy="250" r="9"/><circle cx="730" cy="250" r="9"/></g>'
    for x, y, k in ((560, 284, 1), (596, 290, .7), (820, 278, 1.1), (872, 282, .8), (60, 292, 1), (110, 296, .75)):
        b += f'<g transform="translate({x} {y}) scale({k})"><rect x="-4" y="-34" width="8" height="34" fill="#6b4226"/><circle cy="-54" r="24" fill="#2f7a3e"/><circle cx="-8" cy="-62" r="12" fill="#4b9c4d"/></g>'
    return d, b


def cod():
    d, s = sky((0, '#18222b'), (.55, '#55615c'), (1, '#e2b36c'))
    b = s + glow(300, 226, 80, '#ffdb93', .8) + ridge(52, 212, 16, '#4c5650') + ridge(57, 238, 12, '#313b38')
    r = random.Random(9)
    for x, y, k in ((430, 84, 1), (540, 56, .72), (630, 112, 1.15), (745, 70, .8), (350, 50, .55)):
        b += (f'<g transform="translate({x} {y}) scale({k})"><path d="M-34 0 Q-30 -32 0 -32 Q30 -32 34 0 Q26 -7 17 0 Q9 -7 0 0 Q-9 -7 -17 0 Q-26 -7 -34 0Z" fill="#1c2524"/>'
              '<path d="M-34 0 L0 44 L34 0 M-17 0 L0 44 L17 0" stroke="#1c2524" fill="none"/><rect x="-6" y="42" width="12" height="15" rx="2" fill="#1c2524"/></g>')
    b += '<g stroke="#161d1c" stroke-width="4" fill="none"><path d="M146 280 L170 110 L194 280 M152 240 H188 L156 206 H184 L160 174 H180 L166 144 H174 M170 110 V84"/></g>' + glow(170, 84, 10, '#ff5b43') + '<circle cx="170" cy="84" r="3.5" fill="#ffb09a"/>'
    b += ''.join(f'<ellipse cx="{800 + i * 14 + r.randint(-14, 14)}" cy="{250 - i * 26}" rx="{26 + i * 8}" ry="{20 + i * 3}" fill="#20292a" opacity=".5" filter="url(#b14)"/>' for i in range(8))
    b += '<path d="M0 314 V276 L90 268 L240 280 L420 270 L600 282 L760 266 L964 276 V314Z" fill="#111716"/>'
    b += '<path d="M700 274 v-40 h30 v-16 h58 v16 h44 v40Z" fill="#111716"/>' + ''.join(f'<rect x="{x}" y="244" width="12" height="7" fill="#f2b45c" opacity=".8"/>' for x in (714, 752, 806))
    for x in range(430, 600, 26):
        b += f'<path d="M{x} 286 l18 -22 M{x + 18} 286 l-18 -22" stroke="#111716" stroke-width="4"/>'
    return d, b


DEFS = ''.join(f'<filter id="b{n}" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="{n}"/></filter>' for n in (6, 14, 30))

if __name__ == '__main__':
    with sync_playwright() as p:
        br = p.chromium.launch()
        pg = br.new_page(viewport={'width': W, 'height': H})
        for name, fn in dict(lol=lol, valorant=valorant, dota2=dota2, minecraft=minecraft, cod=cod).items():
            defs, body = fn()
            pg.set_content(f'<style>*{{margin:0}}svg{{display:block}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>{defs}{DEFS}</defs>{body}</svg>')
            im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
            im.save(OUT / f'{name}.jpg', quality=88, optimize=True, progressive=True)
            print(name, (OUT / f'{name}.jpg').stat().st_size)
        br.close()
