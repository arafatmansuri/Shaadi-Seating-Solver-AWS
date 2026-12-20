CREATE TYPE "EventStatus_new" AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED');

ALTER TABLE "events" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "events"
    ALTER COLUMN "status" TYPE "EventStatus_new"
    USING (
        CASE
            WHEN "status"::text = 'CANCELLED' THEN 'ARCHIVED'
            ELSE "status"::text
        END
    )::"EventStatus_new";

DROP TYPE "EventStatus";
ALTER TYPE "EventStatus_new" RENAME TO "EventStatus";
ALTER TABLE "events" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
