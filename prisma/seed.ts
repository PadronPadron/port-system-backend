import {
  ApiClientRole,
  CargoTypeCode,
  DocumentTypeCode,
  PrismaClient,
  VesselCategory,
} from '@prisma/client';
import { createHash } from 'crypto';

const prisma = new PrismaClient();

function hashApiKey(apiKey: string) {
  return createHash('sha256').update(apiKey).digest('hex');
}

async function main() {
  const vesselTypes = [
    {
      code: 'DRY_BARGE',
      name: 'Dry cargo barge',
      category: VesselCategory.DRY_CARGO_BARGE,
    },
    {
      code: 'TANK_BARGE',
      name: 'Tank barge',
      category: VesselCategory.TANK_BARGE,
    },
    {
      code: 'CONTAINER_BARGE',
      name: 'Container barge',
      category: VesselCategory.CONTAINER_BARGE,
    },
    {
      code: 'PUSH_BOAT',
      name: 'Push boat / tug',
      category: VesselCategory.PUSH_BOAT,
    },
    {
      code: 'OTHER',
      name: 'Other',
      category: VesselCategory.OTHER,
    },
  ];

  for (const vesselType of vesselTypes) {
    await prisma.vesselType.upsert({
      where: { code: vesselType.code },
      update: {
        name: vesselType.name,
        category: vesselType.category,
        isActive: true,
      },
      create: vesselType,
    });
  }

  const documentTypes = [
    { code: DocumentTypeCode.INVOICE, name: 'Commercial invoice', isRequired: true },
    { code: DocumentTypeCode.PACKING_LIST, name: 'Packing list', isRequired: true },
    { code: DocumentTypeCode.EXPORT_DECLARATION, name: 'Export declaration', isRequired: true },
    { code: DocumentTypeCode.BILL_OF_LADING, name: 'Bill of lading', isRequired: true },
    { code: DocumentTypeCode.RIVER_MANIFEST, name: 'River manifest', isRequired: false },
    { code: DocumentTypeCode.WEIGHT_CERTIFICATE, name: 'Weight certificate', isRequired: false },
    { code: DocumentTypeCode.QUALITY_CERTIFICATE, name: 'Quality certificate', isRequired: false },
    { code: DocumentTypeCode.ORIGIN_CERTIFICATE, name: 'Certificate of origin', isRequired: false },
    { code: DocumentTypeCode.PORT_ENTRY_AUTHORIZATION, name: 'Port entry authorization', isRequired: false },
    { code: DocumentTypeCode.CUSTOMS_RELEASE, name: 'Customs release', isRequired: true },
    { code: DocumentTypeCode.SANITARY_CERTIFICATE, name: 'Sanitary certificate', isRequired: false },
    { code: DocumentTypeCode.DANGEROUS_GOODS_DECLARATION, name: 'Dangerous goods declaration', isRequired: false },
    { code: DocumentTypeCode.TRUCK_GATE_PASS, name: 'Truck gate pass', isRequired: false },
    { code: DocumentTypeCode.CERTIFICATE, name: 'General certificate', isRequired: false },
    { code: DocumentTypeCode.OTHER, name: 'Other', isRequired: false },
  ];

  for (const documentType of documentTypes) {
  await prisma.documentType.upsert({
    where: { code: documentType.code },
    update: {
      name: documentType.name,
      isActive: true,
      isRequired: documentType.isRequired,
    },
    create: documentType,
  });
}

  const cargoTypes = [
    { code: CargoTypeCode.SOYBEANS, name: 'Soybeans' },
    { code: CargoTypeCode.SOYBEAN_MEAL, name: 'Soybean meal' },
    { code: CargoTypeCode.CORN, name: 'Corn' },
    { code: CargoTypeCode.WHEAT, name: 'Wheat' },
    { code: CargoTypeCode.RICE, name: 'Rice' },
    { code: CargoTypeCode.SUGAR, name: 'Sugar' },
    { code: CargoTypeCode.GRAIN, name: 'Mixed grain' },
    { code: CargoTypeCode.FERTILIZER, name: 'Fertilizer' },
    { code: CargoTypeCode.CONTAINER, name: 'Containerized cargo' },
    { code: CargoTypeCode.LIQUID, name: 'Liquid cargo' },
    { code: CargoTypeCode.VEGETABLE_OIL, name: 'Vegetable oil' },
    { code: CargoTypeCode.FUEL, name: 'Fuel' },
    { code: CargoTypeCode.CLINKER, name: 'Clinker' },
    { code: CargoTypeCode.TIMBER, name: 'Timber' },
    { code: CargoTypeCode.BULK, name: 'Bulk cargo' },
    { code: CargoTypeCode.OTHER, name: 'Other' },
  ];

  for (const cargoType of cargoTypes) {
    await prisma.cargoType.upsert({
      where: { code: cargoType.code },
      update: {
        name: cargoType.name,
        isActive: true,
      },
      create: cargoType,
    });
  }

  const bootstrapApiKey = process.env.BOOTSTRAP_ADMIN_API_KEY;

  if (bootstrapApiKey) {
    await prisma.apiClient.upsert({
      where: {
        apiKeyHash: hashApiKey(bootstrapApiKey),
      },
      update: {
        name: 'Bootstrap Admin',
        role: ApiClientRole.ADMIN,
        keyPrefix: bootstrapApiKey.slice(0, 12),
        isActive: true,
      },
      create: {
        name: 'Bootstrap Admin',
        role: ApiClientRole.ADMIN,
        keyPrefix: bootstrapApiKey.slice(0, 12),
        apiKeyHash: hashApiKey(bootstrapApiKey),
        isActive: true,
      },
    });
  }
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
