-- Safe additive unique index on (event_id, invitation_code).
-- PostgreSQL allows multiple NULL values in a unique index, so existing rows without codes are unaffected.
DROP INDEX IF EXISTS "guests_event_id_invitation_code_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "guests_event_id_invitation_code_key"
  ON "guests"("event_id", "invitation_code");
