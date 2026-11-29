-- How a companion's voice was chosen, so profile saves stop replacing it.
--   designed: made by ElevenLabs Voice Design from the profile (redesigned only when the profile inputs change)
--   picked:   the user chose it from previews in Settings (never replaced automatically)
--   preset:   a stock voice from the region/age list
ALTER TABLE partners ADD COLUMN IF NOT EXISTS voice_id text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS voice_source text;
ALTER TABLE partners ADD COLUMN IF NOT EXISTS voice_fingerprint text;
