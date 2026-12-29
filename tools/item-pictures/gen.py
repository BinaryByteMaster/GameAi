"""Makes one picture per item for the Item Explorer.

  python3 tools/item-pictures/gen.py --icons <game-icons/icons checkout> \\
      --pack <Athemis/PixelPerfectionCE checkout> [--only minecraft ...]

Writes frontend/public/img/items/<game>/<external_id>.webp and CREDITS.md.
The item list comes from tools/item-categories, so the two can't drift: the run
fails if an item has no picture. League and Valorant files are downloaded from
Riot (Data Dragon, Public Content Catalog). Needs: pip install pillow numpy cairosvg."""
import argparse
import concurrent.futures
import importlib.util
import io
import json
import pathlib
import sys
import urllib.request
import zipfile

import cairosvg
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
OUT = ROOT / "frontend" / "public" / "img" / "items"
DDRAGON = "https://ddragon.leagueoflegends.com"
CATALOG = "https://valorant.dyn.riotcdn.net/x/content-catalog/PublicContentCatalog-release-12.11.zip"

sys.path.insert(0, str(HERE))
import glyphs  # noqa: E402
import guns  # noqa: E402
import icons  # noqa: E402
import minecraft  # noqa: E402


def load_items():
    """tools/item-categories/gen.py, loaded under another name (this file is gen.py too)."""
    d = HERE.parent / "item-categories"
    sys.path.insert(0, str(d))
    spec = importlib.util.spec_from_file_location("item_categories", d / "gen.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def get(url, headers=None):
    # Riot's CDN refuses Python's default User-Agent.
    req = urllib.request.Request(url, headers={"User-Agent": "curl/8", **(headers or {})})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def save(game, ext, im, lossless=False):
    p = OUT / game / (ext + ".webp")
    p.parent.mkdir(parents=True, exist_ok=True)
    im.save(p, "WEBP", quality=88, method=4, lossless=lossless)


def raster(svg, w):
    return Image.open(io.BytesIO(cairosvg.svg2png(svg.encode(), output_width=w))).convert("RGBA")


def lol(g):
    v = json.loads(get(f"{DDRAGON}/api/versions.json"))[0]
    data = json.loads(get(f"{DDRAGON}/cdn/{v}/data/en_US/item.json"))["data"]

    def one(i):
        im = Image.open(io.BytesIO(get(f"{DDRAGON}/cdn/{v}/img/item/{data[i['ext']]['image']['full']}"))).convert("RGB")
        save(g.slug, i["ext"], im)
    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        list(ex.map(one, g.items))


class Remote(io.RawIOBase):
    """Reads parts of a remote file, so the 1 GB catalog isn't downloaded whole."""

    def __init__(self, url):
        self.url, self.pos = url, 0
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD", headers={"User-Agent": "curl/8"})) as r:
            self.size = int(r.headers["Content-Length"])

    def seekable(self):
        return True

    def readable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        self.pos = {0: 0, 1: self.pos, 2: self.size}[whence] + off
        return self.pos

    def readinto(self, b):
        end = min(self.size, self.pos + len(b))
        if end <= self.pos:
            return 0
        d = get(self.url, {"Range": f"bytes={self.pos}-{end - 1}"})
        b[:len(d)] = d
        self.pos += len(d)
        return len(d)


def valorant(g):
    z = zipfile.ZipFile(io.BufferedReader(Remote(CATALOG), 1 << 20))
    cat = json.loads(z.read("PublicContentCatalog.json"))
    ids = {}
    for folder, rows in (("Weapons", cat["weapons"]), ("Armors", cat["armors"])):
        for r in rows:
            if r.get("category") != "Hidden":
                ids.setdefault(r["name"]["defaultText"], f"{folder}/{r['id']}.png")
    for i in g.items:
        im = Image.open(io.BytesIO(z.read(ids[i["name"]]))).convert("RGBA")
        im.thumbnail((256, 128), Image.LANCZOS)
        save(g.slug, i["ext"], im)


def craft(g):
    for i in g.items:
        save(g.slug, i["ext"], minecraft.draw(i["ext"], i["cat"][1]), lossless=True)


def dota(g):
    for i in g.items:
        save(g.slug, i["ext"], raster(icons.svg(*icons.DOTA[i["cat"][1]][i["name"]]), 128))


def shooter(table, symbols):
    def run(g):
        for i in g.items:
            name = i["ext"].split("/")[1]
            save(g.slug, i["ext"], raster(table[name](), 256) if name in table else raster(icons.svg(*symbols[i["name"]]), 128))
    return run


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--icons", type=pathlib.Path, required=True)
    ap.add_argument("--pack", type=pathlib.Path, required=True)
    ap.add_argument("--only", nargs="*", help="game slugs")
    a = ap.parse_args()
    glyphs.ICONS, minecraft.TEX = a.icons, a.pack / "assets" / "minecraft" / "textures"
    ic = load_items()
    jobs = [(ic.lol(), lol), (ic.valorant(), valorant), (ic.minecraft(), craft), (ic.dota(), dota),
            (ic.cod(), shooter(guns.COD, icons.COD)), (ic.cs2(), shooter(guns.CS2, icons.CS2)), (ic.delta_force(), shooter(guns.DF, {}))]
    for g, job in jobs:
        if a.only and g.slug not in a.only:
            continue
        job(g)
        have = sum((OUT / g.slug / (i["ext"] + ".webp")).exists() for i in g.items)
        assert have == len(g.items), f"{g.slug}: {len(g.items) - have} items have no picture"
        print(f"{g.slug}: {have} pictures")
    if not a.only:
        by = {}
        for n, who in sorted(glyphs.used.items()):
            by.setdefault(who, []).append(n)
        (HERE / "SYMBOLS.md").write_text("# Symbols used from game-icons.net (CC BY 3.0), by artist\n\nGenerated by gen.py.\n\n"
                                         + "".join(f"- **{w}**: {', '.join(ns)}\n" for w, ns in sorted(by.items())))


if __name__ == "__main__":
    main()
