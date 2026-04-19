CREATE TYPE "GateCheckpointType" AS ENUM (
  'ARRIVAL',
  'GATE_IN',
  'GATE_OUT',
  'SECURITY_CHECK',
  'DOCUMENT_CHECK'
);

CREATE TYPE "GateCheckpointResult" AS ENUM ('PASSED', 'FAILED', 'HOLD');
CREATE TYPE "WeighbridgeStage" AS ENUM ('WEIGH_IN', 'WEIGH_OUT');
CREATE TYPE "InspectionStatus" AS ENUM ('PASSED', 'FAILED', 'HOLD');

ALTER TYPE "TruckVisitStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
ALTER TYPE "TruckVisitStatus" ADD VALUE IF NOT EXISTS 'PRECHECK_PENDING';
ALTER TYPE "TruckVisitStatus" ADD VALUE IF NOT EXISTS 'SECURITY_CHECK';
ALTER TYPE "TruckVisitStatus" ADD VALUE IF NOT EXISTS 'WEIGH_IN';
ALTER TYPE "TruckVisitStatus" ADD VALUE IF NOT EXISTS 'READY_FOR_LOADING';
ALTER TYPE "TruckVisitStatus" ADD VALUE IF NOT EXISTS 'WEIGH_OUT';
ALTER TYPE "TruckVisitStatus" ADD VALUE IF NOT EXISTS 'REJECTED';

ALTER TABLE "operation_documents" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "operation_documents" ALTER COLUMN "status" TYPE TEXT USING "status"::TEXT;
DROP TYPE "OperationDocumentStatus";
CREATE TYPE "OperationDocumentStatus" AS ENUM (
  'NOT_UPLOADED',
  'UPLOADED',
  'UNDER_REVIEW',
  'VERIFIED',
  'REJECTED',
  'EXPIRED',
  'WAIVED'
);

UPDATE "operation_documents"
SET "status" = CASE
  WHEN "status" = 'PENDING' AND "storagePath" IS NULL THEN 'NOT_UPLOADED'
  WHEN "status" = 'PENDING' THEN 'UPLOADED'
  ELSE "status"
END;

ALTER TABLE "operation_documents"
  ALTER COLUMN "status" TYPE "OperationDocumentStatus"
  USING "status"::"OperationDocumentStatus";

ALTER TABLE "operation_documents"
  ADD COLUMN "expiresAt" TIMESTAMP(3),
  ADD COLUMN "waivedAt" TIMESTAMP(3);

ALTER TABLE "operation_documents"
  ALTER COLUMN "status" SET DEFAULT 'UPLOADED';

CREATE TABLE "document_requirement_rules" (
  "id" TEXT NOT NULL,
  "portId" TEXT,
  "documentTypeId" TEXT NOT NULL,
  "cargoTypeId" TEXT,
  "companyType" "CompanyBusinessRole",
  "direction" "OperationDirection",
  "transportType" "TransportType",
  "hazardousCargo" BOOLEAN,
  "isRequired" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "document_requirement_rules_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "document_versions" (
  "id" TEXT NOT NULL,
  "operationDocumentId" TEXT NOT NULL,
  "versionNumber" INTEGER NOT NULL,
  "originalFileName" TEXT,
  "storedFileName" TEXT,
  "storagePath" TEXT,
  "mimeType" TEXT,
  "sizeBytes" INTEGER,
  "uploadedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "document_versions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "document_reviews" (
  "id" TEXT NOT NULL,
  "operationDocumentId" TEXT NOT NULL,
  "status" "OperationDocumentStatus" NOT NULL,
  "comment" TEXT,
  "reviewerId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "document_reviews_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "gate_checkpoint_events" (
  "id" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "truckVisitId" TEXT NOT NULL,
  "checkpointType" "GateCheckpointType" NOT NULL,
  "result" "GateCheckpointResult" NOT NULL,
  "gateLane" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "gate_checkpoint_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "weighbridge_tickets" (
  "id" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "truckVisitId" TEXT NOT NULL,
  "ticketNumber" TEXT NOT NULL,
  "stage" "WeighbridgeStage" NOT NULL,
  "tareWeight" DECIMAL(65,30),
  "grossWeight" DECIMAL(65,30),
  "netWeight" DECIMAL(65,30),
  "weighedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "weighbridge_tickets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "seal_checks" (
  "id" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "truckVisitId" TEXT NOT NULL,
  "sealNumber" TEXT,
  "status" "InspectionStatus" NOT NULL,
  "photoPath" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seal_checks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "vehicle_inspections" (
  "id" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "truckVisitId" TEXT NOT NULL,
  "inspectionType" TEXT NOT NULL,
  "status" "InspectionStatus" NOT NULL,
  "driverDocsValid" BOOLEAN,
  "securityCheckPassed" BOOLEAN,
  "photoPath" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "vehicle_inspections_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "document_requirement_rules_portId_idx" ON "document_requirement_rules"("portId");
CREATE INDEX "document_requirement_rules_documentTypeId_idx" ON "document_requirement_rules"("documentTypeId");
CREATE INDEX "document_requirement_rules_cargoTypeId_idx" ON "document_requirement_rules"("cargoTypeId");
CREATE INDEX "document_versions_operationDocumentId_idx" ON "document_versions"("operationDocumentId");
CREATE UNIQUE INDEX "document_versions_operationDocumentId_versionNumber_key" ON "document_versions"("operationDocumentId", "versionNumber");
CREATE INDEX "document_reviews_operationDocumentId_idx" ON "document_reviews"("operationDocumentId");
CREATE INDEX "document_reviews_status_idx" ON "document_reviews"("status");
CREATE INDEX "gate_checkpoint_events_portId_idx" ON "gate_checkpoint_events"("portId");
CREATE INDEX "gate_checkpoint_events_truckVisitId_idx" ON "gate_checkpoint_events"("truckVisitId");
CREATE INDEX "gate_checkpoint_events_checkpointType_idx" ON "gate_checkpoint_events"("checkpointType");
CREATE INDEX "weighbridge_tickets_portId_idx" ON "weighbridge_tickets"("portId");
CREATE INDEX "weighbridge_tickets_truckVisitId_idx" ON "weighbridge_tickets"("truckVisitId");
CREATE INDEX "weighbridge_tickets_stage_idx" ON "weighbridge_tickets"("stage");
CREATE INDEX "seal_checks_portId_idx" ON "seal_checks"("portId");
CREATE INDEX "seal_checks_truckVisitId_idx" ON "seal_checks"("truckVisitId");
CREATE INDEX "vehicle_inspections_portId_idx" ON "vehicle_inspections"("portId");
CREATE INDEX "vehicle_inspections_truckVisitId_idx" ON "vehicle_inspections"("truckVisitId");
CREATE INDEX "vehicle_inspections_status_idx" ON "vehicle_inspections"("status");

ALTER TABLE "document_requirement_rules"
  ADD CONSTRAINT "document_requirement_rules_portId_fkey"
  FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document_requirement_rules"
  ADD CONSTRAINT "document_requirement_rules_documentTypeId_fkey"
  FOREIGN KEY ("documentTypeId") REFERENCES "document_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document_requirement_rules"
  ADD CONSTRAINT "document_requirement_rules_cargoTypeId_fkey"
  FOREIGN KEY ("cargoTypeId") REFERENCES "cargo_types"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "document_versions"
  ADD CONSTRAINT "document_versions_operationDocumentId_fkey"
  FOREIGN KEY ("operationDocumentId") REFERENCES "operation_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "document_reviews"
  ADD CONSTRAINT "document_reviews_operationDocumentId_fkey"
  FOREIGN KEY ("operationDocumentId") REFERENCES "operation_documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "gate_checkpoint_events"
  ADD CONSTRAINT "gate_checkpoint_events_portId_fkey"
  FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "gate_checkpoint_events"
  ADD CONSTRAINT "gate_checkpoint_events_truckVisitId_fkey"
  FOREIGN KEY ("truckVisitId") REFERENCES "truck_visits"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "weighbridge_tickets"
  ADD CONSTRAINT "weighbridge_tickets_portId_fkey"
  FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "weighbridge_tickets"
  ADD CONSTRAINT "weighbridge_tickets_truckVisitId_fkey"
  FOREIGN KEY ("truckVisitId") REFERENCES "truck_visits"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "seal_checks"
  ADD CONSTRAINT "seal_checks_portId_fkey"
  FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "seal_checks"
  ADD CONSTRAINT "seal_checks_truckVisitId_fkey"
  FOREIGN KEY ("truckVisitId") REFERENCES "truck_visits"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_inspections"
  ADD CONSTRAINT "vehicle_inspections_portId_fkey"
  FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "vehicle_inspections"
  ADD CONSTRAINT "vehicle_inspections_truckVisitId_fkey"
  FOREIGN KEY ("truckVisitId") REFERENCES "truck_visits"("id") ON DELETE CASCADE ON UPDATE CASCADE;
