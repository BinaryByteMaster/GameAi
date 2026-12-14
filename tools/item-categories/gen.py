"""Generates item-data migrations from lol.jsonl and other_games.py.
Run: python3 tools/item-categories/gen.py

Applied migrations are never rewritten, so this writes only the newest one,
backend/migrations/0014_swap_in_cs2_delta_force.sql (Counter-Strike 2 and
Delta Force). 0008_item_categories.sql came from an earlier run and is frozen;
to refresh another game's data, add a new migration that calls emit() for it."""
import json
import pathlib
import re

import other_games as og

HERE = pathlib.Path(__file__).parent
OUT = HERE.parent.parent / "backend" / "migrations" / "0014_swap_in_cs2_delta_force.sql"
VERSION = "wiki-2026-12"  # one snapshot version per game, collected Dec 2026

LOL_URL = "https://leagueoflegends.fandom.com/wiki/Item_(League_of_Legends)"
# index in lol.jsonl -> (section, category, position)
LOL_CATS = {
    0: ("Shop items", "Starter", 1), 1: ("Shop items", "Potions & consumables", 2), 2: ("Shop items", "Trinkets", 3),
    4: ("Shop items", "Boots", 4), 5: ("Shop items", "Basic", 5), 6: ("Shop items", "Epic", 6),
    7: ("Shop items", "Legendary", 7), 3: ("Special items", "Distributed", 8), 8: ("Special items", "Champion exclusive", 9),
}
# Wiki stat keys -> our stat keys. *_pct values are stored as fractions (25 -> 0.25).
LOL_STATS = {
    "ad": "attack_damage", "ap": "ability_power", "hp": "health", "armor": "armor", "mr": "magic_resist",
    "ah": "ability_haste", "as": "attack_speed_pct", "crit": "crit_chance_pct", "critdamage": "crit_damage_pct",
    "ms": "move_speed_pct", "msflat": "move_speed", "lifesteal": "life_steal_pct", "lethality": "lethality",
    "mpen": "magic_pen_pct", "mpenflat": "magic_pen", "armpen": "armor_pen_pct", "mana": "mana",
    "hp5": "base_health_regen_pct", "hp5flat": "health_regen", "mp5": "base_mana_regen_pct",
    "hsp": "heal_shield_power_pct", "tenacity": "tenacity_pct", "gp10": "gold_per_10s",
}


def q(s):
    return "NULL" if s is None else "'" + str(s).replace("'", "''") + "'"


def arr(xs):
    return "ARRAY[" + ",".join(q(x) for x in xs) + "]::text[]" if xs else "'{}'::text[]"


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def split(s, sep=","):
    return [x.strip() for x in s.split(sep) if x.strip()]


class Game:
    def __init__(self, slug_, provider):
        self.slug, self.provider = slug_, provider
        self.cats, self.items, self.seen = [], [], set()

    def cat(self, section, name, url):
        self.cats.append((section, name, len(self.cats) + 1, url))
        return (section, name)

    def item(self, cat, name, url, ext=None, cost=None, tags=(), stats=None, effects=(), builds_from=()):
        key = (cat[0], name.lower())
        if key in self.seen:  # same name twice in one section: keep the first
            return
        self.seen.add(key)
        self.items.append(dict(cat=cat, name=name, url=url, ext=ext or slug(cat[0]) + "/" + slug(name), cost=cost,
                               tags=list(tags), stats=stats or {}, effects=list(effects), builds_from=list(builds_from)))


def lol():
    g = Game("league-of-legends", "lol-fandom-wiki")
    cats = {}
    for idx, (sec, name, _) in sorted(LOL_CATS.items(), key=lambda kv: kv[1][2]):
        cats[idx] = g.cat(sec, name, LOL_URL)
    for line in (HERE / "lol.jsonl").read_text().splitlines():
        c, name, ext, cost, stats, recipe, effs, tags = json.loads(line)
        st = {}
        for k, v in stats.items():
            key = LOL_STATS[k]
            st[key] = round(v / 100, 4) if key.endswith("_pct") else v
        g.item(cats[c], name, LOL_URL, ext=str(ext), cost=cost, tags=tags, stats=st,
               effects=[{"text": e} for e in dict.fromkeys(effs)], builds_from=recipe)
    return g


def minecraft():
    g = Game("minecraft", "minecraft-wiki")
    for sec, rows, url in (("Blocks", og.MINECRAFT_BLOCKS, og.MINECRAFT_BLOCK_URL), ("Items", og.MINECRAFT_ITEMS, og.MINECRAFT_ITEM_URL)):
        for cname, names in rows:
            c = g.cat(sec, cname, url)
            for n in split(names):
                g.item(c, n, url, tags=[sec[:-1]])
    return g


def costed(g, c, names, url, sep):
    for part in split(names, sep):
        n, _, cost = part.partition("=")
        g.item(c, n.strip(), url, cost=int(cost) if cost.strip() else None)


def dota():
    g = Game("dota-2", "dota2-fandom-wiki")
    for sec, cname, names in og.DOTA:
        costed(g, g.cat(sec, cname, og.DOTA_URL), names, og.DOTA_URL, ";")
    return g


def valorant():
    g = Game("valorant", "valorant-fandom-wiki")
    for sec, cname, names, url in og.VALORANT:
        costed(g, g.cat(sec, cname, url), names, url, ";")
    return g


def cod():
    g = Game("call-of-duty", "callofduty-com")
    for sec, cname, names in og.COD:
        c = g.cat(sec, cname, og.COD_URL)
        for n in split(names):
            g.item(c, n, og.COD_URL)
    return g


def cs2():
    g = Game("counter-strike-2", "cs2-guide")
    for sec, cname, rows in og.CS2:
        c = g.cat(sec, cname, og.CS2_URL)
        for part in split(rows, ";"):
            n, cost, sides = part.split("=")
            g.item(c, n.strip(), og.CS2_URL, cost=int(cost), tags=split(sides))
    return g


def delta_force():
    g = Game("delta-force", "deltaforce-guide")
    for sec, cname, names in og.DELTA_FORCE:
        c = g.cat(sec, cname, og.DELTA_FORCE_URL)
        for n in split(names):
            g.item(c, n, og.DELTA_FORCE_URL)
    return g


def operators():
    """Delta Force operators as characters of the new snapshot, gadgets as abilities."""
    url, prov = og.DELTA_FORCE_OPERATORS_URL, "deltaforce-guide"
    rows, abil = [], []
    for name, cls, *gadgets in og.DELTA_FORCE_OPERATORS:
        plain = [x for x in gadgets if not x.startswith("trait:")]
        rows.append(f"({q(slug(name))}, {q(name)}, {q('Gadgets: ' + ', '.join(plain))}, {arr([cls])})")
        n = 0
        for x in gadgets:
            if x.startswith("trait:"):
                abil.append(f"({q(slug(name))}, 'trait', {q(x[6:])})")
            else:
                n += 1
                abil.append(f"({q(slug(name))}, {q('gadget' + str(n))}, {q(x)})")
    return f"""-- delta-force: {len(rows)} operators
WITH g AS (SELECT id FROM games WHERE slug = 'delta-force'),
     v AS (SELECT gv.id FROM game_versions gv JOIN g ON gv.game_id = g.id WHERE gv.version = '{VERSION}'),
     src(ext, name, title, roles) AS (VALUES
  {",\n  ".join(rows)}
), chars AS (
  INSERT INTO characters (game_id, external_id, provider)
  SELECT g.id, src.ext, {q(prov)} FROM g, src
  ON CONFLICT (game_id, provider, external_id) DO UPDATE SET provider = EXCLUDED.provider
  RETURNING id, external_id
)
INSERT INTO character_versions (character_id, game_version_id, name, title, roles, source_url, provider, patch, verification_status)
SELECT chars.id, v.id, src.name, src.title, src.roles, {q(url)}, {q(prov)}, '{VERSION}', 'unverified'
FROM chars JOIN src ON src.ext = chars.external_id, v
ON CONFLICT (character_id, game_version_id) DO NOTHING;
INSERT INTO abilities (character_version_id, slot, name)
SELECT cv.id, a.slot, a.name
FROM (VALUES
  {",\n  ".join(abil)}
) AS a(ext, slot, name)
JOIN characters c ON c.external_id = a.ext AND c.provider = {q(prov)}
  AND c.game_id = (SELECT id FROM games WHERE slug = 'delta-force')
JOIN character_versions cv ON cv.character_id = c.id
JOIN game_versions gv ON gv.id = cv.game_version_id AND gv.version = '{VERSION}'
ON CONFLICT (character_version_id, slot) DO NOTHING;
UPDATE games SET capabilities = capabilities || '{{"characters": true}}'::jsonb WHERE slug = 'delta-force';"""


def emit(g):
    out = [f"-- {g.slug}: {len(g.cats)} categories, {len(g.items)} items"]
    out.append(f"""INSERT INTO game_versions (game_id, version, is_current, provider, verification_status)
SELECT id, '{VERSION}', false, {q(g.provider)}, 'unverified' FROM games WHERE slug = {q(g.slug)}
ON CONFLICT (game_id, version) DO NOTHING;
-- Characters are not part of this snapshot: carry the current ones forward unchanged
-- (same provenance labels) so the Characters page and build checks keep working.
INSERT INTO character_versions (character_id, game_version_id, name, title, roles, stats, source_url, provider, patch,
  collected_at, verification_status)
SELECT cv.character_id, nv.id, cv.name, cv.title, cv.roles, cv.stats, cv.source_url, cv.provider, cv.patch,
  cv.collected_at, cv.verification_status
FROM character_versions cv
JOIN game_versions ov ON ov.id = cv.game_version_id AND ov.is_current AND ov.version <> '{VERSION}'
JOIN game_versions nv ON nv.game_id = ov.game_id AND nv.version = '{VERSION}'
WHERE ov.game_id = (SELECT id FROM games WHERE slug = {q(g.slug)})
ON CONFLICT (character_id, game_version_id) DO NOTHING;
INSERT INTO abilities (character_version_id, slot, name, description, data)
SELECT ncv.id, a.slot, a.name, a.description, a.data
FROM abilities a
JOIN character_versions ocv ON ocv.id = a.character_version_id
JOIN game_versions ov ON ov.id = ocv.game_version_id AND ov.is_current AND ov.version <> '{VERSION}'
JOIN game_versions nv ON nv.game_id = ov.game_id AND nv.version = '{VERSION}'
JOIN character_versions ncv ON ncv.character_id = ocv.character_id AND ncv.game_version_id = nv.id
WHERE ov.game_id = (SELECT id FROM games WHERE slug = {q(g.slug)})
ON CONFLICT (character_version_id, slot) DO NOTHING;
UPDATE game_versions SET is_current = false WHERE is_current AND version <> '{VERSION}'
  AND game_id = (SELECT id FROM games WHERE slug = {q(g.slug)});
UPDATE game_versions SET is_current = true WHERE version = '{VERSION}'
  AND game_id = (SELECT id FROM games WHERE slug = {q(g.slug)});
UPDATE games SET capabilities = capabilities || '{{"items": true}}'::jsonb WHERE slug = {q(g.slug)};""")
    rows = ",\n  ".join(f"({q(s)}, {q(n)}, {p}, {q(u)})" for s, n, p, u in g.cats)
    out.append(f"""INSERT INTO item_categories (game_id, section, name, position, source_url)
SELECT g.id, c.section, c.name, c.position, c.url FROM games g, (VALUES
  {rows}
) AS c(section, name, position, url) WHERE g.slug = {q(g.slug)}
ON CONFLICT (game_id, section, name) DO UPDATE SET position = EXCLUDED.position, source_url = EXCLUDED.source_url;""")
    rows = ",\n  ".join(
        f"({q(i['ext'])}, {q(i['cat'][0])}, {q(i['cat'][1])}, {q(i['name'])}, {i['cost'] if i['cost'] is not None else 'NULL::int'}, "
        f"{arr(i['tags'])}, {q(json.dumps(i['stats']))}, {q(json.dumps(i['effects']))}, {arr(i['builds_from'])}, {q(i['url'])})"
        for i in g.items)
    out.append(f"""WITH g AS (SELECT id FROM games WHERE slug = {q(g.slug)}),
     v AS (SELECT gv.id FROM game_versions gv JOIN g ON gv.game_id = g.id WHERE gv.version = '{VERSION}'),
     src(ext, section, category, name, cost, tags, stats, effects, builds_from, url) AS (VALUES
  {rows}
), items AS (
  INSERT INTO game_items (game_id, external_id, provider)
  SELECT g.id, src.ext, {q(g.provider)} FROM g, src
  ON CONFLICT (game_id, provider, external_id) DO UPDATE SET provider = EXCLUDED.provider
  RETURNING id, external_id
)
INSERT INTO item_versions (item_id, game_version_id, category_id, name, cost, tags, stats, effects, builds_from,
  source_url, provider, patch, verification_status)
SELECT items.id, v.id, ic.id, src.name, src.cost, src.tags, src.stats::jsonb, src.effects::jsonb, src.builds_from,
  src.url, {q(g.provider)}, '{VERSION}', 'unverified'
FROM items JOIN src ON src.ext = items.external_id CROSS JOIN v
JOIN item_categories ic ON ic.game_id = (SELECT id FROM g) AND ic.section = src.section AND ic.name = src.category
ON CONFLICT (item_id, game_version_id) DO UPDATE SET category_id = EXCLUDED.category_id, name = EXCLUDED.name,
  cost = EXCLUDED.cost, tags = EXCLUDED.tags, stats = EXCLUDED.stats, effects = EXCLUDED.effects,
  builds_from = EXCLUDED.builds_from, source_url = EXCLUDED.source_url;""")
    return "\n".join(out)


HEADER = """-- Swap two games in the catalog (Kat's ask, Dec 2026):
--   Factorio     -> Counter-Strike 2
--   Satisfactory -> Delta Force
-- GENERATED by tools/item-categories/gen.py: edit the data files there and re-run it.
-- Names and prices come from the public pages in source_url (facts only, no copied
-- text or images), so verification_status = 'unverified'.

-- 1. Remove Factorio and Satisfactory. Their factory setups can't become shooter
--    loadouts, so builds made for them are deleted (with their versions, items, saves
--    and photo rows). Posts and chats about them stay, as general (no game).
--    Item data, versions, categories, characters and guides go with the game (CASCADE).
DELETE FROM builds WHERE game_id IN (SELECT id FROM games WHERE slug IN ('factorio', 'satisfactory'));
UPDATE posts SET game_id = NULL WHERE game_id IN (SELECT id FROM games WHERE slug IN ('factorio', 'satisfactory'));
UPDATE chat_sessions SET game_id = NULL WHERE game_id IN (SELECT id FROM games WHERE slug IN ('factorio', 'satisfactory'));
DELETE FROM games WHERE slug IN ('factorio', 'satisfactory');

-- 2. Add the new games. Both can hold builds (loadouts) and have item data.
INSERT INTO games (slug, name, genre, studio, description, support_level, capabilities) VALUES
  ('counter-strike-2', 'Counter-Strike 2', 'Tactical FPS', 'Valve',
   'A 5v5 tactical shooter where each round''s money buys your weapons, armor and grenades.',
   'planned', '{"builds": true}'),
  ('delta-force', 'Delta Force', 'Tactical FPS', 'TiMi Studio Group',
   'A team shooter with large-scale Warfare battles, extraction Operations and class-based operators.',
   'planned', '{"builds": true}')
ON CONFLICT (slug) DO NOTHING;
"""


def main():
    games = [cs2(), delta_force()]
    OUT.write_text(HEADER + "\n" + "\n\n".join(emit(g) for g in games) + "\n\n" + operators() + "\n")
    for g in games:
        print(f"{g.slug}: {len(g.cats)} categories, {len(g.items)} items")
    print(f"delta-force: {len(og.DELTA_FORCE_OPERATORS)} operators")


if __name__ == "__main__":
    main()
