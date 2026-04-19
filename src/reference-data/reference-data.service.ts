import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ReferenceDataService {
  constructor(private readonly prisma: PrismaService) {}

  async getAll() {
    const [
      clients,
      vesselTypes,
      documentTypes,
      requiredDocumentTypes,
      cargoTypes,
    ] = await Promise.all([
      this.prisma.client.findMany({
        where: {
          isActive: true,
        },
        orderBy: {
          name: 'asc',
        },
      }),
      this.prisma.vesselType.findMany({
        where: {
          isActive: true,
        },
        orderBy: [
          { category: 'asc' },
          { name: 'asc' },
        ],
      }),
      this.prisma.documentType.findMany({
        where: {
          isActive: true,
        },
        orderBy: {
          name: 'asc',
        },
      }),
      this.prisma.documentType.findMany({
        where: {
          isActive: true,
          isRequired: true,
        },
        orderBy: {
          name: 'asc',
        },
      }),
      this.prisma.cargoType.findMany({
        where: {
          isActive: true,
        },
        orderBy: {
          name: 'asc',
        },
      }),
    ]);

    return {
      clients,
      vesselTypes,
      documentTypes,
      requiredDocumentTypes,
      cargoTypes,
    };
  }
}