CREATE TABLE IF NOT EXISTS "client_users" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "email" TEXT,
  "login" TEXT NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "passwordSalt" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "client_users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "client_portal_sessions" (
  "id" TEXT NOT NULL,
  "clientId" TEXT NOT NULL,
  "clientUserId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "lastUsedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "client_portal_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "client_users_email_key" ON "client_users"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "client_users_login_key" ON "client_users"("login");
CREATE UNIQUE INDEX IF NOT EXISTS "client_portal_sessions_tokenHash_key" ON "client_portal_sessions"("tokenHash");

CREATE INDEX IF NOT EXISTS "client_users_clientId_idx" ON "client_users"("clientId");
CREATE INDEX IF NOT EXISTS "client_users_isActive_idx" ON "client_users"("isActive");
CREATE INDEX IF NOT EXISTS "client_portal_sessions_clientId_idx" ON "client_portal_sessions"("clientId");
CREATE INDEX IF NOT EXISTS "client_portal_sessions_clientUserId_idx" ON "client_portal_sessions"("clientUserId");
CREATE INDEX IF NOT EXISTS "client_portal_sessions_expiresAt_idx" ON "client_portal_sessions"("expiresAt");
CREATE INDEX IF NOT EXISTS "client_portal_sessions_revokedAt_idx" ON "client_portal_sessions"("revokedAt");

DO $$
BEGIN
  ALTER TABLE "client_users"
    ADD CONSTRAINT "client_users_clientId_fkey"
    FOREIGN KEY ("clientId") REFERENCES "clients"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "client_portal_sessions"
    ADD CONSTRAINT "client_portal_sessions_clientId_fkey"
    FOREIGN KEY ("clientId") REFERENCES "clients"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  ALTER TABLE "client_portal_sessions"
    ADD CONSTRAINT "client_portal_sessions_clientUserId_fkey"
    FOREIGN KEY ("clientUserId") REFERENCES "client_users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
