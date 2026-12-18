ALTER TABLE "users"
    ALTER COLUMN "full_name" DROP NOT NULL,
    ALTER COLUMN "email" DROP NOT NULL;

DROP INDEX "join_codes_event_id_code_hash_key";

CREATE UNIQUE INDEX "join_codes_code_hash_key" ON "join_codes"("code_hash");
