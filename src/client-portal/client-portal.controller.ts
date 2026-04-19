import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CompanyUserRole } from '@prisma/client';
import { Role } from '../auth/role.enum';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { ClientPortalService } from './client-portal.service';
import { CreateClientTruckVisitRequestDto } from './dto/create-client-truck-visit-request.dto';
import { CreateCompanyUserDto } from './dto/create-company-user.dto';

type AuthenticatedRequest = Request & {
  authClient?: {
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
};

@ApiTags('Client Portal')
@UseGuards(RolesGuard)
@Controller({
  path: 'client-portal',
  version: '1',
})
export class ClientPortalController {
  constructor(private readonly clientPortalService: ClientPortalService) {}

  private getRequestedPortId(request: AuthenticatedRequest) {
    const header = request.headers['x-port-id'];
    return typeof header === 'string' ? header : null;
  }

  @ApiOperation({ summary: 'List ports available to the authenticated company' })
  @Roles(Role.CLIENT, Role.ADMIN)
  @Get('ports')
  getAvailablePorts(@Req() request: AuthenticatedRequest) {
    return this.clientPortalService.getAvailablePorts(request.authClient!);
  }

  @ApiOperation({ summary: 'Get dashboard for the authenticated client' })
  @Roles(Role.CLIENT, Role.ADMIN)
  @Get('dashboard')
  getDashboard(@Req() request: AuthenticatedRequest) {
    return this.clientPortalService.getMyDashboard(
      request.authClient!,
      this.getRequestedPortId(request),
    );
  }

  @ApiOperation({ summary: 'Get operations for the authenticated client' })
  @Roles(Role.CLIENT, Role.ADMIN)
  @Get('operations')
  getOperations(@Req() request: AuthenticatedRequest) {
    return this.clientPortalService.getMyOperations(
      request.authClient!,
      this.getRequestedPortId(request),
    );
  }

  @ApiOperation({ summary: 'Get truck visits for the authenticated client' })
  @Roles(Role.CLIENT, Role.ADMIN)
  @Get('truck-visits')
  getTruckVisits(@Req() request: AuthenticatedRequest) {
    return this.clientPortalService.getMyTruckVisits(
      request.authClient!,
      this.getRequestedPortId(request),
    );
  }

  @ApiOperation({ summary: 'Get one truck visit for the authenticated client' })
  @Roles(Role.CLIENT, Role.ADMIN)
  @Get('truck-visits/:id')
  getTruckVisitById(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.clientPortalService.getMyTruckVisitById(
      request.authClient!,
      id,
      this.getRequestedPortId(request),
    );
  }

  @ApiOperation({ summary: 'Get documents for the authenticated client' })
  @Roles(Role.CLIENT, Role.ADMIN)
  @Get('documents')
  getDocuments(@Req() request: AuthenticatedRequest) {
    return this.clientPortalService.getMyDocuments(
      request.authClient!,
      this.getRequestedPortId(request),
    );
  }

  @ApiOperation({ summary: 'Get slots for the authenticated client' })
  @Roles(Role.CLIENT, Role.ADMIN)
  @Get('slots')
  getSlots(@Req() request: AuthenticatedRequest) {
    return this.clientPortalService.getMySlots(
      request.authClient!,
      this.getRequestedPortId(request),
    );
  }

  @ApiOperation({ summary: 'Create a truck visit request from the client portal' })
  @Roles(Role.CLIENT, Role.ADMIN)
  @Post('truck-visits/request')
  createTruckVisitRequest(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateClientTruckVisitRequestDto,
  ) {
    return this.clientPortalService.createTruckVisitRequest(
      request.authClient!,
      dto,
      this.getRequestedPortId(request),
    );
  }

  @ApiOperation({ summary: 'List representative users for the authenticated company' })
  @Roles(Role.CLIENT)
  @Get('company/users')
  getCompanyUsers(@Req() request: AuthenticatedRequest) {
    return this.clientPortalService.getCompanyUsers(
      request.authClient!,
      this.getRequestedPortId(request),
    );
  }

  @ApiOperation({ summary: 'Create a representative user for the authenticated company' })
  @Roles(Role.CLIENT)
  @Post('company/users')
  createCompanyUser(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateCompanyUserDto,
  ) {
    return this.clientPortalService.createCompanyUser(
      request.authClient!,
      dto,
      this.getRequestedPortId(request),
    );
  }

  @ApiOperation({ summary: 'Deactivate a representative user from the authenticated company' })
  @Roles(Role.CLIENT)
  @Patch('company/users/:id/deactivate')
  deactivateCompanyUser(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.clientPortalService.setCompanyUserActiveState(
      request.authClient!,
      id,
      false,
    );
  }

  @ApiOperation({ summary: 'Reactivate a representative user for the authenticated company' })
  @Roles(Role.CLIENT)
  @Patch('company/users/:id/reactivate')
  reactivateCompanyUser(
    @Req() request: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.clientPortalService.setCompanyUserActiveState(
      request.authClient!,
      id,
      true,
    );
  }
}
