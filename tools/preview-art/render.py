"""Draws the original Dota 2 and Call of Duty banners in frontend/public/img/preview/.

The other banners and their sources are listed in SOURCES.md in this folder.

Every shape is made here from code. Nothing is traced or copied from a game:
no characters, logos, maps or official screenshots.
Usage: python tools/preview-art/render.py   (needs Playwright with Chromium, and Pillow)
"""
import io, pathlib, random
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
        for name, fn in dict(dota2=dota2, cod=cod).items():
            defs, body = fn()
            pg.set_content(f'<style>*{{margin:0}}svg{{display:block}}</style><svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs>{defs}{DEFS}</defs>{body}</svg>')
            im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB')
            im.save(OUT / f'{name}.jpg', quality=88, optimize=True, progressive=True)
            print(name, (OUT / f'{name}.jpg').stat().st_size)
        br.close()
