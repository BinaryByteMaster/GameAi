-- Labeled sample data so the app works before the LoL collector (phase P3) runs.
-- Every row is verification_status = 'sample' and provider = 'sample-fixture';
-- the UI shows a "Sample data" label for these. The collector replaces them.

INSERT INTO games (slug, name, genre, studio, description, support_level, capabilities) VALUES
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

INSERT INTO game_versions (game_id, version, is_current, provider, verification_status)
SELECT id, '14.24-sample', true, 'sample-fixture', 'sample' FROM games WHERE slug = 'league-of-legends'
ON CONFLICT (game_id, version) DO NOTHING;

WITH g AS (SELECT id FROM games WHERE slug = 'league-of-legends'),
     v AS (SELECT gv.id FROM game_versions gv JOIN g ON gv.game_id = g.id WHERE gv.version = '14.24-sample'),
     src(ext, name, cost, tags, stats, effect, builds_from) AS (VALUES
  ('3031', 'Infinity Edge', 3400, ARRAY['Damage','CriticalStrike'], '{"attack_damage": 70, "crit_chance": 0.25}', 'Perfection: increases critical strike damage.', ARRAY['B. F. Sword','Pickaxe','Cloak of Agility']),
  ('6672', 'Kraken Slayer', 3100, ARRAY['Damage','AttackSpeed'], '{"attack_damage": 40, "attack_speed": 0.30, "move_speed_pct": 0.07}', 'Bring It Down: every third attack deals bonus physical damage.', ARRAY['Noonquiver','Recurve Bow']),
  ('6676', 'The Collector', 3200, ARRAY['Damage','Lethality'], '{"attack_damage": 60, "crit_chance": 0.20, "lethality": 18}', 'Death: executes champions below 5% health.', ARRAY['Serrated Dirk','Pickaxe','Cloak of Agility']),
  ('3036', 'Lord Dominik''s Regards', 3000, ARRAY['Damage','ArmorPenetration'], '{"attack_damage": 40, "armor_pen_pct": 0.30, "crit_chance": 0.25}', 'Giant Slayer: bonus damage against higher-health champions.', ARRAY['Last Whisper','Cloak of Agility']),
  ('6333', 'Death''s Dance', 3300, ARRAY['Damage','Armor'], '{"attack_damage": 55, "ability_haste": 15, "armor": 50}', 'Ignore Pain: part of damage taken is delayed.', ARRAY['Pickaxe','Chain Vest','Caulfield''s Warhammer']),
  ('3053', 'Sterak''s Gage', 3000, ARRAY['Health'], '{"health": 400}', 'Lifeline: shield when taking heavy damage.', ARRAY['Giant''s Belt','Jaurim''s Fist']),
  ('3078', 'Trinity Force', 3333, ARRAY['Damage','AttackSpeed','Health'], '{"attack_damage": 36, "attack_speed": 0.30, "health": 300}', 'Spellblade: empowered attack after using an ability.', ARRAY['Sheen','Phage','Stinger']),
  ('3071', 'Black Cleaver', 3000, ARRAY['Damage','Health'], '{"attack_damage": 40, "health": 400, "ability_haste": 20}', 'Carve: physical damage shreds armor.', ARRAY['Phage','Kindlegem']),
  ('3157', 'Zhonya''s Hourglass', 3250, ARRAY['SpellDamage','Armor'], '{"ability_power": 105, "armor": 50}', 'Time Stop: become invulnerable for 2.5 seconds.', ARRAY['Seeker''s Armguard','Fiendish Codex']),
  ('3089', 'Rabadon''s Deathcap', 3600, ARRAY['SpellDamage'], '{"ability_power": 130}', 'Magical Opus: increases ability power.', ARRAY['Needlessly Large Rod','Blasting Wand']),
  ('3135', 'Void Staff', 3000, ARRAY['SpellDamage','MagicPenetration'], '{"ability_power": 95, "magic_pen_pct": 0.40}', 'Dissolve: magic penetration.', ARRAY['Blighting Jewel','Blasting Wand']),
  ('3165', 'Morellonomicon', 2950, ARRAY['SpellDamage','Health'], '{"ability_power": 75, "health": 350}', 'Affliction: magic damage applies Grievous Wounds.', ARRAY['Oblivion Orb','Giant''s Belt'])
), items AS (
  INSERT INTO game_items (game_id, external_id, provider)
  SELECT g.id, src.ext, 'sample-fixture' FROM g, src
  ON CONFLICT (game_id, provider, external_id) DO UPDATE SET provider = EXCLUDED.provider
  RETURNING id, external_id
)
INSERT INTO item_versions (item_id, game_version_id, name, cost, tags, stats, effects, builds_from, provider, patch, verification_status)
SELECT items.id, v.id, src.name, src.cost, src.tags, src.stats::jsonb,
       jsonb_build_array(jsonb_build_object('text', src.effect)), src.builds_from, 'sample-fixture', '14.24-sample', 'sample'
FROM items JOIN src ON src.ext = items.external_id, v
ON CONFLICT (item_id, game_version_id) DO NOTHING;

WITH g AS (SELECT id FROM games WHERE slug = 'league-of-legends'),
     v AS (SELECT gv.id FROM game_versions gv JOIN g ON gv.game_id = g.id WHERE gv.version = '14.24-sample'),
     src(ext, name, title, roles, stats) AS (VALUES
  ('Ahri', 'Ahri', 'the Nine-Tailed Fox', ARRAY['Mage','Assassin'], '{"hp": 590, "armor": 21, "attack_damage": 53, "move_speed": 330}'),
  ('Jinx', 'Jinx', 'the Loose Cannon', ARRAY['Marksman'], '{"hp": 630, "armor": 26, "attack_damage": 59, "move_speed": 325}'),
  ('Garen', 'Garen', 'the Might of Demacia', ARRAY['Fighter','Tank'], '{"hp": 690, "armor": 38, "attack_damage": 69, "move_speed": 340}'),
  ('Lux', 'Lux', 'the Lady of Luminosity', ARRAY['Mage','Support'], '{"hp": 580, "armor": 21, "attack_damage": 54, "move_speed": 330}')
), chars AS (
  INSERT INTO characters (game_id, external_id, provider)
  SELECT g.id, src.ext, 'sample-fixture' FROM g, src
  ON CONFLICT (game_id, provider, external_id) DO UPDATE SET provider = EXCLUDED.provider
  RETURNING id, external_id
)
INSERT INTO character_versions (character_id, game_version_id, name, title, roles, stats, provider, patch, verification_status)
SELECT chars.id, v.id, src.name, src.title, src.roles, src.stats::jsonb, 'sample-fixture', '14.24-sample', 'sample'
FROM chars JOIN src ON src.ext = chars.external_id, v
ON CONFLICT (character_id, game_version_id) DO NOTHING;

INSERT INTO guides (game_id, title, summary, patch, provider, verification_status)
SELECT g.id, s.title, s.summary, '14.24-sample', 'sample-fixture', 'sample'
FROM games g, (VALUES
  ('Itemization basics', 'How item stats, gold efficiency and build paths fit together. Sample guide.'),
  ('Reading patch notes for build changes', 'What to look for when items or champions change. Sample guide.')
) AS s(title, summary)
WHERE g.slug = 'league-of-legends'
  AND NOT EXISTS (SELECT 1 FROM guides x WHERE x.game_id = g.id AND x.title = s.title);
