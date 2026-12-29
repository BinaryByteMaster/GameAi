"""Symbols from game-icons.net (CC BY 3.0) as masks."""
import functools
import io
import re

import cairosvg
from PIL import Image

ICONS = None  # set by gen.py: a checkout of github.com/game-icons/icons
used = {}  # icon name -> artist folder, for the credits file


@functools.lru_cache(None)
def path(name):
    # Some names exist for several artists; the first in alphabetical order wins.
    hits = sorted(p for p in ICONS.glob(f"*/{name}.svg") if p.parent.name != "badges")
    if not hits:
        raise FileNotFoundError(f"no game-icons symbol called {name}")
    used[name] = hits[0].parent.name
    return hits[0]


def body(name):
    """The symbol's own path data, without the black background square."""
    ds = [d for d in re.findall(r'<path[^>]*?\sd="([^"]+)"', path(name).read_text()) if d.replace(" ", "") != "M00h512v512H0z"]
    assert ds, name
    return ds


def glyph(name, size):
    svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">' + "".join(f'<path d="{d}"/>' for d in body(name)) + "</svg>"
    return Image.open(io.BytesIO(cairosvg.svg2png(svg.encode(), output_width=size, output_height=size))).getchannel("A")
