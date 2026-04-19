import { Injectable, NotFoundException } from '@nestjs/common';
import { createHmac } from 'crypto';
import { Prisma, WebhookEvent } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class WebhookDispatcherService {
  constructor(private readonly prisma: PrismaService) {}

  async dispatch(event: WebhookEvent, payload: unknown) {
    const portId =
      payload && typeof payload === 'object' && 'portId' in payload
        ? (payload as { portId?: string | null }).portId ?? null
        : null;

    const endpoints = await this.prisma.webhookEndpoint.findMany({
      where: {
        isActive: true,
        ...(portId
          ? {
              OR: [{ portId }, { portId: null }],
            }
          : {}),
        events: {
          some: {
            event,
          },
        },
      },
      select: {
        id: true,
        url: true,
        secret: true,
        timeoutSeconds: true,
      },
    });

    for (const endpoint of endpoints) {
      await this.dispatchToEndpoint(endpoint, event, payload);
    }
  }

  async retryDelivery(deliveryId: string) {
    const delivery = await this.prisma.webhookDelivery.findUnique({
      where: { id: deliveryId },
      include: {
        endpoint: {
          select: {
            id: true,
            url: true,
            secret: true,
            timeoutSeconds: true,
          },
        },
      },
    });

    if (!delivery) {
      throw new NotFoundException(`Webhook delivery with id "${deliveryId}" not found`);
    }

    return this.dispatchToEndpoint(
      delivery.endpoint,
      delivery.event,
      delivery.payload,
    );
  }

  private async dispatchToEndpoint(
    endpoint: {
      id: string;
      url: string;
      secret: string | null;
      timeoutSeconds: number;
    },
    event: WebhookEvent,
    payload: unknown,
  ) {
    const delivery = await this.prisma.webhookDelivery.create({
      data: {
        endpointId: endpoint.id,
        event,
        payload: payload as Prisma.InputJsonValue,
      },
    });

    const occurredAt = new Date().toISOString();
    const requestBody = JSON.stringify({
      deliveryId: delivery.id,
      event,
      occurredAt,
      payload,
    });

    const signature = endpoint.secret
      ? this.signPayload(endpoint.secret, occurredAt, requestBody)
      : null;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'PortSystem-Webhooks/1.0',
      'x-webhook-id': delivery.id,
      'x-webhook-event': event,
      'x-webhook-timestamp': occurredAt,
    };

    if (signature) {
      headers['x-webhook-signature'] = signature;
    }

    try {
      const res = await fetch(endpoint.url, {
        method: 'POST',
        headers,
        body: requestBody,
        signal: AbortSignal.timeout(endpoint.timeoutSeconds * 1000),
      });

      const responseText = this.truncateText(await res.text());
      const isSuccess = res.ok;

      await this.prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: isSuccess ? 'SUCCESS' : 'FAILED',
          requestHeaders: headers as Prisma.InputJsonValue,
          responseCode: res.status,
          responseBody: responseText,
          errorMessage: isSuccess
            ? null
            : `Endpoint responded with HTTP ${res.status}`,
          deliveredAt: isSuccess ? new Date() : null,
        },
      });

      return {
        deliveryId: delivery.id,
        status: isSuccess ? 'SUCCESS' : 'FAILED',
        responseCode: res.status,
      };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown webhook delivery error';

      await this.prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: 'FAILED',
          requestHeaders: headers as Prisma.InputJsonValue,
          errorMessage: this.truncateText(message),
        },
      });

      return {
        deliveryId: delivery.id,
        status: 'FAILED',
        responseCode: null,
      };
    }
  }

  private signPayload(secret: string, timestamp: string, requestBody: string) {
    const digest = createHmac('sha256', secret)
      .update(`${timestamp}.${requestBody}`)
      .digest('hex');

    return `sha256=${digest}`;
  }

  private truncateText(value: string, maxLength = 4000) {
    if (value.length <= maxLength) {
      return value;
    }

    return `${value.slice(0, maxLength)}...`;
  }
}
