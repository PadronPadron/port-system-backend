CREATE TYPE "VesselUnitType" AS ENUM ('BARGE', 'PUSH_BOAT', 'TUG', 'SUPPORT', 'OTHER');

CREATE TYPE "ConvoyStatus" AS ENUM ('PLANNED', 'ARRIVED', 'ACTIVE', 'COMPLETED', 'CANCELLED');

CREATE TYPE "OperationExecutionStatus" AS ENUM ('PLANNED', 'ACTIVE', 'PAUSED', 'COMPLETED', 'CANCELLED');

BEGIN;
CREATE TYPE "OperationStatus_new" AS ENUM (
  'DRAFT',
  'PLANNED',
  'WAITING_ARRIVAL',
  'ARRIVED_AT_ROADS',
  'READY_FOR_BERTH',
  'QUEUED',
  'BERTH_ASSIGNED',
  'AT_BERTH',
  'READY_TO_START',
  'IN_PROGRESS',
  'PAUSED',
  'COMPLETED',
  'DEPARTED',
  'CANCELLED'
);
ALTER TABLE "public"."operations" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "operations"
  ALTER COLUMN "status" TYPE "OperationStatus_new"
  USING (
    CASE "status"::text
      WHEN 'READY_FOR_QUEUE' THEN 'READY_TO_START'
      WHEN 'ON_HOLD' THEN 'PAUSED'
      ELSE "status"::text
    END
  )::"OperationStatus_new";
ALTER TABLE "operations"
  ALTER COLUMN "statusBeforeHold" TYPE "OperationStatus_new"
  USING (
    CASE
      WHEN "statusBeforeHold" IS NULL THEN NULL
      WHEN "statusBeforeHold"::text = 'READY_FOR_QUEUE' THEN 'READY_TO_START'
      WHEN "statusBeforeHold"::text = 'ON_HOLD' THEN 'PAUSED'
      ELSE "statusBeforeHold"::text
    END
  )::"OperationStatus_new";
ALTER TYPE "OperationStatus" RENAME TO "OperationStatus_old";
ALTER TYPE "OperationStatus_new" RENAME TO "OperationStatus";
DROP TYPE "public"."OperationStatus_old";
ALTER TABLE "operations" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
COMMIT;

ALTER TABLE "operations"
  ADD COLUMN "convoyId" TEXT,
  ADD COLUMN "leadVesselUnitId" TEXT;

CREATE TABLE "operation_executions" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "status" "OperationExecutionStatus" NOT NULL DEFAULT 'PLANNED',
    "startedAt" TIMESTAMP(3),
    "pausedAt" TIMESTAMP(3),
    "resumedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "plannedVolume" DECIMAL(65,30),
    "actualVolume" DECIMAL(65,30),
    "plannedProductivity" DECIMAL(65,30),
    "actualProductivity" DECIMAL(65,30),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "operation_executions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "vessel_units" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "vesselTypeId" TEXT,
    "unitType" "VesselUnitType" NOT NULL DEFAULT 'BARGE',
    "code" TEXT NOT NULL,
    "name" TEXT,
    "registrationNumber" TEXT,
    "draftMeters" DECIMAL(65,30),
    "hazardousCargo" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vessel_units_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "convoys" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT,
    "status" "ConvoyStatus" NOT NULL DEFAULT 'PLANNED',
    "eta" TIMESTAMP(3),
    "ata" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "convoys_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "convoy_members" (
    "id" TEXT NOT NULL,
    "convoyId" TEXT NOT NULL,
    "vesselUnitId" TEXT NOT NULL,
    "position" INTEGER,
    "role" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "convoy_members_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "operation_executions_portId_idx" ON "operation_executions"("portId");
CREATE INDEX "operation_executions_operationId_idx" ON "operation_executions"("operationId");
CREATE INDEX "operation_executions_status_idx" ON "operation_executions"("status");

CREATE INDEX "vessel_units_portId_idx" ON "vessel_units"("portId");
CREATE INDEX "vessel_units_vesselTypeId_idx" ON "vessel_units"("vesselTypeId");
CREATE INDEX "vessel_units_unitType_idx" ON "vessel_units"("unitType");
CREATE INDEX "vessel_units_isActive_idx" ON "vessel_units"("isActive");
CREATE UNIQUE INDEX "vessel_units_portId_code_key" ON "vessel_units"("portId", "code");

CREATE INDEX "convoys_portId_idx" ON "convoys"("portId");
CREATE INDEX "convoys_status_idx" ON "convoys"("status");
CREATE INDEX "convoys_eta_idx" ON "convoys"("eta");
CREATE UNIQUE INDEX "convoys_portId_code_key" ON "convoys"("portId", "code");

CREATE INDEX "convoy_members_convoyId_idx" ON "convoy_members"("convoyId");
CREATE INDEX "convoy_members_vesselUnitId_idx" ON "convoy_members"("vesselUnitId");
CREATE UNIQUE INDEX "convoy_members_convoyId_vesselUnitId_key" ON "convoy_members"("convoyId", "vesselUnitId");

CREATE INDEX "operations_convoyId_idx" ON "operations"("convoyId");
CREATE INDEX "operations_leadVesselUnitId_idx" ON "operations"("leadVesselUnitId");

ALTER TABLE "operations" ADD CONSTRAINT "operations_convoyId_fkey" FOREIGN KEY ("convoyId") REFERENCES "convoys"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "operations" ADD CONSTRAINT "operations_leadVesselUnitId_fkey" FOREIGN KEY ("leadVesselUnitId") REFERENCES "vessel_units"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "operation_executions" ADD CONSTRAINT "operation_executions_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "operation_executions" ADD CONSTRAINT "operation_executions_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "operations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vessel_units" ADD CONSTRAINT "vessel_units_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vessel_units" ADD CONSTRAINT "vessel_units_vesselTypeId_fkey" FOREIGN KEY ("vesselTypeId") REFERENCES "vessel_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "convoys" ADD CONSTRAINT "convoys_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "convoy_members" ADD CONSTRAINT "convoy_members_convoyId_fkey" FOREIGN KEY ("convoyId") REFERENCES "convoys"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "convoy_members" ADD CONSTRAINT "convoy_members_vesselUnitId_fkey" FOREIGN KEY ("vesselUnitId") REFERENCES "vessel_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;
