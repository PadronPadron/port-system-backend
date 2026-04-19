DO $$
BEGIN
  CREATE TYPE "PortUserRole" AS ENUM (
    'SUPERVISOR',
    'DISPATCHER',
    'OPERATOR',
    'GATE_OPERATOR',
    'WAREHOUSE',
    'DOCUMENTS',
    'VIEWER'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "port_users" (
  "id" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "fullName" TEXT NOT NULL,
  "email" TEXT,
  "login" TEXT NOT NULL,
  "role" "PortUserRole" NOT NULL,
  "passwordHash" TEXT NOT NULL,
  "passwordSalt" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "lastLoginAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "port_users_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "port_users_email_key" ON "port_users"("email");
CREATE UNIQUE INDEX IF NOT EXISTS "port_users_login_key" ON "port_users"("login");
CREATE INDEX IF NOT EXISTS "port_users_portId_idx" ON "port_users"("portId");
CREATE INDEX IF NOT EXISTS "port_users_role_idx" ON "port_users"("role");
CREATE INDEX IF NOT EXISTS "port_users_isActive_idx" ON "port_users"("isActive");

CREATE TABLE IF NOT EXISTS "port_user_sessions" (
  "id" TEXT NOT NULL,
  "portId" TEXT NOT NULL,
  "portUserId" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "revokedAt" TIMESTAMP(3),
  "lastUsedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "port_user_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "port_user_sessions_tokenHash_key"
  ON "port_user_sessions"("tokenHash");
CREATE INDEX IF NOT EXISTS "port_user_sessions_portId_idx"
  ON "port_user_sessions"("portId");
CREATE INDEX IF NOT EXISTS "port_user_sessions_portUserId_idx"
  ON "port_user_sessions"("portUserId");
CREATE INDEX IF NOT EXISTS "port_user_sessions_expiresAt_idx"
  ON "port_user_sessions"("expiresAt");
CREATE INDEX IF NOT EXISTS "port_user_sessions_revokedAt_idx"
  ON "port_user_sessions"("revokedAt");

ALTER TABLE "port_users"
  DROP CONSTRAINT IF EXISTS "port_users_portId_fkey",
  ADD CONSTRAINT "port_users_portId_fkey"
    FOREIGN KEY ("portId") REFERENCES "ports"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "port_user_sessions"
  DROP CONSTRAINT IF EXISTS "port_user_sessions_portId_fkey",
  ADD CONSTRAINT "port_user_sessions_portId_fkey"
    FOREIGN KEY ("portId") REFERENCES "ports"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  DROP CONSTRAINT IF EXISTS "port_user_sessions_portUserId_fkey",
  ADD CONSTRAINT "port_user_sessions_portUserId_fkey"
    FOREIGN KEY ("portUserId") REFERENCES "port_users"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
