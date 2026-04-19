import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import { RolesGuard } from '../auth/roles.guard';
import { CreateWebhookEndpointDto } from './dto/create-webhook-endpoint.dto';
import { WebhookDispatcherService } from './webhook-dispatcher.service';
import { WebhooksService } from './webhooks.service';

@ApiTags('Webhooks')
@UseGuards(RolesGuard)
@Controller({
  path: 'webhooks',
  version: '1',
})
export class WebhooksController {
  constructor(
    private readonly webhooksService: WebhooksService,
    private readonly webhookDispatcher: WebhookDispatcherService,
  ) {}

  @ApiOperation({ summary: 'Register a webhook endpoint' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Post('endpoints')
  createEndpoint(@Body() dto: CreateWebhookEndpointDto) {
    return this.webhooksService.createEndpoint(dto);
  }

  @ApiOperation({ summary: 'List webhook endpoints' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.VIEWER)
  @Get('endpoints')
  findAllEndpoints() {
    return this.webhooksService.findAllEndpoints();
  }

  @ApiOperation({ summary: 'List webhook deliveries' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.VIEWER)
  @Get('deliveries')
  findDeliveries() {
    return this.webhooksService.findDeliveries();
  }

  @ApiOperation({ summary: 'Retry a failed or previous webhook delivery' })
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Post('deliveries/:deliveryId/retry')
  retryDelivery(@Param('deliveryId') deliveryId: string) {
    return this.webhookDispatcher.retryDelivery(deliveryId);
  }
}
