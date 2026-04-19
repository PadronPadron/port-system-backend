import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class VesselTypesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.vesselType.findMany({
      where: {
        isActive: true,
      },
      orderBy: [
        { category: 'asc' },
        { name: 'asc' },
      ],
    });
  }
}