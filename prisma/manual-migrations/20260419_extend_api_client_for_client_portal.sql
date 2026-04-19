ALTER TYPE "ApiClientRole" ADD VALUE IF NOT EXISTS 'CLIENT';

ALTER TABLE "api_clients"
ADD COLUMN IF NOT EXISTS "clientId" TEXT;

CREATE INDEX IF NOT EXISTS "api_clients_clientId_idx" ON "api_clients"("clientId");

DO $$
BEGIN
  ALTER TABLE "api_clients"
  ADD CONSTRAINT "api_clients_clientId_fkey"
  FOREIGN KEY ("clientId") REFERENCES "clients"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
