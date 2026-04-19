import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiClientRole,
  CompanyBusinessRole,
  CompanyPortAccess,
  CompanyPortAccessStatus,
  CompanyUserRole,
  PortUserRole,
  Prisma,
  ServicePlan,
} from '@prisma/client';
import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateApiClientDto } from './dto/create-api-client.dto';
import { CreateClientUserDto } from './dto/create-client-user.dto';
import { ClientLoginDto } from './dto/client-login.dto';
import { ChangeClientPasswordDto } from './dto/change-client-password.dto';
import { CreateCompanyPortAccessDto } from './dto/create-company-port-access.dto';
import { OnboardClientCompanyDto } from './dto/onboard-client-company.dto';
import { PortLoginDto } from './dto/port-login.dto';
import { ChangePortPasswordDto } from './dto/change-port-password.dto';
import { CreatePortUserDto } from '../ports/dto/create-port-user.dto';
import { Role } from './role.enum';

export type AuthenticatedClient = {
  id: string;
  name: string;
  role: Role;
  portId: string | null;
  clientId: string | null;
  clientUserId?: string | null;
  portUserId?: string | null;
  login?: string | null;
  sessionId?: string | null;
  companyRole?: CompanyUserRole | null;
  authSource: 'database' | 'env' | 'session' | 'port-session';
};

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async authenticateApiKey(apiKey: string): Promise<AuthenticatedClient> {
    const normalizedKey = apiKey.trim();

    if (!normalizedKey) {
      throw new UnauthorizedException('x-api-key header is required');
    }

    const apiKeyHash = this.hashApiKey(normalizedKey);
    const apiClient = await this.prisma.apiClient.findUnique({
      where: { apiKeyHash },
    });

    if (apiClient && apiClient.isActive) {
      if (apiClient.clientId && apiClient.portId) {
        await this.ensureCompanyHasPortAccess(apiClient.clientId, apiClient.portId);
      }

      await this.prisma.apiClient.update({
        where: { id: apiClient.id },
        data: { lastUsedAt: new Date() },
      });

      return {
        id: apiClient.id,
        name: apiClient.name,
        role: this.fromApiClientRole(apiClient.role),
        portId: apiClient.portId,
        clientId: apiClient.clientId,
        clientUserId: null,
        portUserId: null,
        login: null,
        sessionId: null,
        companyRole: null,
        authSource: 'database',
      };
    }

    const fallbackApiKey = process.env.API_ACCESS_KEY?.trim();

    if (fallbackApiKey && normalizedKey === fallbackApiKey) {
      return {
        id: 'env-fallback',
        name: 'Environment fallback client',
        role: this.normalizeRole(process.env.API_ACCESS_ROLE) ?? Role.ADMIN,
        portId: null,
        clientId: null,
        clientUserId: null,
        portUserId: null,
        login: null,
        sessionId: null,
        companyRole: null,
        authSource: 'env',
      };
    }

    throw new UnauthorizedException('Invalid API access key');
  }

  async createApiClient(dto: CreateApiClientDto) {
    const client = dto.clientId ? await this.ensureClientExists(dto.clientId) : null;

    if (dto.portId) {
      await this.ensurePortExists(dto.portId);
    }

    if (dto.role === Role.CLIENT && dto.clientId && dto.portId) {
      await this.ensureCompanyHasPortAccess(dto.clientId, dto.portId);
    }

    if (dto.clientId && !dto.portId && dto.role !== Role.CLIENT) {
      throw new BadApiClientRequest(
        'Client-scoped non-client API keys must specify a portId',
      );
    }

    if (
      this.requiresPortScopedApiKey(dto.role) &&
      !dto.portId
    ) {
      throw new BadApiClientRequest(
        `Role "${dto.role}" requires a portId`,
      );
    }

    const plainApiKey = this.generatePlainApiKey();
    const apiClient = await this.prisma.apiClient.create({
      data: {
        name: dto.name,
        role: this.toApiClientRole(dto.role),
        portId: dto.portId,
        clientId: dto.clientId,
        keyPrefix: plainApiKey.slice(0, 12),
        apiKeyHash: this.hashApiKey(plainApiKey),
        isActive: dto.isActive ?? true,
      },
    });

    return {
      id: apiClient.id,
      name: apiClient.name,
      role: this.fromApiClientRole(apiClient.role),
      portId: apiClient.portId,
      clientId: apiClient.clientId,
      clientName: client?.name ?? null,
      keyPrefix: apiClient.keyPrefix,
      isActive: apiClient.isActive,
      createdAt: apiClient.createdAt,
      plainApiKey,
      warning: 'Store this API key now. It will not be shown again.',
    };
  }

  async findAllApiClients() {
    const apiClients = await this.prisma.apiClient.findMany({
      include: {
        client: true,
        port: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return apiClients.map((apiClient) => ({
      id: apiClient.id,
      name: apiClient.name,
      role: this.fromApiClientRole(apiClient.role),
      portId: apiClient.portId,
      portCode: apiClient.port?.code ?? null,
      clientId: apiClient.clientId,
      clientName: apiClient.client?.name ?? null,
      keyPrefix: apiClient.keyPrefix,
      isActive: apiClient.isActive,
      lastUsedAt: apiClient.lastUsedAt,
      createdAt: apiClient.createdAt,
      updatedAt: apiClient.updatedAt,
    }));
  }

  async createPortUser(portId: string, dto: CreatePortUserDto) {
    await this.ensurePortExists(portId);

    try {
      const plainPassword = dto.password ?? this.generateTemporaryPassword();
      const password = this.hashPassword(plainPassword);
      const user = await this.prisma.portUser.create({
        data: {
          portId,
          fullName: dto.fullName,
          email: dto.email?.trim().toLowerCase() || null,
          login: dto.login.trim().toLowerCase(),
          role: dto.role,
          passwordHash: password.hash,
          passwordSalt: password.salt,
          isActive: true,
        },
        include: {
          port: true,
        },
      });

      return {
        id: user.id,
        portId: user.portId,
        portName: user.port.name,
        fullName: user.fullName,
        email: user.email,
        login: user.login,
        role: this.fromPortUserRole(user.role),
        isActive: user.isActive,
        createdAt: user.createdAt,
        temporaryPassword: plainPassword,
        warning:
          'Store this password now or ask the staff member to change it after first sign-in.',
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Login or email is already in use');
      }

      throw error;
    }
  }

  async findPortUsers(portId: string) {
    await this.ensurePortExists(portId);

    const users = await this.prisma.portUser.findMany({
      where: { portId },
      include: {
        port: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return users.map((user) => ({
      id: user.id,
      portId: user.portId,
      portName: user.port.name,
      fullName: user.fullName,
      email: user.email,
      login: user.login,
      role: this.fromPortUserRole(user.role),
      isActive: user.isActive,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    }));
  }

  async setPortUserActiveState(portId: string, userId: string, isActive: boolean) {
    const user = await this.prisma.portUser.findFirst({
      where: {
        id: userId,
        portId,
      },
      include: {
        port: true,
      },
    });

    if (!user) {
      throw new NotFoundException(`Port staff user with id "${userId}" not found`);
    }

    const updated = await this.prisma.portUser.update({
      where: { id: userId },
      data: { isActive },
      include: {
        port: true,
      },
    });

    if (!isActive) {
      await this.prisma.portUserSession.updateMany({
        where: {
          portUserId: userId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    return {
      id: updated.id,
      portId: updated.portId,
      portName: updated.port.name,
      fullName: updated.fullName,
      email: updated.email,
      login: updated.login,
      role: this.fromPortUserRole(updated.role),
      isActive: updated.isActive,
      updatedAt: updated.updatedAt,
    };
  }

  async resetPortUserPassword(portId: string, userId: string) {
    const user = await this.prisma.portUser.findFirst({
      where: {
        id: userId,
        portId,
      },
    });

    if (!user) {
      throw new NotFoundException(`Port staff user with id "${userId}" not found`);
    }

    const temporaryPassword = this.generateTemporaryPassword();
    const password = this.hashPassword(temporaryPassword);

    await this.prisma.portUser.update({
      where: { id: userId },
      data: {
        passwordHash: password.hash,
        passwordSalt: password.salt,
      },
    });

    await this.prisma.portUserSession.updateMany({
      where: {
        portUserId: userId,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      success: true,
      temporaryPassword,
      warning: 'Store this password now. Active sessions were revoked.',
    };
  }

  async createClientUser(dto: CreateClientUserDto) {
    const client = await this.ensureClientExists(dto.clientId);
    const defaultAccess = await this.getDefaultCompanyPortAccess(client.id);
    await this.ensureClientUserCapacity(client.id, defaultAccess.maxUsers);

    try {
      const plainPassword = dto.password ?? this.generateTemporaryPassword();
      const password = this.hashPassword(plainPassword);
      const user = await this.prisma.clientUser.create({
        data: {
          clientId: dto.clientId,
          fullName: dto.fullName,
          email: dto.email?.trim().toLowerCase() || null,
          login: dto.login.trim().toLowerCase(),
          roleInCompany: dto.roleInCompany ?? CompanyUserRole.COMPANY_USER,
          passwordHash: password.hash,
          passwordSalt: password.salt,
          isActive: dto.isActive ?? true,
        },
        include: {
          client: true,
        },
      });

      return {
        id: user.id,
        clientId: user.clientId,
        clientName: user.client.name,
        fullName: user.fullName,
        email: user.email,
        login: user.login,
        roleInCompany: user.roleInCompany,
        isActive: user.isActive,
        createdAt: user.createdAt,
        temporaryPassword: plainPassword,
        warning:
          'Store this password now or ask the representative to change it after first sign-in.',
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Login or email is already in use');
      }

      throw error;
    }
  }

  async findAllClientUsers() {
    const users = await this.prisma.clientUser.findMany({
      include: {
        client: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return users.map((user) => ({
      id: user.id,
      clientId: user.clientId,
      clientName: user.client.name,
      fullName: user.fullName,
      email: user.email,
      login: user.login,
      roleInCompany: user.roleInCompany,
      isActive: user.isActive,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    }));
  }

  async setClientUserActiveState(id: string, isActive: boolean) {
    const user = await this.prisma.clientUser.findUnique({
      where: { id },
      include: {
        client: true,
      },
    });

    if (!user) {
      throw new NotFoundException(
        `Client representative with id "${id}" not found`,
      );
    }

    const updated = await this.prisma.clientUser.update({
      where: { id },
      data: {
        isActive,
      },
      include: {
        client: true,
      },
    });

    if (!isActive) {
      await this.prisma.clientPortalSession.updateMany({
        where: {
          clientUserId: id,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    return {
      id: updated.id,
      clientId: updated.clientId,
      clientName: updated.client.name,
      fullName: updated.fullName,
      email: updated.email,
      login: updated.login,
      roleInCompany: updated.roleInCompany,
      isActive: updated.isActive,
      updatedAt: updated.updatedAt,
    };
  }

  async onboardClientCompany(dto: OnboardClientCompanyDto) {
    const normalizedPortIds = Array.from(
      new Set(dto.portIds.map((portId) => portId.trim()).filter(Boolean)),
    );

    if (normalizedPortIds.length === 0) {
      throw new BadApiClientRequest('At least one portId is required');
    }

    await Promise.all(normalizedPortIds.map((portId) => this.ensurePortExists(portId)));

    const representativeLogin = dto.representativeLogin.trim().toLowerCase();
    const representativeEmail = dto.representativeEmail?.trim().toLowerCase();
    const temporaryPassword =
      dto.temporaryPassword ?? this.generateTemporaryPassword();
    const password = this.hashPassword(temporaryPassword);
    const plainApiKey = dto.createIntegrationKey
      ? this.generatePlainApiKey()
      : null;

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const company = await tx.client.create({
          data: {
            name: dto.companyName,
            code: dto.companyCode,
            companyType:
              dto.companyType ?? CompanyBusinessRole.CARGO_OWNER,
            notes: dto.companyNotes,
          },
        });

        const accesses = await Promise.all(
          normalizedPortIds.map((portId) =>
            tx.companyPortAccess.create({
              data: {
                clientId: company.id,
                portId,
                plan: (dto.plan as ServicePlan | undefined) ?? ServicePlan.BASIC,
                maxUsers: dto.maxUsers ?? 3,
                portalEnabled: true,
                status: CompanyPortAccessStatus.ACTIVE,
                isActive: true,
              },
              include: {
                port: true,
              },
            }),
          ),
        );

        const representative = await tx.clientUser.create({
          data: {
            clientId: company.id,
            fullName: dto.representativeName,
            email: representativeEmail || null,
            login: representativeLogin,
            roleInCompany: CompanyUserRole.COMPANY_ADMIN,
            passwordHash: password.hash,
            passwordSalt: password.salt,
            isActive: true,
          },
        });

        const integrationKey = plainApiKey
          ? await tx.apiClient.create({
              data: {
                name: `${dto.companyName} Integration Key`,
                role: ApiClientRole.CLIENT,
                clientId: company.id,
                keyPrefix: plainApiKey.slice(0, 12),
                apiKeyHash: this.hashApiKey(plainApiKey),
                isActive: true,
              },
            })
          : null;

        return {
          company,
          accesses,
          representative,
          integrationKey,
        };
      });

      return {
        company: {
          id: result.company.id,
          name: result.company.name,
          code: result.company.code,
          companyType: result.company.companyType,
          isActive: result.company.isActive,
          createdAt: result.company.createdAt,
        },
        portAccesses: result.accesses.map((access) => ({
          id: access.id,
          portId: access.portId,
          portCode: access.port.code,
          portName: access.port.name,
          plan: access.plan,
          maxUsers: access.maxUsers,
          portalEnabled: access.portalEnabled,
          isActive: access.isActive,
          status: access.status,
        })),
        representative: {
          id: result.representative.id,
          fullName: result.representative.fullName,
          email: result.representative.email,
          login: result.representative.login,
          roleInCompany: result.representative.roleInCompany,
          temporaryPassword,
        },
        access: {
          portalLogin: result.representative.login,
          integrationKey: plainApiKey,
        },
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Company code, representative login, or representative email is already in use',
        );
      }

      throw error;
    }
  }

  async createCompanyPortAccess(dto: CreateCompanyPortAccessDto) {
    await this.ensureClientExists(dto.clientId);
    await this.ensurePortExists(dto.portId);

    try {
      const access = await this.prisma.companyPortAccess.create({
        data: {
          clientId: dto.clientId,
          portId: dto.portId,
          plan: (dto.plan as ServicePlan | undefined) ?? ServicePlan.BASIC,
          maxUsers: dto.maxUsers ?? 3,
          portalEnabled: dto.portalEnabled ?? true,
          contractNumber: dto.contractNumber,
          status: CompanyPortAccessStatus.ACTIVE,
          isActive: true,
        },
        include: {
          client: true,
          port: true,
        },
      });

      return this.serializeCompanyPortAccess(access);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This company is already connected to the selected port',
        );
      }

      throw error;
    }
  }

  async findAllCompanyPortAccesses(clientId?: string) {
    const accesses = await this.prisma.companyPortAccess.findMany({
      where: clientId ? { clientId } : undefined,
      include: {
        client: true,
        port: true,
      },
      orderBy: [{ createdAt: 'desc' }],
    });

    return accesses.map((access) => this.serializeCompanyPortAccess(access));
  }

  async setCompanyPortAccessActiveState(id: string, isActive: boolean) {
    const access = await this.prisma.companyPortAccess.findUnique({
      where: { id },
      include: {
        client: true,
        port: true,
      },
    });

    if (!access) {
      throw new NotFoundException(`Company-port access with id "${id}" not found`);
    }

    const updated = await this.prisma.companyPortAccess.update({
      where: { id },
      data: {
        isActive,
        status: isActive
          ? CompanyPortAccessStatus.ACTIVE
          : CompanyPortAccessStatus.SUSPENDED,
      },
      include: {
        client: true,
        port: true,
      },
    });

    return this.serializeCompanyPortAccess(updated);
  }

  async loginClientUser(dto: ClientLoginDto) {
    const login = dto.login.trim().toLowerCase();
    const user = await this.prisma.clientUser.findUnique({
      where: { login },
      include: {
        client: true,
      },
    });

    if (!user || !user.isActive || !user.client.isActive) {
      throw new UnauthorizedException('Invalid login or password');
    }

    const passwordMatches = this.verifyPassword(
      dto.password,
      user.passwordSalt,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid login or password');
    }

    const availablePorts = await this.getClientAvailablePorts(user.clientId);

    if (availablePorts.length === 0) {
      throw new ForbiddenException(
        'This company does not have access to any active port',
      );
    }

    const defaultPortId = availablePorts.length === 1 ? availablePorts[0].portId : null;
    const plainToken = this.generateClientPortalToken();
    const session = await this.prisma.clientPortalSession.create({
      data: {
        clientId: user.clientId,
        clientUserId: user.id,
        selectedPortId: defaultPortId,
        tokenHash: this.hashApiKey(plainToken),
        expiresAt: this.getSessionExpiry(),
      },
    });

    return {
      accessToken: plainToken,
      tokenType: 'Bearer',
      expiresAt: session.expiresAt,
      selectedPortId: session.selectedPortId,
      availablePorts,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        login: user.login,
        roleInCompany: user.roleInCompany,
        clientId: user.clientId,
        clientName: user.client.name,
        companyType: user.client.companyType,
      },
    };
  }

  async loginPortUser(dto: PortLoginDto) {
    const login = dto.login.trim().toLowerCase();
    const user = await this.prisma.portUser.findUnique({
      where: { login },
      include: {
        port: true,
      },
    });

    if (!user || !user.isActive || !user.port.isActive) {
      throw new UnauthorizedException('Invalid login or password');
    }

    const passwordMatches = this.verifyPassword(
      dto.password,
      user.passwordSalt,
      user.passwordHash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid login or password');
    }

    await this.prisma.portUser.update({
      where: { id: user.id },
      data: {
        lastLoginAt: new Date(),
      },
    });

    const plainToken = this.generatePortPortalToken();
    const session = await this.prisma.portUserSession.create({
      data: {
        portId: user.portId,
        portUserId: user.id,
        tokenHash: this.hashApiKey(plainToken),
        expiresAt: this.getSessionExpiry(),
      },
    });

    return {
      accessToken: plainToken,
      tokenType: 'Bearer',
      expiresAt: session.expiresAt,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        login: user.login,
        role: this.fromPortUserRole(user.role),
        portId: user.portId,
        portName: user.port.name,
      },
    };
  }

  async selectClientPort(authClient: AuthenticatedClient, portId: string) {
    if (authClient.role !== Role.CLIENT || !authClient.sessionId || !authClient.clientId) {
      throw new ForbiddenException('Port selection is available only for signed-in client users');
    }

    const access = await this.ensureCompanyHasPortAccess(authClient.clientId, portId);

    await this.prisma.clientPortalSession.update({
      where: { id: authClient.sessionId },
      data: {
        selectedPortId: portId,
      },
    });

    return {
      success: true,
      selectedPortId: portId,
      port: {
        id: access.port.id,
        code: access.port.code,
        name: access.port.name,
      },
    };
  }

  async authenticateClientPortalToken(token: string): Promise<AuthenticatedClient> {
    const normalizedToken = token.trim();

    if (!normalizedToken) {
      throw new UnauthorizedException('Bearer token is required');
    }

    const tokenHash = this.hashApiKey(normalizedToken);
    const session = await this.prisma.clientPortalSession.findUnique({
      where: { tokenHash },
      include: {
        client: true,
        clientUser: true,
      },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      !session.client.isActive ||
      !session.clientUser.isActive
    ) {
      throw new UnauthorizedException('Invalid or expired bearer token');
    }

    if (session.selectedPortId) {
      await this.ensureCompanyHasPortAccess(session.clientId, session.selectedPortId);
    }

    await this.prisma.clientPortalSession.update({
      where: { id: session.id },
      data: {
        lastUsedAt: new Date(),
      },
    });

    return {
      id: session.clientUser.id,
      name: session.clientUser.fullName,
      role: Role.CLIENT,
      portId: session.selectedPortId,
      clientId: session.clientId,
      clientUserId: session.clientUserId,
      portUserId: null,
      login: session.clientUser.login,
      sessionId: session.id,
      companyRole: session.clientUser.roleInCompany,
      authSource: 'session',
    };
  }

  async authenticatePortPortalToken(token: string): Promise<AuthenticatedClient> {
    const normalizedToken = token.trim();

    if (!normalizedToken) {
      throw new UnauthorizedException('Bearer token is required');
    }

    const tokenHash = this.hashApiKey(normalizedToken);
    const session = await this.prisma.portUserSession.findUnique({
      where: { tokenHash },
      include: {
        port: true,
        portUser: true,
      },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= new Date() ||
      !session.port.isActive ||
      !session.portUser.isActive
    ) {
      throw new UnauthorizedException('Invalid or expired bearer token');
    }

    await this.prisma.portUserSession.update({
      where: { id: session.id },
      data: {
        lastUsedAt: new Date(),
      },
    });

    return {
      id: session.portUser.id,
      name: session.portUser.fullName,
      role: this.fromPortUserRole(session.portUser.role),
      portId: session.portId,
      clientId: null,
      clientUserId: null,
      portUserId: session.portUserId,
      login: session.portUser.login,
      sessionId: session.id,
      companyRole: null,
      authSource: 'port-session',
    };
  }

  async changeClientPassword(
    authClient: AuthenticatedClient,
    dto: ChangeClientPasswordDto,
  ) {
    if (authClient.role !== Role.CLIENT || !authClient.clientUserId) {
      throw new ForbiddenException('Password change is available only to client users');
    }

    const user = await this.prisma.clientUser.findUnique({
      where: { id: authClient.clientUserId },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Client user is not available');
    }

    const currentPasswordMatches = this.verifyPassword(
      dto.currentPassword,
      user.passwordSalt,
      user.passwordHash,
    );

    if (!currentPasswordMatches) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const nextPassword = this.hashPassword(dto.newPassword);
    await this.prisma.clientUser.update({
      where: { id: user.id },
      data: {
        passwordHash: nextPassword.hash,
        passwordSalt: nextPassword.salt,
      },
    });

    if (authClient.sessionId) {
      await this.prisma.clientPortalSession.update({
        where: { id: authClient.sessionId },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    return {
      success: true,
      message: 'Password changed successfully. Please sign in again.',
    };
  }

  async logoutClient(authClient: AuthenticatedClient) {
    if (!authClient.sessionId) {
      return {
        success: true,
      };
    }

    await this.prisma.clientPortalSession.update({
      where: { id: authClient.sessionId },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      success: true,
    };
  }

  async changePortPassword(
    authClient: AuthenticatedClient,
    dto: ChangePortPasswordDto,
  ) {
    if (!authClient.portUserId) {
      throw new ForbiddenException('Password change is available only to port staff users');
    }

    const user = await this.prisma.portUser.findUnique({
      where: { id: authClient.portUserId },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Port staff user is not available');
    }

    const currentPasswordMatches = this.verifyPassword(
      dto.currentPassword,
      user.passwordSalt,
      user.passwordHash,
    );

    if (!currentPasswordMatches) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    const nextPassword = this.hashPassword(dto.newPassword);
    await this.prisma.portUser.update({
      where: { id: user.id },
      data: {
        passwordHash: nextPassword.hash,
        passwordSalt: nextPassword.salt,
      },
    });

    if (authClient.sessionId) {
      await this.prisma.portUserSession.update({
        where: { id: authClient.sessionId },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    return {
      success: true,
      message: 'Password changed successfully. Please sign in again.',
    };
  }

  async logoutPortUser(authClient: AuthenticatedClient) {
    if (!authClient.sessionId) {
      return { success: true };
    }

    await this.prisma.portUserSession.update({
      where: { id: authClient.sessionId },
      data: {
        revokedAt: new Date(),
      },
    });

    return {
      success: true,
    };
  }

  async authenticateRequest(params: {
    apiKey?: string | null;
    bearerToken?: string | null;
  }): Promise<AuthenticatedClient> {
    if (params.apiKey?.trim()) {
      return this.authenticateApiKey(params.apiKey);
    }

    if (params.bearerToken?.trim()) {
      if (params.bearerToken.startsWith('pts_')) {
        return this.authenticatePortPortalToken(params.bearerToken);
      }

      return this.authenticateClientPortalToken(params.bearerToken);
    }

    throw new UnauthorizedException('Authentication credentials are required');
  }

  async getClientAvailablePorts(clientId: string) {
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

    return accesses.map((access) => ({
      accessId: access.id,
      portId: access.portId,
      portCode: access.port.code,
      portName: access.port.name,
      plan: access.plan,
      maxUsers: access.maxUsers,
      portalEnabled: access.portalEnabled,
    }));
  }

  async ensureCompanyHasPortAccess(clientId: string, portId: string) {
    const access = await this.prisma.companyPortAccess.findFirst({
      where: {
        clientId,
        portId,
        isActive: true,
        status: CompanyPortAccessStatus.ACTIVE,
      },
      include: {
        port: true,
      },
    });

    if (!access) {
      throw new ForbiddenException(
        `Company with id "${clientId}" does not have active access to port "${portId}"`,
      );
    }

    return access;
  }

  async getCurrentAuthContext(authClient: AuthenticatedClient) {
    if (authClient.role === Role.CLIENT && authClient.clientId) {
      return {
        authSource: authClient.authSource,
        role: authClient.role,
        selectedPortId: authClient.portId,
        clientId: authClient.clientId,
        clientUserId: authClient.clientUserId ?? null,
        login: authClient.login ?? null,
        availablePorts: await this.getClientAvailablePorts(authClient.clientId),
      };
    }

    if (authClient.portUserId) {
      const user = await this.prisma.portUser.findUnique({
        where: { id: authClient.portUserId },
        include: {
          port: true,
        },
      });

      if (!user) {
        throw new UnauthorizedException('Port staff user not found');
      }

      return {
        authSource: authClient.authSource,
        role: authClient.role,
        portId: authClient.portId,
        portUserId: authClient.portUserId,
        login: authClient.login ?? null,
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          role: this.fromPortUserRole(user.role),
        },
        port: {
          id: user.port.id,
          code: user.port.code,
          name: user.port.name,
          timezone: user.port.timezone,
        },
      };
    }

    return {
      authSource: authClient.authSource,
      role: authClient.role,
      portId: authClient.portId,
      clientId: authClient.clientId,
      name: authClient.name,
    };
  }

  private serializeCompanyPortAccess(
    access: CompanyPortAccess & {
      client: { name: string };
      port: { code: string; name: string };
    },
  ) {
    return {
      id: access.id,
      clientId: access.clientId,
      clientName: access.client.name,
      portId: access.portId,
      portCode: access.port.code,
      portName: access.port.name,
      plan: access.plan,
      maxUsers: access.maxUsers,
      portalEnabled: access.portalEnabled,
      contractNumber: access.contractNumber,
      status: access.status,
      isActive: access.isActive,
      createdAt: access.createdAt,
      updatedAt: access.updatedAt,
    };
  }

  private generatePlainApiKey() {
    return `psk_${randomBytes(24).toString('hex')}`;
  }

  private generateClientPortalToken() {
    return `cpt_${randomBytes(32).toString('hex')}`;
  }

  private generatePortPortalToken() {
    return `pts_${randomBytes(32).toString('hex')}`;
  }

  private generateTemporaryPassword() {
    return `Temp${randomBytes(6).toString('hex')}A1`;
  }

  private hashApiKey(apiKey: string) {
    return createHash('sha256').update(apiKey).digest('hex');
  }

  private hashPassword(password: string) {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');

    return {
      salt,
      hash,
    };
  }

  private verifyPassword(password: string, salt: string, hash: string) {
    const incomingHash = scryptSync(password, salt, 64);
    const storedHash = Buffer.from(hash, 'hex');

    if (incomingHash.length !== storedHash.length) {
      return false;
    }

    return timingSafeEqual(incomingHash, storedHash);
  }

  private getSessionExpiry() {
    return new Date(Date.now() + 1000 * 60 * 60 * 24 * 14);
  }

  private async ensureClientExists(clientId: string) {
    const client = await this.prisma.client.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      throw new NotFoundException(`Client company with id "${clientId}" not found`);
    }

    return client;
  }

  private async ensurePortExists(portId: string) {
    const port = await this.prisma.port.findUnique({
      where: { id: portId },
    });

    if (!port) {
      throw new NotFoundException(`Port with id "${portId}" not found`);
    }
  }

  private async getDefaultCompanyPortAccess(clientId: string) {
    const access = await this.prisma.companyPortAccess.findFirst({
      where: {
        clientId,
        isActive: true,
        status: CompanyPortAccessStatus.ACTIVE,
      },
      orderBy: [{ createdAt: 'asc' }],
    });

    if (!access) {
      throw new ForbiddenException(
        'Client company does not have any active port access',
      );
    }

    return access;
  }

  private async ensureClientUserCapacity(clientId: string, maxUsers: number) {
    const activeUsers = await this.prisma.clientUser.count({
      where: {
        clientId,
        isActive: true,
      },
    });

    if (activeUsers >= maxUsers) {
      throw new ConflictException(
        `User limit reached for this client company. Max users: ${maxUsers}`,
      );
    }
  }

  private requiresPortScopedApiKey(role: Role) {
    return [
      Role.SUPERVISOR,
      Role.DISPATCHER,
      Role.OPERATOR,
      Role.GATE_OPERATOR,
      Role.WAREHOUSE,
      Role.DOCUMENTS,
    ].includes(role);
  }

  private fromPortUserRole(role: PortUserRole): Role {
    switch (role) {
      case PortUserRole.SUPERVISOR:
        return Role.SUPERVISOR;
      case PortUserRole.DISPATCHER:
        return Role.DISPATCHER;
      case PortUserRole.OPERATOR:
        return Role.OPERATOR;
      case PortUserRole.GATE_OPERATOR:
        return Role.GATE_OPERATOR;
      case PortUserRole.WAREHOUSE:
        return Role.WAREHOUSE;
      case PortUserRole.DOCUMENTS:
        return Role.DOCUMENTS;
      case PortUserRole.VIEWER:
        return Role.VIEWER;
      default:
        return Role.VIEWER;
    }
  }

  private toApiClientRole(role: Role): ApiClientRole {
    switch (role) {
      case Role.ADMIN:
        return ApiClientRole.ADMIN;
      case Role.SUPERVISOR:
        return ApiClientRole.SUPERVISOR;
      case Role.DISPATCHER:
        return ApiClientRole.DISPATCHER;
      case Role.OPERATOR:
        return ApiClientRole.OPERATOR;
      case Role.GATE_OPERATOR:
        return ApiClientRole.GATE_OPERATOR;
      case Role.WAREHOUSE:
        return ApiClientRole.WAREHOUSE;
      case Role.DOCUMENTS:
        return ApiClientRole.DOCUMENTS;
      case Role.CLIENT:
        return ApiClientRole.CLIENT;
      case Role.VIEWER:
        return ApiClientRole.VIEWER;
    }
  }

  private fromApiClientRole(role: ApiClientRole): Role {
    switch (role) {
      case ApiClientRole.ADMIN:
        return Role.ADMIN;
      case ApiClientRole.SUPERVISOR:
        return Role.SUPERVISOR;
      case ApiClientRole.DISPATCHER:
        return Role.DISPATCHER;
      case ApiClientRole.OPERATOR:
        return Role.OPERATOR;
      case ApiClientRole.GATE_OPERATOR:
        return Role.GATE_OPERATOR;
      case ApiClientRole.WAREHOUSE:
        return Role.WAREHOUSE;
      case ApiClientRole.DOCUMENTS:
        return Role.DOCUMENTS;
      case ApiClientRole.CLIENT:
        return Role.CLIENT;
      case ApiClientRole.VIEWER:
        return Role.VIEWER;
      default:
        return Role.VIEWER;
    }
  }

  private normalizeRole(rawRole: string | undefined) {
    switch (rawRole?.trim().toLowerCase()) {
      case Role.ADMIN:
        return Role.ADMIN;
      case Role.SUPERVISOR:
      case 'supervisor':
        return Role.SUPERVISOR;
      case Role.DISPATCHER:
      case 'dispatcher':
        return Role.DISPATCHER;
      case Role.OPERATOR:
      case 'operator':
        return Role.OPERATOR;
      case Role.GATE_OPERATOR:
      case 'gate_operator':
        return Role.GATE_OPERATOR;
      case Role.WAREHOUSE:
      case 'warehouse':
        return Role.WAREHOUSE;
      case Role.DOCUMENTS:
      case 'documents':
        return Role.DOCUMENTS;
      case Role.CLIENT:
        return Role.CLIENT;
      case Role.VIEWER:
        return Role.VIEWER;
      default:
        return null;
    }
  }
}

class BadApiClientRequest extends ForbiddenException {}
