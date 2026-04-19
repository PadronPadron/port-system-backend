DO $$
BEGIN
  CREATE TYPE "SlotType" AS ENUM ('BARGE', 'TRUCK');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "TransportType" AS ENUM ('BARGE', 'TRUCK');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "slots"
ADD COLUMN IF NOT EXISTS "slotType" "SlotType" NOT NULL DEFAULT 'BARGE';

ALTER TABLE "operations"
ADD COLUMN IF NOT EXISTS "transportType" "TransportType" NOT NULL DEFAULT 'BARGE';

CREATE INDEX IF NOT EXISTS "slots_slotType_idx" ON "slots"("slotType");
CREATE INDEX IF NOT EXISTS "operations_transportType_idx" ON "operations"("transportType");
