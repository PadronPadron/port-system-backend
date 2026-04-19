DO $$
BEGIN
  CREATE TYPE "TruckVisitStatus" AS ENUM (
    'REQUESTED',
    'SCHEDULED',
    'ARRIVED',
    'AT_GATE',
    'LOADING',
    'COMPLETED',
    'CANCELLED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "truck_visits" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "slotId" TEXT,
  "cargoTypeId" TEXT,
  "truckNumber" TEXT NOT NULL,
  "trailerNumber" TEXT,
  "driverName" TEXT NOT NULL,
  "driverDocument" TEXT,
  "cargoDescription" TEXT,
  "referenceNumber" TEXT,
  "status" "TruckVisitStatus" NOT NULL DEFAULT 'REQUESTED',
  "plannedArrival" TIMESTAMP(3),
  "arrivedAt" TIMESTAMP(3),
  "gateEnteredAt" TIMESTAMP(3),
  "loadingStartedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "truck_visits_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "truck_visits_clientId_idx" ON "truck_visits"("clientId");
CREATE INDEX IF NOT EXISTS "truck_visits_slotId_idx" ON "truck_visits"("slotId");
CREATE INDEX IF NOT EXISTS "truck_visits_cargoTypeId_idx" ON "truck_visits"("cargoTypeId");
CREATE INDEX IF NOT EXISTS "truck_visits_status_idx" ON "truck_visits"("status");
CREATE INDEX IF NOT EXISTS "truck_visits_plannedArrival_idx" ON "truck_visits"("plannedArrival");
CREATE INDEX IF NOT EXISTS "truck_visits_truckNumber_idx" ON "truck_visits"("truckNumber");

DO $$
BEGIN
  ALTER TABLE "truck_visits"
  ADD CONSTRAINT "truck_visits_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "truck_visits"
  ADD CONSTRAINT "truck_visits_slotId_fkey"
  FOREIGN KEY ("slotId") REFERENCES "slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "truck_visits"
  ADD CONSTRAINT "truck_visits_cargoTypeId_fkey"
  FOREIGN KEY ("cargoTypeId") REFERENCES "cargo_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
