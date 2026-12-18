-- CreateEnum
CREATE TYPE "EventStatus" AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EventRole" AS ENUM ('ADMIN', 'HOST', 'STAFF');

-- CreateEnum
CREATE TYPE "RsvpStatus" AS ENUM ('CONFIRMED', 'PENDING', 'DECLINED');

-- CreateEnum
CREATE TYPE "TableZone" AS ENUM ('WARM', 'NEUTRAL', 'COLD');

-- CreateEnum
CREATE TYPE "ConstraintType" AS ENUM ('TOGETHER', 'SEPARATE');

-- CreateEnum
CREATE TYPE "SeatingPlanStatus" AS ENUM ('DRAFT', 'APPROVED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "OptimizationJobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED', 'INFEASIBLE', 'STALE');

-- CreateEnum
CREATE TYPE "OptimizationJobType" AS ENUM ('INITIAL', 'REOPTIMIZATION');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "cognito_sub" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "events" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "wedding_date" TIMESTAMPTZ(6) NOT NULL,
    "venue_name" TEXT NOT NULL,
    "venue_address" TEXT,
    "venue_capacity" INTEGER NOT NULL,
    "created_by" UUID NOT NULL,
    "status" "EventStatus" NOT NULL DEFAULT 'DRAFT',
    "seating_input_version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "event_members" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "EventRole" NOT NULL,
    "joined_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "event_members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "join_codes" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "role" "EventRole" NOT NULL,
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "join_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_groups" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "family_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "guests" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "family_group_id" UUID,
    "full_name" TEXT NOT NULL,
    "phone" TEXT,
    "is_elderly" BOOLEAN NOT NULL DEFAULT false,
    "requires_accessibility" BOOLEAN NOT NULL DEFAULT false,
    "requires_draught_free_seat" BOOLEAN NOT NULL DEFAULT false,
    "rsvp_status" "RsvpStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "guests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venue_tables" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "table_number" INTEGER NOT NULL,
    "capacity" INTEGER NOT NULL,
    "zone" "TableZone" NOT NULL DEFAULT 'NEUTRAL',
    "is_accessible" BOOLEAN NOT NULL DEFAULT false,
    "accessible_seat_capacity" INTEGER NOT NULL DEFAULT 0,
    "near_draught" BOOLEAN NOT NULL DEFAULT false,
    "position_x" DOUBLE PRECISION,
    "position_y" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venue_tables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seating_constraints" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "guest_a_id" UUID NOT NULL,
    "guest_b_id" UUID NOT NULL,
    "constraint_type" "ConstraintType" NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seating_constraints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seating_plans" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" "SeatingPlanStatus" NOT NULL DEFAULT 'DRAFT',
    "score" DOUBLE PRECISION,
    "previous_plan_id" UUID,
    "input_version" INTEGER NOT NULL,
    "created_by" UUID NOT NULL,
    "approved_by" UUID,
    "approved_at" TIMESTAMPTZ(6),
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seating_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "seating_assignments" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "guest_id" UUID NOT NULL,
    "table_id" UUID NOT NULL,
    "assignment_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "seating_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "optimization_jobs" (
    "id" UUID NOT NULL,
    "event_id" UUID NOT NULL,
    "requested_by" UUID NOT NULL,
    "status" "OptimizationJobStatus" NOT NULL DEFAULT 'QUEUED',
    "job_type" "OptimizationJobType" NOT NULL,
    "input_version" INTEGER NOT NULL,
    "input_snapshot" JSONB NOT NULL,
    "result_plan_id" UUID,
    "error_details" JSONB,
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "optimization_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_cognito_sub_key" ON "users"("cognito_sub");

-- CreateIndex
CREATE INDEX "events_created_by_idx" ON "events"("created_by");

-- CreateIndex
CREATE INDEX "event_members_user_id_idx" ON "event_members"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "event_members_event_id_user_id_key" ON "event_members"("event_id", "user_id");

-- CreateIndex
CREATE INDEX "join_codes_event_id_is_active_expires_at_idx" ON "join_codes"("event_id", "is_active", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "join_codes_event_id_code_hash_key" ON "join_codes"("event_id", "code_hash");

-- CreateIndex
CREATE INDEX "family_groups_event_id_idx" ON "family_groups"("event_id");

-- CreateIndex
CREATE UNIQUE INDEX "family_groups_event_id_id_key" ON "family_groups"("event_id", "id");

-- CreateIndex
CREATE INDEX "guests_event_id_rsvp_status_idx" ON "guests"("event_id", "rsvp_status");

-- CreateIndex
CREATE INDEX "guests_event_id_family_group_id_idx" ON "guests"("event_id", "family_group_id");

-- CreateIndex
CREATE UNIQUE INDEX "guests_event_id_id_key" ON "guests"("event_id", "id");

-- CreateIndex
CREATE INDEX "venue_tables_event_id_zone_idx" ON "venue_tables"("event_id", "zone");

-- CreateIndex
CREATE UNIQUE INDEX "venue_tables_event_id_table_number_key" ON "venue_tables"("event_id", "table_number");

-- CreateIndex
CREATE UNIQUE INDEX "venue_tables_event_id_id_key" ON "venue_tables"("event_id", "id");

-- CreateIndex
CREATE INDEX "seating_constraints_event_id_guest_a_id_idx" ON "seating_constraints"("event_id", "guest_a_id");

-- CreateIndex
CREATE INDEX "seating_constraints_event_id_guest_b_id_idx" ON "seating_constraints"("event_id", "guest_b_id");

-- CreateIndex
CREATE UNIQUE INDEX "seating_constraints_event_id_id_key" ON "seating_constraints"("event_id", "id");

-- CreateIndex
CREATE INDEX "seating_plans_event_id_status_created_at_idx" ON "seating_plans"("event_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "seating_plans_event_id_id_key" ON "seating_plans"("event_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "seating_plans_event_id_version_key" ON "seating_plans"("event_id", "version");

-- CreateIndex
CREATE INDEX "seating_assignments_event_id_table_id_idx" ON "seating_assignments"("event_id", "table_id");

-- CreateIndex
CREATE UNIQUE INDEX "seating_assignments_plan_id_guest_id_key" ON "seating_assignments"("plan_id", "guest_id");

-- CreateIndex
CREATE INDEX "optimization_jobs_event_id_status_created_at_idx" ON "optimization_jobs"("event_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "optimization_jobs_requested_by_idx" ON "optimization_jobs"("requested_by");

-- AddForeignKey
ALTER TABLE "events" ADD CONSTRAINT "events_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_members" ADD CONSTRAINT "event_members_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "event_members" ADD CONSTRAINT "event_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "join_codes" ADD CONSTRAINT "join_codes_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_groups" ADD CONSTRAINT "family_groups_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guests" ADD CONSTRAINT "guests_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "guests" ADD CONSTRAINT "guests_event_id_family_group_id_fkey" FOREIGN KEY ("event_id", "family_group_id") REFERENCES "family_groups"("event_id", "id") ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_tables" ADD CONSTRAINT "venue_tables_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_constraints" ADD CONSTRAINT "seating_constraints_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_constraints" ADD CONSTRAINT "seating_constraints_event_id_guest_a_id_fkey" FOREIGN KEY ("event_id", "guest_a_id") REFERENCES "guests"("event_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_constraints" ADD CONSTRAINT "seating_constraints_event_id_guest_b_id_fkey" FOREIGN KEY ("event_id", "guest_b_id") REFERENCES "guests"("event_id", "id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_plans" ADD CONSTRAINT "seating_plans_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_plans" ADD CONSTRAINT "seating_plans_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_plans" ADD CONSTRAINT "seating_plans_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_plans" ADD CONSTRAINT "seating_plans_event_id_previous_plan_id_fkey" FOREIGN KEY ("event_id", "previous_plan_id") REFERENCES "seating_plans"("event_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_assignments" ADD CONSTRAINT "seating_assignments_event_id_plan_id_fkey" FOREIGN KEY ("event_id", "plan_id") REFERENCES "seating_plans"("event_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_assignments" ADD CONSTRAINT "seating_assignments_event_id_guest_id_fkey" FOREIGN KEY ("event_id", "guest_id") REFERENCES "guests"("event_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "seating_assignments" ADD CONSTRAINT "seating_assignments_event_id_table_id_fkey" FOREIGN KEY ("event_id", "table_id") REFERENCES "venue_tables"("event_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "optimization_jobs" ADD CONSTRAINT "optimization_jobs_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "optimization_jobs" ADD CONSTRAINT "optimization_jobs_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "optimization_jobs" ADD CONSTRAINT "optimization_jobs_event_id_result_plan_id_fkey" FOREIGN KEY ("event_id", "result_plan_id") REFERENCES "seating_plans"("event_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Prisma does not support PostgreSQL check constraints or expression indexes in the schema.
ALTER TABLE "events"
    ADD CONSTRAINT "events_venue_capacity_positive" CHECK ("venue_capacity" > 0),
    ADD CONSTRAINT "events_seating_input_version_positive" CHECK ("seating_input_version" > 0);

ALTER TABLE "join_codes"
    ADD CONSTRAINT "join_codes_role_host_or_staff" CHECK ("role" IN ('HOST', 'STAFF'));

ALTER TABLE "venue_tables"
    ADD CONSTRAINT "venue_tables_table_number_positive" CHECK ("table_number" > 0),
    ADD CONSTRAINT "venue_tables_capacity_positive" CHECK ("capacity" > 0),
    ADD CONSTRAINT "venue_tables_accessible_capacity_valid"
        CHECK ("accessible_seat_capacity" >= 0 AND "accessible_seat_capacity" <= "capacity");

ALTER TABLE "seating_constraints"
    ADD CONSTRAINT "seating_constraints_distinct_guests" CHECK ("guest_a_id" <> "guest_b_id");

CREATE UNIQUE INDEX "seating_constraints_event_pair_unique"
    ON "seating_constraints" (
        "event_id",
        LEAST("guest_a_id", "guest_b_id"),
        GREATEST("guest_a_id", "guest_b_id")
    );

ALTER TABLE "seating_plans"
    ADD CONSTRAINT "seating_plans_version_positive" CHECK ("version" > 0),
    ADD CONSTRAINT "seating_plans_input_version_positive" CHECK ("input_version" > 0);

ALTER TABLE "optimization_jobs"
    ADD CONSTRAINT "optimization_jobs_input_version_positive" CHECK ("input_version" > 0);

CREATE FUNCTION prevent_historical_seating_plan_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF OLD.status <> 'DRAFT' THEN
            RAISE EXCEPTION 'Historical seating plans cannot be deleted'
                USING ERRCODE = '55000';
        END IF;
        RETURN OLD;
    END IF;

    IF OLD.status <> 'DRAFT' AND (
        NEW.event_id IS DISTINCT FROM OLD.event_id OR
        NEW.version IS DISTINCT FROM OLD.version OR
        NEW.score IS DISTINCT FROM OLD.score OR
        NEW.previous_plan_id IS DISTINCT FROM OLD.previous_plan_id OR
        NEW.input_version IS DISTINCT FROM OLD.input_version OR
        NEW.created_by IS DISTINCT FROM OLD.created_by OR
        NEW.created_at IS DISTINCT FROM OLD.created_at
    ) THEN
        RAISE EXCEPTION 'Historical seating plan data is immutable'
            USING ERRCODE = '55000';
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER "seating_plans_preserve_history"
    BEFORE UPDATE OR DELETE ON "seating_plans"
    FOR EACH ROW EXECUTE FUNCTION prevent_historical_seating_plan_mutation();

CREATE FUNCTION prevent_historical_assignment_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    plan_status "SeatingPlanStatus";
BEGIN
    IF TG_OP <> 'INSERT' THEN
        SELECT status INTO plan_status
        FROM "seating_plans"
        WHERE id = OLD.plan_id;

        IF plan_status IS DISTINCT FROM 'DRAFT'::"SeatingPlanStatus" THEN
            RAISE EXCEPTION 'Assignments for historical seating plans cannot be changed'
                USING ERRCODE = '55000';
        END IF;
    END IF;

    IF TG_OP <> 'DELETE' THEN
        SELECT status INTO plan_status
        FROM "seating_plans"
        WHERE id = NEW.plan_id;

        IF plan_status IS DISTINCT FROM 'DRAFT'::"SeatingPlanStatus" THEN
            RAISE EXCEPTION 'Assignments for historical seating plans cannot be changed'
                USING ERRCODE = '55000';
        END IF;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "seating_assignments_preserve_history"
    BEFORE INSERT OR UPDATE OR DELETE ON "seating_assignments"
    FOR EACH ROW EXECUTE FUNCTION prevent_historical_assignment_mutation();
