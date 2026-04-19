import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateWebhookEndpointDto } from './dto/create-webhook-endpoint.dto';

@Injectable()
export class WebhooksService {
  constructor(private readonly prisma: PrismaService) {}

  async createEndpoint(dto: CreateWebhookEndpointDto) {
    const endpoint = await this.prisma.webhookEndpoint.create({
      data: {
        description: dto.description,
        url: dto.url,
        secret: dto.secret,
        timeoutSeconds: dto.timeoutSeconds ?? 10,
        isActive: dto.isActive ?? true,
        events: {
          create: dto.events.map((event) => ({
            event,
          })),
        },
      },
      select: {
        id: true,
        description: true,
        url: true,
        timeoutSeconds: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        secret: true,
        events: true,
      },
    });

    return this.toPublicEndpoint(endpoint);
  }

  async findAllEndpoints() {
    const endpoints = await this.prisma.webhookEndpoint.findMany({
      select: {
        id: true,
        description: true,
        url: true,
        timeoutSeconds: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        secret: true,
        events: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return endpoints.map((endpoint) => this.toPublicEndpoint(endpoint));
  }

  async findDeliveries() {
    return this.prisma.webhookDelivery.findMany({
      include: {
        endpoint: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
      take: 100,
    });
  }

  private toPublicEndpoint(endpoint: {
    id: string;
    description: string | null;
    url: string;
    timeoutSeconds: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    secret?: string | null;
    events: Array<{ id: string; endpointId: string; event: string; createdAt: Date }>;
  }) {
    const { secret, ...safeEndpoint } = endpoint;

    return {
      ...safeEndpoint,
      hasSecret: Boolean(secret),
    };
  }
}
