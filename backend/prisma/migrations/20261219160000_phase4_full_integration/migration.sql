-- Phase 4 additive migration: align PostgreSQL schema with full frontend domain fields.
-- Strictly non-destructive (no drops, no deletes, safe defaults for existing rows).

ALTER TABLE "events"
  ADD COLUMN IF NOT EXISTS "couple_title" TEXT,
  ADD COLUMN IF NOT EXISTS "event_type" TEXT,
  ADD COLUMN IF NOT EXISTS "start_time" TEXT,
  ADD COLUMN IF NOT EXISTS "weights" JSONB,
  ADD COLUMN IF NOT EXISTS "venue_features" JSONB;

ALTER TABLE "family_groups"
  ADD COLUMN IF NOT EXISTS "side" TEXT NOT NULL DEFAULT 'Mutual',
  ADD COLUMN IF NOT EXISTS "prioritize_together" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "allow_adjacent_split" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "guests"
  ADD COLUMN IF NOT EXISTS "invitation_code" TEXT,
  ADD COLUMN IF NOT EXISTS "email" TEXT,
  ADD COLUMN IF NOT EXISTS "age_category" TEXT NOT NULL DEFAULT 'Adult',
  ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'Bride Family',
  ADD COLUMN IF NOT EXISTS "is_vip" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "preferred_companion_ids" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "checked_in" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "checked_in_at" TIMESTAMPTZ(6);

CREATE INDEX IF NOT EXISTS "guests_event_id_invitation_code_idx"
  ON "guests"("event_id", "invitation_code");

ALTER TABLE "venue_tables"
  ADD COLUMN IF NOT EXISTS "name" TEXT,
  ADD COLUMN IF NOT EXISTS "is_vip_preferred" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "locked" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "seating_constraints"
  ADD COLUMN IF NOT EXISTS "reason" TEXT;

ALTER TABLE "seating_assignments"
  ADD COLUMN IF NOT EXISTS "seat_number" INTEGER,
  ADD COLUMN IF NOT EXISTS "locked" BOOLEAN NOT NULL DEFAULT false;
