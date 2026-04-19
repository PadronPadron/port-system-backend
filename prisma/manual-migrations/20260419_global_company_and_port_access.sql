CREATE EXTENSION IF NOT EXISTS pgcrypto;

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

DO $$
BEGIN
  CREATE TYPE "CompanyPortAccessStatus" AS ENUM (
    'ACTIVE',
    'SUSPENDED'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "clients"
  ADD COLUMN IF NOT EXISTS "companyType" "CompanyBusinessRole" NOT NULL DEFAULT 'CARGO_OWNER';

ALTER TABLE "client_portal_sessions"
  ADD COLUMN IF NOT EXISTS "selectedPortId" TEXT;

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
  c."portId",
  'ACTIVE'::"CompanyPortAccessStatus",
  COALESCE(c."portalEnabled", true),
  COALESCE(c."plan", 'BASIC'::"ServicePlan"),
  COALESCE(c."maxUsers", 3),
  COALESCE(c."isActive", true),
  c."createdAt",
  c."updatedAt"
FROM "clients" c
WHERE c."portId" IS NOT NULL
ON CONFLICT ("clientId", "portId") DO NOTHING;

UPDATE "client_portal_sessions"
SET "selectedPortId" = "portId"
WHERE "selectedPortId" IS NULL
  AND "portId" IS NOT NULL;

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

ALTER TABLE "clients"
  DROP COLUMN IF EXISTS "portId",
  DROP COLUMN IF EXISTS "plan",
  DROP COLUMN IF EXISTS "maxUsers",
  DROP COLUMN IF EXISTS "portalEnabled";

ALTER TABLE "client_users"
  DROP COLUMN IF EXISTS "portId";

ALTER TABLE "client_portal_sessions"
  DROP COLUMN IF EXISTS "portId";
