"""Builds the sign-in art strip from four pictures (valley, soldier, heroine, car).

Usage: python login_strip.py <valley> <soldier> <heroine> <car> <output.jpg>
"""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

S = 3  # output scale; the frames below are in the strip's 382 x 941 layout
W, H = 382 * S, 941 * S
# corners (top left, top right, bottom right, bottom left) and how far to shift each
# picture's crop, or its exact crop box: the soldier picture has its own slanted frame, which must stay outside
FRAMES = [
    ([(152, 80), (386, 22), (386, 208), (34, 296)], .28),
    ([(124, 292), (386, 231), (386, 401), (14, 488)], (352, 33, 1574, 886)),
    ([(96, 482), (386, 407), (386, 597), (2, 678)], .72),
    ([(134, 668), (386, 611), (386, 807), (26, 864)], .47),
]


def scaled(points):
    return [(x * S, y * S) for x, y in points]


strip = Image.composite(Image.new('RGB', (W, H), '#06182f'), Image.new('RGB', (W, H), '#030b1a'), Image.linear_gradient('L').resize((W, H)))
glow = Image.new('RGB', (W, H))
lines = Image.new('RGB', (W, H))
for (pts, _) in FRAMES:
    a, b, c, d = scaled(pts)
    for im, w in ((glow, 5), (lines, 1)):
        dr = ImageDraw.Draw(im)
        dr.line([d, a, b], fill='#1f8fd8', width=w * S // (1 if im is glow else 2) or 1)
        dr.line([d, c], fill='#35d0ff', width=w * S)
# corner shapes
dr = ImageDraw.Draw(strip)
dr.polygon(scaled([(24, -2), (70, -2), (20, 58), (-2, 62), (-2, 34)]), fill='#0f86b8')
dr.polygon(scaled([(386, 822), (296, 846), (238, 945), (276, 945), (318, 874), (386, 858)]), fill='#1593c4')
dl = ImageDraw.Draw(lines)
dl.line(scaled([(112, -2), (20, 133), (-2, 133)]), fill='#1b6f9c', width=S)
dl.line(scaled([(154, 945), (170, 915), (228, 902)]), fill='#1f9fd0', width=S)
strip = ImageChops.screen(strip, glow.filter(ImageFilter.GaussianBlur(9 * S)))
for path, (pts, shift) in zip(sys.argv[1:5], FRAMES):
    pts = scaled(pts)
    x0, y0 = min(p[0] for p in pts), min(p[1] for p in pts)
    bw, bh = W - x0, max(p[1] for p in pts) - y0
    im = Image.open(path).convert('RGB')
    if isinstance(shift, tuple):
        box = shift
    else:
        cw = round(im.height * bw / bh)
        left = round((im.width - cw) * shift)
        box = (left, 0, left + cw, im.height)
    im = im.crop(box).resize((bw, bh), Image.LANCZOS)
    big = Image.new('L', (W * 2, H * 2))
    ImageDraw.Draw(big).polygon([(x * 2, y * 2) for x, y in pts], fill=255)
    layer = Image.new('RGB', (W, H))
    layer.paste(im, (x0, y0))
    strip.paste(layer, (0, 0), big.resize((W, H), Image.LANCZOS))
strip = ImageChops.screen(strip, lines.filter(ImageFilter.GaussianBlur(.8)))
strip.save(sys.argv[5], quality=78, optimize=True, progressive=True)
