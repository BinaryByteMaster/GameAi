-- The site now covers League of Legends, Valorant and Minecraft only (Kat's ask, Dec 2026).
-- Remove Dota 2, Counter-Strike 2, Call of Duty and Delta Force with their item data,
-- versions, categories, characters and guides (CASCADE). Posts and chats about them stay,
-- as general (no game).
-- Players' builds are never deleted here: a game that still has builds is left in place,
-- to be removed by a later migration once those builds have been dealt with.
-- (0015 is taken by the post downloads change.)
CREATE TEMP TABLE removed_games ON COMMIT DROP AS
  SELECT g.id FROM games g
  WHERE g.slug IN ('dota-2', 'counter-strike-2', 'call-of-duty', 'delta-force')
    AND NOT EXISTS (SELECT 1 FROM builds b WHERE b.game_id = g.id);
UPDATE posts SET game_id = NULL WHERE game_id IN (SELECT id FROM removed_games);
UPDATE chat_sessions SET game_id = NULL WHERE game_id IN (SELECT id FROM removed_games);
DELETE FROM games WHERE id IN (SELECT id FROM removed_games);
