"""Generates backend/migrations/0008_item_categories.sql from lol.jsonl and
other_games.py. Run: python3 tools/item-categories/gen.py"""
import json
import pathlib
import re

import other_games as og

HERE = pathlib.Path(__file__).parent
OUT = HERE.parent.parent / "backend" / "migrations" / "0008_item_categories.sql"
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


def simple(slug_, provider, rows, url):
    g = Game(slug_, provider)
    for cname, names in rows:
        c = g.cat("Items", cname, url)
        for n in split(names):
            g.item(c, n, url)
    return g


def cod():
    g = Game("call-of-duty", "callofduty-com")
    for sec, cname, names in og.COD:
        c = g.cat(sec, cname, og.COD_URL)
        for n in split(names):
            g.item(c, n, og.COD_URL)
    return g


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


HEADER = """-- Item categories, and item reference data for every game in the catalog.
-- GENERATED by tools/item-categories/gen.py: edit the data files there and re-run it.
-- Names, costs and stats come from the public wiki pages in source_url (facts only, no
-- copied text or images). They are community data, so verification_status = 'unverified'.
-- Each game gets a '""" + VERSION + """' snapshot version that becomes its current version;
-- older versions (e.g. the labeled sample patch) stay in the database for existing builds.

CREATE TABLE IF NOT EXISTS item_categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  game_id     uuid NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  section     text NOT NULL,
  name        text NOT NULL,
  position    integer NOT NULL DEFAULT 0,
  source_url  text,
  UNIQUE (game_id, section, name)
);
ALTER TABLE item_versions ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES item_categories(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS item_versions_category ON item_versions (category_id);
CREATE INDEX IF NOT EXISTS item_categories_game ON item_categories (game_id, position);

ALTER TABLE item_categories ENABLE ROW LEVEL SECURITY;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    DROP POLICY IF EXISTS public_read ON item_categories;
    CREATE POLICY public_read ON item_categories FOR SELECT USING (true);
  END IF;
END $$;
"""

# The catalog rows live in 0003_sample_seed.sql, which a database without samples
# skips; make sure each game exists (same values) before adding its items.
GAMES = """INSERT INTO games (slug, name, genre, studio, description, support_level, capabilities) VALUES
  ('league-of-legends', 'League of Legends', 'MOBA', 'Riot Games',
   'A competitive 5v5 MOBA with a diverse roster of champions, deep strategy and an ever-changing meta.',
   'partial', '{"items": true, "characters": true, "builds": true, "guides": true, "optimizer": false, "simulator": false, "analytics": false}'),
  ('minecraft', 'Minecraft', 'Sandbox', 'Mojang Studios',
   'A creative sandbox for building, exploring and automating. Private-world lab planned.',
   'planned', '{"blueprints": false}'),
  ('valorant', 'Valorant', 'Tactical FPS', 'Riot Games', 'A 5v5 tactical shooter with agents and abilities.', 'planned', '{}'),
  ('dota-2', 'Dota 2', 'MOBA', 'Valve', 'A strategic MOBA with a massive hero pool.', 'planned', '{}'),
  ('factorio', 'Factorio', 'Automation', 'Wube Software', 'Build and scale automated factories.', 'planned', '{}'),
  ('satisfactory', 'Satisfactory', 'Automation', 'Coffee Stain Studios', 'A first-person factory builder.', 'planned', '{}')
ON CONFLICT (slug) DO NOTHING;
"""


def main():
    games = [lol(), minecraft(), dota(), valorant(),
             simple("factorio", "factorio-wiki", og.FACTORIO, og.FACTORIO_URL),
             simple("satisfactory", "satisfactory-wiki", og.SATISFACTORY, og.SATISFACTORY_URL), cod()]
    OUT.write_text(HEADER + "\n" + GAMES + "\n" + "\n\n".join(emit(g) for g in games) + "\n")
    for g in games:
        print(f"{g.slug}: {len(g.cats)} categories, {len(g.items)} items")


if __name__ == "__main__":
    main()
