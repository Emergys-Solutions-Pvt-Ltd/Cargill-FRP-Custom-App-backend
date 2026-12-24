-- Sign-out (POST /auth/logout): access tokens the user has signed out with, refused until they
-- expire. Shape: { "<token id>": <expiry, Unix seconds> }. The API adds and prunes the entries.
-- Safe to run before or after the API release: without the column everything works except sign-out,
-- which fails with a 500.
-- Runs on the local Docker database only; the data team owns the gold schema, so hand this file to
-- them for the shared environments (see docs/mapping-gaps.md).
ALTER TABLE gold.tbl_app_user
  ADD COLUMN IF NOT EXISTS col_revoked_tokens jsonb NOT NULL DEFAULT '{}'::jsonb;
