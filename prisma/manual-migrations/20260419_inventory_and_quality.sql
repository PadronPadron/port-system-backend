CREATE TYPE "InventoryLotStatus" AS ENUM ('AVAILABLE', 'RESERVED', 'BLOCKED', 'QUALITY_HOLD', 'CONSUMED');

CREATE TYPE "CargoQualityStatus" AS ENUM ('PENDING', 'PASSED', 'FAILED', 'HOLD');

CREATE TYPE "CargoMovementType" AS ENUM ('INBOUND', 'RESERVE', 'RELEASE', 'LOAD_OUT', 'TRANSFER', 'ADJUSTMENT');

CREATE TABLE "stock_locations" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_locations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "inventory_lots" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "cargoTypeId" TEXT NOT NULL,
    "stockLocationId" TEXT NOT NULL,
    "operationId" TEXT,
    "lotCode" TEXT NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL,
    "reservedQuantity" DECIMAL(65,30) NOT NULL DEFAULT 0,
    "availableQuantity" DECIMAL(65,30) NOT NULL,
    "unit" TEXT,
    "status" "InventoryLotStatus" NOT NULL DEFAULT 'AVAILABLE',
    "qualityStatus" "CargoQualityStatus" NOT NULL DEFAULT 'PENDING',
    "blockedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "inventory_lots_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cargo_readiness_checks" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "inventoryLotId" TEXT NOT NULL,
    "operationId" TEXT,
    "status" "ReadinessStatus" NOT NULL,
    "note" TEXT,
    "checkedBy" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cargo_readiness_checks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cargo_quality_checks" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "inventoryLotId" TEXT NOT NULL,
    "status" "CargoQualityStatus" NOT NULL,
    "note" TEXT,
    "checkedBy" TEXT,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cargo_quality_checks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cargo_movements" (
    "id" TEXT NOT NULL,
    "portId" TEXT NOT NULL,
    "inventoryLotId" TEXT NOT NULL,
    "operationId" TEXT,
    "type" "CargoMovementType" NOT NULL,
    "quantity" DECIMAL(65,30) NOT NULL,
    "fromLocationId" TEXT,
    "toLocationId" TEXT,
    "note" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cargo_movements_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "stock_locations_portId_idx" ON "stock_locations"("portId");
CREATE INDEX "stock_locations_isActive_idx" ON "stock_locations"("isActive");
CREATE UNIQUE INDEX "stock_locations_portId_code_key" ON "stock_locations"("portId", "code");

CREATE INDEX "inventory_lots_portId_idx" ON "inventory_lots"("portId");
CREATE INDEX "inventory_lots_cargoTypeId_idx" ON "inventory_lots"("cargoTypeId");
CREATE INDEX "inventory_lots_stockLocationId_idx" ON "inventory_lots"("stockLocationId");
CREATE INDEX "inventory_lots_operationId_idx" ON "inventory_lots"("operationId");
CREATE INDEX "inventory_lots_status_idx" ON "inventory_lots"("status");
CREATE UNIQUE INDEX "inventory_lots_portId_lotCode_key" ON "inventory_lots"("portId", "lotCode");

CREATE INDEX "cargo_readiness_checks_portId_idx" ON "cargo_readiness_checks"("portId");
CREATE INDEX "cargo_readiness_checks_inventoryLotId_idx" ON "cargo_readiness_checks"("inventoryLotId");
CREATE INDEX "cargo_readiness_checks_operationId_idx" ON "cargo_readiness_checks"("operationId");

CREATE INDEX "cargo_quality_checks_portId_idx" ON "cargo_quality_checks"("portId");
CREATE INDEX "cargo_quality_checks_inventoryLotId_idx" ON "cargo_quality_checks"("inventoryLotId");
CREATE INDEX "cargo_quality_checks_status_idx" ON "cargo_quality_checks"("status");

CREATE INDEX "cargo_movements_portId_idx" ON "cargo_movements"("portId");
CREATE INDEX "cargo_movements_inventoryLotId_idx" ON "cargo_movements"("inventoryLotId");
CREATE INDEX "cargo_movements_operationId_idx" ON "cargo_movements"("operationId");
CREATE INDEX "cargo_movements_type_idx" ON "cargo_movements"("type");

ALTER TABLE "stock_locations" ADD CONSTRAINT "stock_locations_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_cargoTypeId_fkey" FOREIGN KEY ("cargoTypeId") REFERENCES "cargo_types"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_stockLocationId_fkey" FOREIGN KEY ("stockLocationId") REFERENCES "stock_locations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "inventory_lots" ADD CONSTRAINT "inventory_lots_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "operations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "cargo_readiness_checks" ADD CONSTRAINT "cargo_readiness_checks_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cargo_readiness_checks" ADD CONSTRAINT "cargo_readiness_checks_inventoryLotId_fkey" FOREIGN KEY ("inventoryLotId") REFERENCES "inventory_lots"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cargo_readiness_checks" ADD CONSTRAINT "cargo_readiness_checks_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "operations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "cargo_quality_checks" ADD CONSTRAINT "cargo_quality_checks_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cargo_quality_checks" ADD CONSTRAINT "cargo_quality_checks_inventoryLotId_fkey" FOREIGN KEY ("inventoryLotId") REFERENCES "inventory_lots"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cargo_movements" ADD CONSTRAINT "cargo_movements_portId_fkey" FOREIGN KEY ("portId") REFERENCES "ports"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cargo_movements" ADD CONSTRAINT "cargo_movements_inventoryLotId_fkey" FOREIGN KEY ("inventoryLotId") REFERENCES "inventory_lots"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cargo_movements" ADD CONSTRAINT "cargo_movements_operationId_fkey" FOREIGN KEY ("operationId") REFERENCES "operations"("id") ON DELETE SET NULL ON UPDATE CASCADE;
