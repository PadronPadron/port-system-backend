CREATE TYPE "IncidentType" AS ENUM (
  'DAMAGE',
  'SPILL',
  'SAFETY',
  'ENVIRONMENTAL',
  'CARGO_CONTAMINATION',
  'UNAUTHORIZED_ACCESS',
  'EQUIPMENT_FAILURE'
);

CREATE TYPE "IncidentStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'CLOSED');
CREATE TYPE "CorrectiveActionStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');
CREATE TYPE "ShiftStatus" AS ENUM ('ACTIVE', 'HANDED_OVER', 'CLOSED');
CREATE TYPE "OpenIssueStatus" AS ENUM ('OPEN', 'RESOLVED', 'CANCELLED');

CREATE TABLE "incidents" (
  "id" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "type" "IncidentType" NOT NULL,
  "status" "IncidentStatus" NOT NULL DEFAULT 'OPEN',
  "severity" "AlertSeverity" NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reportedBy" TEXT,
  "closedAt" TIMESTAMP(3),
  "closedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "incidents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "incident_attachments" (
  "id" TEXT NOT NULL,
  "incidentId" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "storagePath" TEXT,
  "mimeType" TEXT,
  "sizeBytes" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "incident_attachments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "corrective_actions" (
  "id" TEXT NOT NULL,
  "incidentId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "ownerId" TEXT,
  "dueAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "status" "CorrectiveActionStatus" NOT NULL DEFAULT 'OPEN',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "corrective_actions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "shifts" (
  "id" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "startAt" TIMESTAMP(3) NOT NULL,
  "endAt" TIMESTAMP(3),
  "status" "ShiftStatus" NOT NULL DEFAULT 'ACTIVE',
  "startedBy" TEXT,
  "handedOverTo" TEXT,
  "acceptedBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "shifts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "shift_logs" (
  "id" TEXT NOT NULL,
  "shiftId" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "note" TEXT NOT NULL,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shift_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "handover_notes" (
  "id" TEXT NOT NULL,
  "shiftId" TEXT NOT NULL,
  "note" TEXT NOT NULL,
  "isCritical" BOOLEAN NOT NULL DEFAULT false,
  "createdBy" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "handover_notes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "open_issues" (
  "id" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "shiftId" TEXT,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "severity" "AlertSeverity" NOT NULL,
  "status" "OpenIssueStatus" NOT NULL DEFAULT 'OPEN',
  "createdBy" TEXT,
  "resolvedBy" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "open_issues_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "incidents_portId_idx" ON "incidents"("portId");
CREATE INDEX "incidents_type_idx" ON "incidents"("type");
CREATE INDEX "incidents_status_idx" ON "incidents"("status");
CREATE INDEX "incidents_severity_idx" ON "incidents"("severity");
CREATE INDEX "incident_attachments_incidentId_idx" ON "incident_attachments"("incidentId");
CREATE INDEX "corrective_actions_incidentId_idx" ON "corrective_actions"("incidentId");
CREATE INDEX "corrective_actions_status_idx" ON "corrective_actions"("status");
CREATE INDEX "shifts_portId_idx" ON "shifts"("portId");
CREATE INDEX "shifts_status_idx" ON "shifts"("status");
CREATE INDEX "shifts_startAt_idx" ON "shifts"("startAt");
CREATE INDEX "shift_logs_shiftId_idx" ON "shift_logs"("shiftId");
CREATE INDEX "handover_notes_shiftId_idx" ON "handover_notes"("shiftId");
CREATE INDEX "open_issues_portId_idx" ON "open_issues"("portId");
CREATE INDEX "open_issues_shiftId_idx" ON "open_issues"("shiftId");
CREATE INDEX "open_issues_status_idx" ON "open_issues"("status");

ALTER TABLE "incidents"
  ADD CONSTRAINT "incidents_portId_fkey"
  FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "incident_attachments"
  ADD CONSTRAINT "incident_attachments_incidentId_fkey"
  FOREIGN KEY ("incidentId") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "corrective_actions"
  ADD CONSTRAINT "corrective_actions_incidentId_fkey"
  FOREIGN KEY ("incidentId") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shifts"
  ADD CONSTRAINT "shifts_portId_fkey"
  FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "shift_logs"
  ADD CONSTRAINT "shift_logs_shiftId_fkey"
  FOREIGN KEY ("shiftId") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "handover_notes"
  ADD CONSTRAINT "handover_notes_shiftId_fkey"
  FOREIGN KEY ("shiftId") REFERENCES "shifts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "open_issues"
  ADD CONSTRAINT "open_issues_portId_fkey"
  FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "open_issues"
  ADD CONSTRAINT "open_issues_shiftId_fkey"
  FOREIGN KEY ("shiftId") REFERENCES "shifts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
