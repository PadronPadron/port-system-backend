import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { OperationsModule } from './operations/operations.module';
import { VesselTypesModule } from './vessel-types/vessel-types.module';
import { ClientsModule } from './clients/clients.module';
import { SlotsModule } from './slots/slots.module';
import { DocumentsModule } from './documents/documents.module';
import { WarehouseModule } from './warehouse/warehouse.module';
import { ReferenceDataModule } from './reference-data/reference-data.module';
import { WebhooksModule } from './webhooks/webhooks.module';
import { TruckVisitsModule } from './truck-visits/truck-visits.module';
import { ClientPortalModule } from './client-portal/client-portal.module';
import { PortsModule } from './ports/ports.module';
import { BerthsModule } from './berths/berths.module';
import { ResourcesModule } from './resources/resources.module';
import { QueueModule } from './queue/queue.module';
import { AlertsModule } from './alerts/alerts.module';
import { IncidentsModule } from './incidents/incidents.module';
import { ShiftsModule } from './shifts/shifts.module';
import { KpiModule } from './kpi/kpi.module';
import { ConvoysModule } from './convoys/convoys.module';

@Module({
  imports: [
    PrismaModule,
    AuditModule,
    AuthModule,
    OperationsModule,
    VesselTypesModule,
    ClientsModule,
    SlotsModule,
    DocumentsModule,
    WarehouseModule,
    ReferenceDataModule,
    WebhooksModule,
    TruckVisitsModule,
    ClientPortalModule,
    PortsModule,
    BerthsModule,
    ResourcesModule,
    QueueModule,
    AlertsModule,
    IncidentsModule,
    ShiftsModule,
    KpiModule,
    ConvoysModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
