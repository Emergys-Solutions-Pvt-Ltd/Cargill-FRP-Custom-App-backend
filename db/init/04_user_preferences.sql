-- Language each user last picked in the app (EN/ES). The app restores it at sign-in, so it
-- survives session expiry (standup decision, Dec 2026). NULL until the user picks one; the
-- frontend then uses its default.
-- Runs on the local Docker database only; the data team owns the gold schema, so hand this file to
-- them for the shared environments (see docs/mapping-gaps.md).
ALTER TABLE gold.tbl_app_user
  ADD COLUMN IF NOT EXISTS col_preferred_language varchar(2)
  CONSTRAINT chk_app_user_preferred_language CHECK (col_preferred_language IN ('en', 'es'));
