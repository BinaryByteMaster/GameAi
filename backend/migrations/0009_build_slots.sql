-- Builds for every game. A build's items now belong to a slot of the game's
-- build template (backend/internal/store/buildtemplates.go), such as a
-- League "core" item, a Valorant "primary" weapon or Factorio "machines",
-- and can record a quantity (a count, or items per minute).
-- Rows saved before this have slot NULL: the API reads them as the game's
-- default slot, so existing League builds keep working unchanged.

ALTER TABLE build_items ADD COLUMN IF NOT EXISTS slot text CHECK (slot IS NULL OR char_length(slot) BETWEEN 1 AND 40);
ALTER TABLE build_items ADD COLUMN IF NOT EXISTS quantity numeric(12, 2) CHECK (quantity IS NULL OR (quantity > 0 AND quantity <= 1000000));

-- Factory setups and material lists hold more than 21 entries.
ALTER TABLE build_items DROP CONSTRAINT IF EXISTS build_items_position_check;
ALTER TABLE build_items ADD CONSTRAINT build_items_position_check CHECK (position BETWEEN 0 AND 99);

-- Every game in the catalog can now hold builds.
UPDATE games SET capabilities = capabilities || '{"builds": true}'::jsonb
WHERE slug IN ('league-of-legends', 'minecraft', 'dota-2', 'valorant', 'factorio', 'satisfactory', 'call-of-duty');
