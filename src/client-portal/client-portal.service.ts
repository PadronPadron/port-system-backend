import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  CompanyPortAccessStatus,
  CompanyUserRole,
  TruckVisitStatus,
} from '@prisma/client';
import { randomBytes, scryptSync } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '../auth/role.enum';
import { CreateClientTruckVisitRequestDto } from './dto/create-client-truck-visit-request.dto';
import { CreateCompanyUserDto } from './dto/create-company-user.dto';

type PortalAuthClient = {
  id: string;
  name: string;
  role: Role;
  portId: string | null;
  clientId: string | null;
  companyRole?: CompanyUserRole | null;
  clientUserId?: string | null;
  sessionId?: string | null;
  authSource: 'database' | 'env' | 'session';
};

@Injectable()
export class ClientPortalService {
  constructor(private readonly prisma: PrismaService) {}

  async getAvailablePorts(authClient: PortalAuthClient) {
    const clientId = this.requireClientScope(authClient);

    const accesses = await this.prisma.companyPortAccess.findMany({
      where: {
        clientId,
        isActive: true,
        status: CompanyPortAccessStatus.ACTIVE,
      },
      include: {
        port: true,
      },
      orderBy: {
        createdAt: 'asc',
      },
    });

    return {
      clientId,
      selectedPortId: authClient.portId,
      ports: accesses.map((access) => ({
        accessId: access.id,
        portId: access.portId,
        portCode: access.port.code,
        portName: access.port.name,
        plan: access.plan,
        maxUsers: access.maxUsers,
        portalEnabled: access.portalEnabled,
      })),
    };
  }

  async getMyDashboard(authClient: PortalAuthClient, requestedPortId?: string | null) {
    const clientId = this.requireClientScope(authClient);
    const access = await this.resolveClientPortContext(authClient, requestedPortId);

    const [operationsCount, truckVisitsCount, pendingDocumentsCount, truckVisitStatuses] =
      await Promise.all([
        this.prisma.operation.count({
          where: { clientId, portId: access.portId },
        }),
        this.prisma.truckVisit.count({
          where: { clientId, portId: access.portId },
        }),
        this.prisma.operationDocument.count({
          where: {
            operation: {
              clientId,
              portId: access.portId,
            },
            status: {
              in: ['NOT_UPLOADED', 'UPLOADED', 'UNDER_REVIEW', 'REJECTED', 'EXPIRED'],
            },
          },
        }),
        this.prisma.truckVisit.groupBy({
          by: ['status'],
          where: { clientId, portId: access.portId },
          _count: {
            _all: true,
          },
        }),
      ]);

    return {
      clientId,
      portId: access.portId,
      operationsCount,
      truckVisitsCount,
      pendingDocumentsCount,
      truckVisitsByStatus: truckVisitStatuses.reduce<Record<string, number>>(
        (accumulator, item) => {
          accumulator[item.status] = item._count._all;
          return accumulator;
        },
        {},
      ),
    };
  }

  async getMyOperations(authClient: PortalAuthClient, requestedPortId?: string | null) {
    const clientId = this.requireClientScope(authClient);
    const access = await this.resolveClientPortContext(authClient, requestedPortId);

    return this.prisma.operation.findMany({
      where: {
        clientId,
        portId: access.portId,
      },
      include: {
        vesselType: true,
        slot: true,
        documents: {
          include: {
            documentType: true,
          },
        },
        cargoItems: {
          include: {
            cargoType: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getMyTruckVisits(authClient: PortalAuthClient, requestedPortId?: string | null) {
    const clientId = this.requireClientScope(authClient);
    const access = await this.resolveClientPortContext(authClient, requestedPortId);

    const visits = await this.prisma.truckVisit.findMany({
      where: {
        clientId,
        portId: access.portId,
      },
      include: {
        slot: true,
        cargoType: true,
      },
      orderBy: [
        { plannedArrival: 'asc' },
        { createdAt: 'desc' },
      ],
    });

    return visits.map((visit) => ({
      ...visit,
      tracking: this.buildTruckVisitTracking(visit),
    }));
  }

  async getMyTruckVisitById(
    authClient: PortalAuthClient,
    id: string,
    requestedPortId?: string | null,
  ) {
    const clientId = this.requireClientScope(authClient);
    const access = await this.resolveClientPortContext(authClient, requestedPortId);

    const visit = await this.prisma.truckVisit.findFirst({
      where: {
        id,
        clientId,
        portId: access.portId,
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });

    if (!visit) {
      throw new NotFoundException(`Truck visit with id "${id}" not found`);
    }

    return {
      ...visit,
      tracking: this.buildTruckVisitTracking(visit),
    };
  }

  async getMyDocuments(authClient: PortalAuthClient, requestedPortId?: string | null) {
    const clientId = this.requireClientScope(authClient);
    const access = await this.resolveClientPortContext(authClient, requestedPortId);

    return this.prisma.operationDocument.findMany({
      where: {
        operation: {
          clientId,
          portId: access.portId,
        },
      },
      include: {
        operation: true,
        documentType: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getMySlots(authClient: PortalAuthClient, requestedPortId?: string | null) {
    const clientId = this.requireClientScope(authClient);
    const access = await this.resolveClientPortContext(authClient, requestedPortId);

    const [operationSlots, truckVisitSlots] = await Promise.all([
      this.prisma.slot.findMany({
        where: {
          portId: access.portId,
          operations: {
            some: {
              clientId,
            },
          },
        },
        include: {
          operations: true,
        },
        orderBy: {
          startAt: 'asc',
        },
      }),
      this.prisma.slot.findMany({
        where: {
          portId: access.portId,
          truckVisits: {
            some: {
              clientId,
            },
          },
        },
        include: {
          truckVisits: true,
        },
        orderBy: {
          startAt: 'asc',
        },
      }),
    ]);

    const merged = new Map<string, unknown>();

    for (const slot of [...operationSlots, ...truckVisitSlots]) {
      merged.set(slot.id, slot);
    }

    return Array.from(merged.values());
  }

  async createTruckVisitRequest(
    authClient: PortalAuthClient,
    dto: CreateClientTruckVisitRequestDto,
    requestedPortId?: string | null,
  ) {
    const clientId = this.requireClientScope(authClient);
    const access = await this.resolveClientPortContext(authClient, requestedPortId);

    if (dto.cargoTypeId) {
      const cargoType = await this.prisma.cargoType.findUnique({
        where: { id: dto.cargoTypeId },
      });

      if (!cargoType) {
        throw new ForbiddenException(`Cargo type with id "${dto.cargoTypeId}" not found`);
      }
    }

    return this.prisma.truckVisit.create({
      data: {
        portId: access.portId,
        clientId,
        cargoTypeId: dto.cargoTypeId,
        truckNumber: dto.truckNumber,
        trailerNumber: dto.trailerNumber,
        driverName: dto.driverName,
        driverDocument: dto.driverDocument,
        cargoDescription: dto.cargoDescription,
        referenceNumber: dto.referenceNumber,
        plannedArrival: dto.plannedArrival ? new Date(dto.plannedArrival) : null,
        note: dto.note,
        status: 'REQUESTED',
      },
      include: {
        client: true,
        slot: true,
        cargoType: true,
      },
    });
  }

  async getCompanyUsers(authClient: PortalAuthClient, requestedPortId?: string | null) {
    const company = await this.requireCompanyAdmin(authClient);
    const access = await this.resolveClientPortContext(authClient, requestedPortId);

    const users = await this.prisma.clientUser.findMany({
      where: {
        clientId: company.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      company: {
        id: company.id,
        name: company.name,
        companyType: company.companyType,
      },
      selectedPort: {
        portId: access.portId,
        plan: access.plan,
        maxUsers: access.maxUsers,
        portalEnabled: access.portalEnabled,
      },
      users,
    };
  }

  async createCompanyUser(
    authClient: PortalAuthClient,
    dto: CreateCompanyUserDto,
    requestedPortId?: string | null,
  ) {
    const company = await this.requireCompanyAdmin(authClient);
    const access = await this.resolveClientPortContext(authClient, requestedPortId);

    const activeUsers = await this.prisma.clientUser.count({
      where: {
        clientId: company.id,
        isActive: true,
      },
    });

    if (activeUsers >= access.maxUsers) {
      throw new ConflictException(
        `User limit reached for this company in the selected port. Max users: ${access.maxUsers}`,
      );
    }

    const plainPassword = dto.password ?? this.generateTemporaryPassword();
    const password = this.hashPassword(plainPassword);

    const created = await this.prisma.clientUser.create({
      data: {
        clientId: company.id,
        fullName: dto.fullName,
        email: dto.email?.trim().toLowerCase() || null,
        login: dto.login.trim().toLowerCase(),
        roleInCompany: dto.roleInCompany ?? CompanyUserRole.COMPANY_USER,
        passwordHash: password.hash,
        passwordSalt: password.salt,
        isActive: true,
      },
    });

    return {
      ...created,
      temporaryPassword: plainPassword,
      warning:
        'Store this password now or ask the representative to change it after first sign-in.',
    };
  }

  async setCompanyUserActiveState(
    authClient: PortalAuthClient,
    userId: string,
    isActive: boolean,
  ) {
    const company = await this.requireCompanyAdmin(authClient);

    const user = await this.prisma.clientUser.findFirst({
      where: {
        id: userId,
        clientId: company.id,
      },
    });

    if (!user) {
      throw new NotFoundException(
        `Client representative with id "${userId}" not found in this company`,
      );
    }

    if (user.id === authClient.clientUserId && !isActive) {
      throw new ForbiddenException('Company admin cannot deactivate their own account');
    }

    const updated = await this.prisma.clientUser.update({
      where: { id: userId },
      data: {
        isActive,
      },
    });

    if (!isActive) {
      await this.prisma.clientPortalSession.updateMany({
        where: {
          clientUserId: userId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    return updated;
  }

  private requireClientScope(authClient: PortalAuthClient) {
    if (!authClient) {
      throw new UnauthorizedException('Authenticated client context is missing');
    }

    if (authClient.role !== Role.CLIENT && authClient.role !== Role.ADMIN) {
      throw new ForbiddenException('Client portal is available only for client-scoped access');
    }

    if (!authClient.clientId) {
      throw new ForbiddenException('This API key is not linked to a client');
    }

    return authClient.clientId;
  }

  private async resolveClientPortContext(
    authClient: PortalAuthClient,
    requestedPortId?: string | null,
  ) {
    const clientId = this.requireClientScope(authClient);
    const portId = requestedPortId?.trim() || authClient.portId;

    if (!portId) {
      throw new ForbiddenException(
        'A port context is required. Provide x-port-id or select a port in the current session.',
      );
    }

    const access = await this.prisma.companyPortAccess.findFirst({
      where: {
        clientId,
        portId,
        isActive: true,
        status: CompanyPortAccessStatus.ACTIVE,
        portalEnabled: true,
      },
    });

    if (!access) {
      throw new ForbiddenException(
        `This company does not have active portal access to port "${portId}"`,
      );
    }

    return access;
  }

  private async requireCompanyAdmin(authClient: PortalAuthClient) {
    const clientId = this.requireClientScope(authClient);

    if (authClient.companyRole !== CompanyUserRole.COMPANY_ADMIN) {
      throw new ForbiddenException(
        'This action is available only to company administrators',
      );
    }

    const company = await this.prisma.client.findUnique({
      where: { id: clientId },
    });

    if (!company) {
      throw new NotFoundException(`Client company with id "${clientId}" not found`);
    }

    return company;
  }

  private hashPassword(password: string) {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');

    return {
      salt,
      hash,
    };
  }

  private generateTemporaryPassword() {
    return `Temp${randomBytes(6).toString('hex')}A1`;
  }

  private buildTruckVisitTracking(visit: {
    status: TruckVisitStatus;
    createdAt: Date;
    plannedArrival: Date | null;
    arrivedAt: Date | null;
    gateEnteredAt: Date | null;
    loadingStartedAt: Date | null;
    completedAt: Date | null;
  }) {
    const stages = [
      {
        key: 'requested',
        label: 'Request received',
        reachedAt: visit.createdAt,
        isCompleted: true,
      },
      {
        key: 'scheduled',
        label: 'Scheduled by port',
        reachedAt:
          visit.status === 'APPROVED' ||
          visit.status === 'SCHEDULED' ||
          visit.status === 'PRECHECK_PENDING' ||
          visit.status === 'ARRIVED' ||
          visit.status === 'AT_GATE' ||
          visit.status === 'SECURITY_CHECK' ||
          visit.status === 'WEIGH_IN' ||
          visit.status === 'READY_FOR_LOADING' ||
          visit.status === 'LOADING' ||
          visit.status === 'WEIGH_OUT' ||
          visit.status === 'COMPLETED'
            ? visit.plannedArrival
            : null,
        isCompleted:
          visit.status === 'APPROVED' ||
          visit.status === 'SCHEDULED' ||
          visit.status === 'PRECHECK_PENDING' ||
          visit.status === 'ARRIVED' ||
          visit.status === 'AT_GATE' ||
          visit.status === 'SECURITY_CHECK' ||
          visit.status === 'WEIGH_IN' ||
          visit.status === 'READY_FOR_LOADING' ||
          visit.status === 'LOADING' ||
          visit.status === 'WEIGH_OUT' ||
          visit.status === 'COMPLETED',
      },
      {
        key: 'arrived',
        label: 'Arrived at terminal',
        reachedAt: visit.arrivedAt,
        isCompleted:
          visit.status === 'PRECHECK_PENDING' ||
          visit.status === 'ARRIVED' ||
          visit.status === 'AT_GATE' ||
          visit.status === 'SECURITY_CHECK' ||
          visit.status === 'WEIGH_IN' ||
          visit.status === 'READY_FOR_LOADING' ||
          visit.status === 'LOADING' ||
          visit.status === 'WEIGH_OUT' ||
          visit.status === 'COMPLETED',
      },
      {
        key: 'gate',
        label: 'Entered gate',
        reachedAt: visit.gateEnteredAt,
        isCompleted:
          visit.status === 'AT_GATE' ||
          visit.status === 'SECURITY_CHECK' ||
          visit.status === 'WEIGH_IN' ||
          visit.status === 'READY_FOR_LOADING' ||
          visit.status === 'LOADING' ||
          visit.status === 'WEIGH_OUT' ||
          visit.status === 'COMPLETED',
      },
      {
        key: 'security',
        label: 'Security and pre-check complete',
        reachedAt:
          visit.status === 'SECURITY_CHECK' ||
          visit.status === 'WEIGH_IN' ||
          visit.status === 'READY_FOR_LOADING' ||
          visit.status === 'LOADING' ||
          visit.status === 'WEIGH_OUT' ||
          visit.status === 'COMPLETED'
            ? visit.gateEnteredAt
            : null,
        isCompleted:
          visit.status === 'SECURITY_CHECK' ||
          visit.status === 'WEIGH_IN' ||
          visit.status === 'READY_FOR_LOADING' ||
          visit.status === 'LOADING' ||
          visit.status === 'WEIGH_OUT' ||
          visit.status === 'COMPLETED',
      },
      {
        key: 'weighIn',
        label: 'Weigh-in completed',
        reachedAt:
          visit.status === 'WEIGH_IN' ||
          visit.status === 'READY_FOR_LOADING' ||
          visit.status === 'LOADING' ||
          visit.status === 'WEIGH_OUT' ||
          visit.status === 'COMPLETED'
            ? visit.gateEnteredAt
            : null,
        isCompleted:
          visit.status === 'WEIGH_IN' ||
          visit.status === 'READY_FOR_LOADING' ||
          visit.status === 'LOADING' ||
          visit.status === 'WEIGH_OUT' ||
          visit.status === 'COMPLETED',
      },
      {
        key: 'loading',
        label: 'Loading in progress',
        reachedAt: visit.loadingStartedAt,
        isCompleted:
          visit.status === 'LOADING' ||
          visit.status === 'WEIGH_OUT' ||
          visit.status === 'COMPLETED',
      },
      {
        key: 'weighOut',
        label: 'Weigh-out completed',
        reachedAt:
          visit.status === 'WEIGH_OUT' || visit.status === 'COMPLETED'
            ? visit.completedAt
            : null,
        isCompleted:
          visit.status === 'WEIGH_OUT' || visit.status === 'COMPLETED',
      },
      {
        key: 'completed',
        label: 'Visit completed',
        reachedAt: visit.completedAt,
        isCompleted: visit.status === 'COMPLETED',
      },
    ];

    return stages;
  }
}
