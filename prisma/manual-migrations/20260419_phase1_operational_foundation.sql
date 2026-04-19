-- CreateEnum
CREATE TYPE "OperationDirection" AS ENUM ('EXPORT', 'IMPORT', 'TRANSIT');

-- CreateEnum
CREATE TYPE "BerthStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'IN_USE', 'BLOCKED', 'OUT_OF_SERVICE');

-- CreateEnum
CREATE TYPE "PortResourceType" AS ENUM ('CRANE', 'LOADER', 'CONVEYOR', 'WEIGHBRIDGE', 'GATE_LANE', 'WAREHOUSE_LINE', 'TUG', 'LABORATORY', 'INSPECTOR', 'CREW', 'OTHER');

-- CreateEnum
CREATE TYPE "PortResourceStatus" AS ENUM ('AVAILABLE', 'ASSIGNED', 'BLOCKED', 'OUT_OF_SERVICE');

-- CreateEnum
CREATE TYPE "ResourceAssignmentTargetType" AS ENUM ('OPERATION', 'TRUCK_VISIT', 'BERTH_WINDOW');

-- CreateEnum
CREATE TYPE "ResourceDowntimeReason" AS ENUM ('MAINTENANCE', 'FAILURE', 'OCCUPIED', 'WEATHER_STOP', 'EXTERNAL_INSPECTION', 'MANUAL_BLOCK');

-- CreateEnum
CREATE TYPE "QueueEntryStatus" AS ENUM ('ACTIVE', 'FROZEN', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "QueuePriority" AS ENUM ('LOW', 'NORMAL', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "OperationDelayReason" AS ENUM ('WEATHER', 'DOCUMENTS', 'CARGO_NOT_READY', 'RESOURCE_UNAVAILABLE', 'BERTH_CONFLICT', 'INSPECTION', 'SAFETY', 'MANUAL_HOLD', 'OTHER');

-- CreateEnum
CREATE TYPE "AlertSeverity" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "AlertCategory" AS ENUM ('DOCUMENTS', 'CARGO', 'BERTH', 'RESOURCE', 'QUEUE', 'TRUCK', 'OPERATION');

-- AlterEnum
ALTER TYPE "ApiClientRole" ADD VALUE 'GATE_OPERATOR';

-- AlterTable
ALTER TABLE "api_clients" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "client_portal_sessions" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "client_users" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "company_port_access" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "operations" ADD COLUMN     "actualProductivity" DECIMAL(65,30),
ADD COLUMN     "actualVolume" DECIMAL(65,30),
ADD COLUMN     "atBerthAt" TIMESTAMP(3),
ADD COLUMN     "ata" TIMESTAMP(3),
ADD COLUMN     "berthId" TEXT,
ADD COLUMN     "departedAt" TIMESTAMP(3),
ADD COLUMN     "direction" "OperationDirection" NOT NULL DEFAULT 'EXPORT',
ADD COLUMN     "draftMeters" DECIMAL(65,30),
ADD COLUMN     "hazardousCargo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "loadingFinishedAt" TIMESTAMP(3),
ADD COLUMN     "loadingStartedAt" TIMESTAMP(3),
ADD COLUMN     "plannedProductivity" DECIMAL(65,30),
ADD COLUMN     "plannedVolume" DECIMAL(65,30),
ADD COLUMN     "priority" "QueuePriority" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "promisedWindowEnd" TIMESTAMP(3),
ADD COLUMN     "promisedWindowStart" TIMESTAMP(3),
ADD COLUMN     "queuePosition" INTEGER;

-- AlterTable
ALTER TABLE "port_user_sessions" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "port_users" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ports" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "truck_visits" ADD COLUMN     "priority" "QueuePriority" NOT NULL DEFAULT 'NORMAL',
ADD COLUMN     "queuePosition" INTEGER,
ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "berths" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "BerthStatus" NOT NULL DEFAULT 'AVAILABLE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "berths_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "berth_windows" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "berthId" TEXT NOT NULL,
    "operationId" TEXT,
    "slotId" TEXT,
    "startAt" TIMESTAMP(3) NOT NULL,
    "endAt" TIMESTAMP(3) NOT NULL,
    "status" "BerthStatus" NOT NULL DEFAULT 'RESERVED',
    "notes" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "berth_windows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "port_resources" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "PortResourceType" NOT NULL,
    "status" "PortResourceStatus" NOT NULL DEFAULT 'AVAILABLE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "port_resources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resource_assignments" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "targetType" "ResourceAssignmentTargetType" NOT NULL,
    "operationId" TEXT,
    "truckVisitId" TEXT,
    "berthWindowId" TEXT,
    "assignedFrom" TIMESTAMP(3) NOT NULL,
    "assignedUntil" TIMESTAMP(3),
    "note" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resource_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resource_downtimes" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "reason" "ResourceDowntimeReason" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "durationMinutes" INTEGER,
    "note" TEXT,
    "initiatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resource_downtimes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "queue_entries" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "operationId" TEXT,
    "truckVisitId" TEXT,
    "position" INTEGER NOT NULL,
    "priority" "QueuePriority" NOT NULL DEFAULT 'NORMAL',
    "status" "QueueEntryStatus" NOT NULL DEFAULT 'ACTIVE',
    "frozenAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "manualOverride" BOOLEAN NOT NULL DEFAULT false,
    "overrideReason" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "queue_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "queue_rules" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "freezeQueue" BOOLEAN NOT NULL DEFAULT false,
    "agingMinutes" INTEGER,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "queue_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "queue_reorder_logs" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "queueEntryId" TEXT NOT NULL,
    "previousPosition" INTEGER NOT NULL,
    "newPosition" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "changedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "queue_reorder_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operation_delays" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "operationId" TEXT,
    "truckVisitId" TEXT,
    "reason" "OperationDelayReason" NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,
    "endedAt" TIMESTAMP(3),
    "durationMinutes" INTEGER,
    "blocking" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "initiatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "operation_delays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "operation_events" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "operationId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "eventAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source" TEXT,
    "justification" TEXT,
    "metadata" JSONB,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "operation_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "severity" "AlertSeverity" NOT NULL,
    "category" "AlertCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "operationId" TEXT,
    "truckVisitId" TEXT,
    "queueEntryId" TEXT,
    "berthId" TEXT,
    "resourceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "resolvedBy" TEXT,
    "resolutionNote" TEXT,

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "berths_portId_idx" ON "berths"("portId");

-- CreateIndex
CREATE INDEX "berths_status_idx" ON "berths"("status");

-- CreateIndex
CREATE INDEX "berths_isActive_idx" ON "berths"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "berths_portId_code_key" ON "berths"("portId", "code");

-- CreateIndex
CREATE INDEX "berth_windows_portId_idx" ON "berth_windows"("portId");

-- CreateIndex
CREATE INDEX "berth_windows_berthId_idx" ON "berth_windows"("berthId");

-- CreateIndex
CREATE INDEX "berth_windows_operationId_idx" ON "berth_windows"("operationId");

-- CreateIndex
CREATE INDEX "berth_windows_slotId_idx" ON "berth_windows"("slotId");

-- CreateIndex
CREATE INDEX "berth_windows_startAt_idx" ON "berth_windows"("startAt");

-- CreateIndex
CREATE INDEX "berth_windows_endAt_idx" ON "berth_windows"("endAt");

-- CreateIndex
CREATE INDEX "port_resources_portId_idx" ON "port_resources"("portId");

-- CreateIndex
CREATE INDEX "port_resources_type_idx" ON "port_resources"("type");

-- CreateIndex
CREATE INDEX "port_resources_status_idx" ON "port_resources"("status");

-- CreateIndex
CREATE INDEX "port_resources_isActive_idx" ON "port_resources"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "port_resources_portId_code_key" ON "port_resources"("portId", "code");

-- CreateIndex
CREATE INDEX "resource_assignments_portId_idx" ON "resource_assignments"("portId");

-- CreateIndex
CREATE INDEX "resource_assignments_resourceId_idx" ON "resource_assignments"("resourceId");

-- CreateIndex
CREATE INDEX "resource_assignments_targetType_idx" ON "resource_assignments"("targetType");

-- CreateIndex
CREATE INDEX "resource_assignments_operationId_idx" ON "resource_assignments"("operationId");

-- CreateIndex
CREATE INDEX "resource_assignments_truckVisitId_idx" ON "resource_assignments"("truckVisitId");

-- CreateIndex
CREATE INDEX "resource_assignments_berthWindowId_idx" ON "resource_assignments"("berthWindowId");

-- CreateIndex
CREATE INDEX "resource_downtimes_portId_idx" ON "resource_downtimes"("portId");

-- CreateIndex
CREATE INDEX "resource_downtimes_resourceId_idx" ON "resource_downtimes"("resourceId");

-- CreateIndex
CREATE INDEX "resource_downtimes_reason_idx" ON "resource_downtimes"("reason");

-- CreateIndex
CREATE INDEX "resource_downtimes_startedAt_idx" ON "resource_downtimes"("startedAt");

-- CreateIndex
CREATE INDEX "queue_entries_portId_idx" ON "queue_entries"("portId");

-- CreateIndex
CREATE INDEX "queue_entries_operationId_idx" ON "queue_entries"("operationId");

-- CreateIndex
CREATE INDEX "queue_entries_truckVisitId_idx" ON "queue_entries"("truckVisitId");

-- CreateIndex
CREATE INDEX "queue_entries_position_idx" ON "queue_entries"("position");

-- CreateIndex
CREATE INDEX "queue_entries_status_idx" ON "queue_entries"("status");

-- CreateIndex
CREATE INDEX "queue_rules_portId_idx" ON "queue_rules"("portId");

-- CreateIndex
CREATE INDEX "queue_rules_isActive_idx" ON "queue_rules"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "queue_rules_portId_code_key" ON "queue_rules"("portId", "code");

-- CreateIndex
CREATE INDEX "queue_reorder_logs_portId_idx" ON "queue_reorder_logs"("portId");

-- CreateIndex
CREATE INDEX "queue_reorder_logs_queueEntryId_idx" ON "queue_reorder_logs"("queueEntryId");

-- CreateIndex
CREATE INDEX "queue_reorder_logs_createdAt_idx" ON "queue_reorder_logs"("createdAt");

-- CreateIndex
CREATE INDEX "operation_delays_portId_idx" ON "operation_delays"("portId");

-- CreateIndex
CREATE INDEX "operation_delays_operationId_idx" ON "operation_delays"("operationId");

-- CreateIndex
CREATE INDEX "operation_delays_truckVisitId_idx" ON "operation_delays"("truckVisitId");

-- CreateIndex
CREATE INDEX "operation_delays_reason_idx" ON "operation_delays"("reason");

-- CreateIndex
CREATE INDEX "operation_delays_startedAt_idx" ON "operation_delays"("startedAt");

-- CreateIndex
CREATE INDEX "operation_events_portId_idx" ON "operation_events"("portId");

-- CreateIndex
CREATE INDEX "operation_events_operationId_idx" ON "operation_events"("operationId");

-- CreateIndex
CREATE INDEX "operation_events_eventType_idx" ON "operation_events"("eventType");

-- CreateIndex
CREATE INDEX "operation_events_eventAt_idx" ON "operation_events"("eventAt");

-- CreateIndex
CREATE INDEX "alerts_portId_idx" ON "alerts"("portId");

-- CreateIndex
CREATE INDEX "alerts_severity_idx" ON "alerts"("severity");

-- CreateIndex
CREATE INDEX "alerts_category_idx" ON "alerts"("category");

-- CreateIndex
CREATE INDEX "alerts_resolvedAt_idx" ON "alerts"("resolvedAt");

-- CreateIndex
CREATE INDEX "api_clients_portId_idx" ON "api_clients"("portId");

-- CreateIndex
CREATE INDEX "client_portal_sessions_selectedPortId_idx" ON "client_portal_sessions"("selectedPortId");

-- CreateIndex
CREATE INDEX "operations_berthId_idx" ON "operations"("berthId");

-- CreateIndex
CREATE INDEX "operations_direction_idx" ON "operations"("direction");

-- CreateIndex
CREATE INDEX "operations_priority_idx" ON "operations"("priority");

-- CreateIndex
CREATE INDEX "truck_visits_priority_idx" ON "truck_visits"("priority");

-- AddForeignKey
ALTER TABLE "operations" ADD CONSTRAINT "operations_berthId_fkey" FOREIGN KEY ("berthId") REFERENCES "berths"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "berths" ADD CONSTRAINT "berths_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "berth_windows" ADD CONSTRAINT "berth_windows_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "berth_windows" ADD CONSTRAINT "berth_windows_berthId_fkey" FOREIGN KEY ("berthId") REFERENCES "berths"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "berth_windows" ADD CONSTRAINT "berth_windows_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "operations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "berth_windows" ADD CONSTRAINT "berth_windows_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "port_resources" ADD CONSTRAINT "port_resources_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "port_resources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "operations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_truckVisitId_fkey" FOREIGN KEY ("truckVisitId") REFERENCES "truck_visits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_berthWindowId_fkey" FOREIGN KEY ("berthWindowId") REFERENCES "berth_windows"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_downtimes" ADD CONSTRAINT "resource_downtimes_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resource_downtimes" ADD CONSTRAINT "resource_downtimes_resourceId_fkey" FOREIGN KEY ("resourceId") REFERENCES "port_resources"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_entries" ADD CONSTRAINT "queue_entries_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_entries" ADD CONSTRAINT "queue_entries_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "operations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_entries" ADD CONSTRAINT "queue_entries_truckVisitId_fkey" FOREIGN KEY ("truckVisitId") REFERENCES "truck_visits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_rules" ADD CONSTRAINT "queue_rules_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_reorder_logs" ADD CONSTRAINT "queue_reorder_logs_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "queue_reorder_logs" ADD CONSTRAINT "queue_reorder_logs_queueEntryId_fkey" FOREIGN KEY ("queueEntryId") REFERENCES "queue_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_delays" ADD CONSTRAINT "operation_delays_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_delays" ADD CONSTRAINT "operation_delays_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "operations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_delays" ADD CONSTRAINT "operation_delays_truckVisitId_fkey" FOREIGN KEY ("truckVisitId") REFERENCES "truck_visits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_events" ADD CONSTRAINT "operation_events_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_events" ADD CONSTRAINT "operation_events_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "operations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
