-- Call of Duty joins the catalog as a planned game (no data or tools yet).
INSERT INTO games (slug, name, genre, studio, description, support_level, capabilities) VALUES
  ('call-of-duty', 'Call of Duty', 'FPS', 'Activision',
   'A fast-paced shooter franchise with a wide range of weapons, attachments and loadout customization.',
   'planned', '{}')
ON CONFLICT (slug) DO NOTHING;
