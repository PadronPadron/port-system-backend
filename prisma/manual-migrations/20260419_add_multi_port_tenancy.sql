CREATE TYPE "ServicePlan" AS ENUM ('BASIC', 'STANDARD', 'ENTERPRISE');
CREATE TYPE "CompanyUserRole" AS ENUM ('COMPANY_ADMIN', 'COMPANY_USER');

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
