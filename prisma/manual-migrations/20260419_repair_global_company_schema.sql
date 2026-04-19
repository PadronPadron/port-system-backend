CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  CREATE TYPE "ServicePlan" AS ENUM ('BASIC', 'STANDARD', 'ENTERPRISE');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "CompanyUserRole" AS ENUM ('COMPANY_ADMIN', 'COMPANY_USER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "CompanyPortAccessStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE "CompanyBusinessRole" AS ENUM (
    'CARGO_OWNER',
    'LOGISTICS_COMPANY',
    'CARRIER',
    'BROKER'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "ports" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "country" TEXT,
  "city" TEXT,
  "timezone" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ports_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ports_code_key" ON "ports"("code");
CREATE INDEX IF NOT EXISTS "ports_isActive_idx" ON "ports"("isActive");

INSERT INTO "ports" (
  "id",
  "code",
  "name",
  "country",
  "city",
  "timezone",
  "isActive",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid()::text,
  'LEGACY_MAIN',
  'Legacy Main Port',
  'Paraguay',
  'Asuncion',
  'America/Asuncion',
  true,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
WHERE NOT EXISTS (
  SELECT 1 FROM "ports" WHERE "code" = 'LEGACY_MAIN'
);

ALTER TABLE "clients"
  ADD COLUMN IF NOT EXISTS "companyType" "CompanyBusinessRole" NOT NULL DEFAULT 'CARGO_OWNER';

ALTER TABLE "client_users"
  ADD COLUMN IF NOT EXISTS "roleInCompany" "CompanyUserRole" NOT NULL DEFAULT 'COMPANY_USER';

UPDATE "client_users"
SET "roleInCompany" = 'COMPANY_ADMIN'
WHERE "roleInCompany" = 'COMPANY_USER';

ALTER TABLE "client_portal_sessions"
  ADD COLUMN IF NOT EXISTS "selectedPortId" TEXT;

ALTER TABLE "api_clients"
  ADD COLUMN IF NOT EXISTS "portId" TEXT;

ALTER TABLE "slots"
  ADD COLUMN IF NOT EXISTS "portId" TEXT;

ALTER TABLE "operations"
  ADD COLUMN IF NOT EXISTS "portId" TEXT;

ALTER TABLE "truck_visits"
  ADD COLUMN IF NOT EXISTS "portId" TEXT;

ALTER TABLE "webhook_endpoints"
  ADD COLUMN IF NOT EXISTS "portId" TEXT;

UPDATE "slots"
SET "portId" = (SELECT "id" FROM "ports" WHERE "code" = 'LEGACY_MAIN' LIMIT 1)
WHERE "portId" IS NULL;

UPDATE "operations"
SET "portId" = (SELECT "id" FROM "ports" WHERE "code" = 'LEGACY_MAIN' LIMIT 1)
WHERE "portId" IS NULL;

UPDATE "truck_visits"
SET "portId" = (SELECT "id" FROM "ports" WHERE "code" = 'LEGACY_MAIN' LIMIT 1)
WHERE "portId" IS NULL;

UPDATE "client_portal_sessions"
SET "selectedPortId" = (SELECT "id" FROM "ports" WHERE "code" = 'LEGACY_MAIN' LIMIT 1)
WHERE "selectedPortId" IS NULL;

UPDATE "api_clients"
SET "portId" = (SELECT "id" FROM "ports" WHERE "code" = 'LEGACY_MAIN' LIMIT 1)
WHERE "portId" IS NULL
  AND "role" IN (
    'SUPERVISOR',
    'DISPATCHER',
    'OPERATOR',
    'WAREHOUSE',
    'DOCUMENTS'
  );

CREATE TABLE IF NOT EXISTS "company_port_access" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "status" "CompanyPortAccessStatus" NOT NULL DEFAULT 'ACTIVE',
  "portalEnabled" BOOLEAN NOT NULL DEFAULT true,
  "plan" "ServicePlan" NOT NULL DEFAULT 'BASIC',
  "maxUsers" INTEGER NOT NULL DEFAULT 3,
  "contractNumber" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "company_port_access_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "company_port_access_clientId_portId_key"
  ON "company_port_access"("clientId", "portId");
CREATE INDEX IF NOT EXISTS "company_port_access_clientId_idx"
  ON "company_port_access"("clientId");
CREATE INDEX IF NOT EXISTS "company_port_access_portId_idx"
  ON "company_port_access"("portId");
CREATE INDEX IF NOT EXISTS "company_port_access_status_idx"
  ON "company_port_access"("status");
CREATE INDEX IF NOT EXISTS "company_port_access_isActive_idx"
  ON "company_port_access"("isActive");

INSERT INTO "company_port_access" (
  "id",
  "clientId",
  "portId",
  "status",
  "portalEnabled",
  "plan",
  "maxUsers",
  "isActive",
  "createdAt",
  "updatedAt"
)
SELECT
  gen_random_uuid()::text,
  c."id",
  p."id",
  'ACTIVE'::"CompanyPortAccessStatus",
  true,
  'BASIC'::"ServicePlan",
  25,
  COALESCE(c."isActive", true),
  c."createdAt",
  c."updatedAt"
FROM "clients" c
CROSS JOIN LATERAL (
  SELECT "id" FROM "ports" WHERE "code" = 'LEGACY_MAIN' LIMIT 1
) p
ON CONFLICT ("clientId", "portId") DO NOTHING;

ALTER TABLE "company_port_access"
  DROP CONSTRAINT IF EXISTS "company_port_access_clientId_fkey",
  ADD CONSTRAINT "company_port_access_clientId_fkey"
    FOREIGN KEY ("clientId") REFERENCES "clients"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  DROP CONSTRAINT IF EXISTS "company_port_access_portId_fkey",
  ADD CONSTRAINT "company_port_access_portId_fkey"
    FOREIGN KEY ("portId") REFERENCES "ports"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "client_portal_sessions"
  DROP CONSTRAINT IF EXISTS "client_portal_sessions_selectedPortId_fkey",
  ADD CONSTRAINT "client_portal_sessions_selectedPortId_fkey"
    FOREIGN KEY ("selectedPortId") REFERENCES "ports"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "api_clients"
  DROP CONSTRAINT IF EXISTS "api_clients_portId_fkey",
  ADD CONSTRAINT "api_clients_portId_fkey"
    FOREIGN KEY ("portId") REFERENCES "ports"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "slots"
  ALTER COLUMN "portId" SET NOT NULL,
  DROP CONSTRAINT IF EXISTS "slots_portId_fkey",
  ADD CONSTRAINT "slots_portId_fkey"
    FOREIGN KEY ("portId") REFERENCES "ports"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "slots_portId_idx" ON "slots"("portId");

ALTER TABLE "operations"
  ALTER COLUMN "portId" SET NOT NULL,
  DROP CONSTRAINT IF EXISTS "operations_portId_fkey",
  ADD CONSTRAINT "operations_portId_fkey"
    FOREIGN KEY ("portId") REFERENCES "ports"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "operations_portId_idx" ON "operations"("portId");

ALTER TABLE "truck_visits"
  ALTER COLUMN "portId" SET NOT NULL,
  DROP CONSTRAINT IF EXISTS "truck_visits_portId_fkey",
  ADD CONSTRAINT "truck_visits_portId_fkey"
    FOREIGN KEY ("portId") REFERENCES "ports"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "truck_visits_portId_idx" ON "truck_visits"("portId");

ALTER TABLE "webhook_endpoints"
  DROP CONSTRAINT IF EXISTS "webhook_endpoints_portId_fkey",
  ADD CONSTRAINT "webhook_endpoints_portId_fkey"
    FOREIGN KEY ("portId") REFERENCES "ports"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "webhook_endpoints_portId_idx" ON "webhook_endpoints"("portId");
