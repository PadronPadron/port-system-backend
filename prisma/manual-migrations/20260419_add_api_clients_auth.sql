CREATE TYPE "ApiClientRole" AS ENUM (
  'ADMIN',
  'SUPERVISOR',
  'DISPATCHER',
  'OPERATOR',
  'WAREHOUSE',
  'DOCUMENTS',
  'CLIENT',
  'VIEWER'
);

CREATE TABLE "api_clients" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" "ApiClientRole" NOT NULL,
  "clientId" TEXT,
  "keyPrefix" TEXT NOT NULL,
  "apiKeyHash" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastUsedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "api_clients_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "api_clients_apiKeyHash_key" ON "api_clients"("apiKeyHash");
CREATE INDEX "api_clients_clientId_idx" ON "api_clients"("clientId");
CREATE INDEX "api_clients_role_idx" ON "api_clients"("role");
CREATE INDEX "api_clients_isActive_idx" ON "api_clients"("isActive");

DO $$
BEGIN
  ALTER TABLE "api_clients"
  ADD CONSTRAINT "api_clients_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
