import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.auditLog.deleteMany();
  await prisma.operationDocument.deleteMany();
  await prisma.operationCargoItem.deleteMany();
  await prisma.operation.deleteMany();
  await prisma.slot.deleteMany();
  await prisma.client.deleteMany({
    where: {
      code: {
        in: ['AGRO_EXPORT'],
      },
    },
  });

  console.log('Operational test data cleared');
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