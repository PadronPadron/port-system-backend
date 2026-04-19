import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const port = await prisma.port.create({
    data: {
      code: 'ASU_MAIN',
      name: 'Asuncion Main River Port',
      country: 'Paraguay',
      city: 'Asuncion',
      timezone: 'America/Asuncion',
    },
  });

  const client1 = await prisma.client.create({
    data: {
      name: 'Agro Export SA',
      code: 'AGRO_EXPORT',
      notes: 'Main export client',
    },
  });

  const client2 = await prisma.client.create({
    data: {
      name: 'River Logistics SRL',
      code: 'RIVER_LOG',
      notes: 'Secondary logistics client',
    },
  });

  await prisma.companyPortAccess.createMany({
    data: [
      {
        clientId: client1.id,
        portId: port.id,
        plan: 'ENTERPRISE',
        maxUsers: 10,
        portalEnabled: true,
        status: 'ACTIVE',
        isActive: true,
      },
      {
        clientId: client2.id,
        portId: port.id,
        plan: 'STANDARD',
        maxUsers: 5,
        portalEnabled: true,
        status: 'ACTIVE',
        isActive: true,
      },
    ],
  });

  const dryBarge = await prisma.vesselType.findFirst({
    where: { code: 'DRY_BARGE' },
  });

  const invoiceType = await prisma.documentType.findFirst({
    where: { code: 'INVOICE' },
  });

  const packingListType = await prisma.documentType.findFirst({
    where: { code: 'PACKING_LIST' },
  });

  const exportDeclarationType = await prisma.documentType.findFirst({
    where: { code: 'EXPORT_DECLARATION' },
  });

  const billOfLadingType = await prisma.documentType.findFirst({
    where: { code: 'BILL_OF_LADING' },
  });

  const grainType = await prisma.cargoType.findFirst({
    where: { code: 'GRAIN' },
  });

  const fertilizerType = await prisma.cargoType.findFirst({
    where: { code: 'FERTILIZER' },
  });

  if (
    !dryBarge ||
    !invoiceType ||
    !packingListType ||
    !exportDeclarationType ||
    !billOfLadingType ||
    !grainType ||
    !fertilizerType
  ) {
    throw new Error('Reference data is missing. Run prisma db seed first.');
  }

  const slot1 = await prisma.slot.create({
    data: {
      portId: port.id,
      resource: 'LINE_1',
      slotType: 'BARGE',
      startAt: new Date('2026-04-06T08:00:00.000Z'),
      endAt: new Date('2026-04-06T14:00:00.000Z'),
      status: 'AVAILABLE',
    },
  });

  const slot2 = await prisma.slot.create({
    data: {
      portId: port.id,
      resource: 'LINE_1',
      slotType: 'BARGE',
      startAt: new Date('2026-04-06T14:00:00.000Z'),
      endAt: new Date('2026-04-06T20:00:00.000Z'),
      status: 'AVAILABLE',
    },
  });

  const slot3 = await prisma.slot.create({
    data: {
      portId: port.id,
      resource: 'LINE_2',
      slotType: 'BARGE',
      startAt: new Date('2026-04-07T08:00:00.000Z'),
      endAt: new Date('2026-04-07T16:00:00.000Z'),
      status: 'AVAILABLE',
    },
  });

  await prisma.slot.createMany({
    data: [
      {
        portId: port.id,
        resource: 'TRUCK_GATE_1',
        slotType: 'TRUCK',
        startAt: new Date('2026-04-06T08:00:00.000Z'),
        endAt: new Date('2026-04-06T08:30:00.000Z'),
        status: 'AVAILABLE',
      },
      {
        portId: port.id,
        resource: 'TRUCK_GATE_1',
        slotType: 'TRUCK',
        startAt: new Date('2026-04-06T08:30:00.000Z'),
        endAt: new Date('2026-04-06T09:00:00.000Z'),
        status: 'AVAILABLE',
      },
      {
        portId: port.id,
        resource: 'TRUCK_GATE_2',
        slotType: 'TRUCK',
        startAt: new Date('2026-04-06T09:00:00.000Z'),
        endAt: new Date('2026-04-06T09:30:00.000Z'),
        status: 'AVAILABLE',
      },
    ],
  });

  const truckSlot = await prisma.slot.findFirst({
    where: {
      slotType: 'TRUCK',
      resource: 'TRUCK_GATE_1',
    },
  });

  const opAwaitingArrival = await prisma.operation.create({
    data: {
      portId: port.id,
      bargeNumber: 'BG-401',
      bargeName: 'Santa Lucia',
      vesselTypeId: dryBarge.id,
      clientId: client1.id,
      status: 'PLANNED',
      cargoStatus: 'PENDING',
      documentsStatus: 'PENDING',
      arrivalStatus: 'NOT_ARRIVED',
      plannedStart: slot1.startAt,
      plannedEnd: slot1.endAt,
      note: 'Awaiting arrival',
    },
  });

  const opAwaitingDocs = await prisma.operation.create({
    data: {
      portId: port.id,
      bargeNumber: 'BG-402',
      bargeName: 'Rio Verde',
      vesselTypeId: dryBarge.id,
      clientId: client1.id,
      status: 'PLANNED',
      cargoStatus: 'READY',
      documentsStatus: 'PENDING',
      arrivalStatus: 'ARRIVED',
      arrivedAt: new Date('2026-04-05T18:00:00.000Z'),
      slotId: slot1.id,
      plannedStart: slot1.startAt,
      plannedEnd: slot1.endAt,
      note: 'Arrived, waiting for documents',
    },
  });

  const opAwaitingCargo = await prisma.operation.create({
    data: {
      portId: port.id,
      bargeNumber: 'BG-403',
      bargeName: 'Gran Rio',
      vesselTypeId: dryBarge.id,
      clientId: client2.id,
      status: 'BERTH_ASSIGNED',
      cargoStatus: 'PENDING',
      documentsStatus: 'READY',
      arrivalStatus: 'ARRIVED',
      arrivedAt: new Date('2026-04-05T20:00:00.000Z'),
      slotId: slot2.id,
      plannedStart: slot2.startAt,
      plannedEnd: slot2.endAt,
      note: 'Arrived, waiting for cargo',
    },
  });

  const opReady = await prisma.operation.create({
    data: {
      portId: port.id,
      bargeNumber: 'BG-404',
      bargeName: 'Parana Star',
      vesselTypeId: dryBarge.id,
      clientId: client2.id,
      status: 'READY_TO_START',
      cargoStatus: 'READY',
      documentsStatus: 'READY',
      arrivalStatus: 'ARRIVED',
      arrivedAt: new Date('2026-04-05T21:00:00.000Z'),
      slotId: slot3.id,
      plannedStart: slot3.startAt,
      plannedEnd: slot3.endAt,
      note: 'Ready for queue',
    },
  });

  const opInProgress = await prisma.operation.create({
    data: {
      portId: port.id,
      bargeNumber: 'BG-405',
      bargeName: 'Delta One',
      vesselTypeId: dryBarge.id,
      clientId: client1.id,
      status: 'IN_PROGRESS',
      cargoStatus: 'READY',
      documentsStatus: 'READY',
      arrivalStatus: 'ARRIVED',
      arrivedAt: new Date('2026-04-05T07:00:00.000Z'),
      actualStart: new Date('2026-04-06T08:15:00.000Z'),
      note: 'Currently loading',
    },
  });

  const opCompleted = await prisma.operation.create({
    data: {
      portId: port.id,
      bargeNumber: 'BG-406',
      bargeName: 'Delta Two',
      vesselTypeId: dryBarge.id,
      clientId: client2.id,
      status: 'COMPLETED',
      cargoStatus: 'READY',
      documentsStatus: 'READY',
      arrivalStatus: 'ARRIVED',
      arrivedAt: new Date('2026-04-04T07:00:00.000Z'),
      actualStart: new Date('2026-04-04T08:00:00.000Z'),
      actualFinish: new Date('2026-04-04T14:00:00.000Z'),
      note: 'Completed successfully',
    },
  });

  const opOnHold = await prisma.operation.create({
    data: {
      portId: port.id,
      bargeNumber: 'BG-407',
      bargeName: 'Hold Runner',
      vesselTypeId: dryBarge.id,
      clientId: client1.id,
      status: 'PAUSED',
      cargoStatus: 'PENDING',
      documentsStatus: 'PENDING',
      arrivalStatus: 'ARRIVED',
      arrivedAt: new Date('2026-04-05T10:00:00.000Z'),
      note: 'On hold due to missing package',
    },
  });

  if (truckSlot) {
    await prisma.truckVisit.create({
      data: {
        portId: port.id,
        clientId: client1.id,
        slotId: truckSlot.id,
        cargoTypeId: grainType.id,
        truckNumber: 'TRK-1001',
        trailerNumber: 'TRL-88',
        driverName: 'Juan Perez',
        driverDocument: 'DRV-123456',
        cargoDescription: 'Bagged grain shipment',
        referenceNumber: 'TV-2026-001',
        status: 'SCHEDULED',
        plannedArrival: truckSlot.startAt,
        note: 'Scheduled truck visit for gate 1',
      },
    });
  }

  // Documents for awaiting docs
  await prisma.operationDocument.createMany({
    data: [
      {
        operationId: opAwaitingDocs.id,
        documentTypeId: invoiceType.id,
        title: 'Invoice BG-402',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
      {
        operationId: opAwaitingDocs.id,
        documentTypeId: packingListType.id,
        title: 'Packing List BG-402',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
    ],
  });

  // Documents for awaiting cargo
  await prisma.operationDocument.createMany({
    data: [
      {
        operationId: opAwaitingCargo.id,
        documentTypeId: invoiceType.id,
        title: 'Invoice BG-403',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
      {
        operationId: opAwaitingCargo.id,
        documentTypeId: packingListType.id,
        title: 'Packing List BG-403',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
      {
        operationId: opAwaitingCargo.id,
        documentTypeId: exportDeclarationType.id,
        title: 'Export Declaration BG-403',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
      {
        operationId: opAwaitingCargo.id,
        documentTypeId: billOfLadingType.id,
        title: 'Bill of Lading BG-403',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
    ],
  });

  // Documents for ready
  await prisma.operationDocument.createMany({
    data: [
      {
        operationId: opReady.id,
        documentTypeId: invoiceType.id,
        title: 'Invoice BG-404',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
      {
        operationId: opReady.id,
        documentTypeId: packingListType.id,
        title: 'Packing List BG-404',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
      {
        operationId: opReady.id,
        documentTypeId: exportDeclarationType.id,
        title: 'Export Declaration BG-404',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
      {
        operationId: opReady.id,
        documentTypeId: billOfLadingType.id,
        title: 'Bill of Lading BG-404',
        status: 'VERIFIED',
        verifiedAt: new Date(),
      },
    ],
  });

  // Cargo for awaiting docs
  await prisma.operationCargoItem.create({
    data: {
      operationId: opAwaitingDocs.id,
      cargoTypeId: grainType.id,
      title: 'Corn batch BG-402',
      quantity: '1000',
      unit: 'tons',
      status: 'READY',
      readyAt: new Date(),
    },
  });

  // Cargo for awaiting cargo
  await prisma.operationCargoItem.create({
    data: {
      operationId: opAwaitingCargo.id,
      cargoTypeId: fertilizerType.id,
      title: 'Fertilizer batch BG-403',
      quantity: '800',
      unit: 'tons',
      status: 'PENDING',
    },
  });

  // Cargo for ready
  await prisma.operationCargoItem.create({
    data: {
      operationId: opReady.id,
      cargoTypeId: grainType.id,
      title: 'Soy batch BG-404',
      quantity: '1500',
      unit: 'tons',
      status: 'READY',
      readyAt: new Date(),
    },
  });

  // Audit examples
  await prisma.auditLog.createMany({
    data: [
      {
        operationId: opReady.id,
        action: 'OPERATION_CREATED',
        actorType: 'SYSTEM',
        message: 'Demo operation created',
      },
      {
        operationId: opReady.id,
        action: 'OPERATION_UPDATED',
        actorType: 'SYSTEM',
        message: 'Slot assigned to operation',
      },
      {
        operationId: opInProgress.id,
        action: 'OPERATION_STARTED',
        actorType: 'SYSTEM',
        message: 'Operation started',
      },
      {
        operationId: opCompleted.id,
        action: 'OPERATION_COMPLETED',
        actorType: 'SYSTEM',
        message: 'Operation completed',
      },
      {
        operationId: opOnHold.id,
        action: 'OPERATION_ON_HOLD',
        actorType: 'SYSTEM',
        message: 'Operation moved to ON_HOLD',
      },
    ],
  });

  // slot states for demo consistency
  await prisma.slot.update({
    where: { id: slot1.id },
    data: { status: 'RESERVED' },
  });

  await prisma.slot.update({
    where: { id: slot2.id },
    data: { status: 'RESERVED' },
  });

  await prisma.slot.update({
    where: { id: slot3.id },
    data: { status: 'RESERVED' },
  });

  console.log('Demo data created');
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
