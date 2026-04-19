import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CreateApiClientDto } from './dto/create-api-client.dto';
import { AuthService } from './auth.service';
import { Role } from './role.enum';
import { Roles } from './roles.decorator';
import { RolesGuard } from './roles.guard';
import { CreateClientUserDto } from './dto/create-client-user.dto';
import { ClientLoginDto } from './dto/client-login.dto';
import { ChangeClientPasswordDto } from './dto/change-client-password.dto';
import { OnboardClientCompanyDto } from './dto/onboard-client-company.dto';
import { CreateCompanyPortAccessDto } from './dto/create-company-port-access.dto';
import { PortLoginDto } from './dto/port-login.dto';
import { ChangePortPasswordDto } from './dto/change-port-password.dto';

@ApiTags('Auth')
@Controller({
  path: 'auth',
  version: '1',
})
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @ApiOperation({ summary: 'Create a new API client key' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Post('api-clients')
  createApiClient(@Body() dto: CreateApiClientDto) {
    return this.authService.createApiClient(dto);
  }

  @ApiOperation({ summary: 'List registered API clients' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN)
  @Get('api-clients')
  findAllApiClients() {
    return this.authService.findAllApiClients();
  }

  @ApiOperation({ summary: 'Create a representative user for a client company' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post('client-users')
  createClientUser(@Body() dto: CreateClientUserDto) {
    return this.authService.createClientUser(dto);
  }

  @ApiOperation({ summary: 'List representative users for client companies' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Get('client-users')
  findAllClientUsers() {
    return this.authService.findAllClientUsers();
  }

  @ApiOperation({ summary: 'Deactivate a representative user for a client company' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch('client-users/:id/deactivate')
  deactivateClientUser(@Param('id') id: string) {
    return this.authService.setClientUserActiveState(id, false);
  }

  @ApiOperation({ summary: 'Reactivate a representative user for a client company' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Patch('client-users/:id/reactivate')
  reactivateClientUser(@Param('id') id: string) {
    return this.authService.setClientUserActiveState(id, true);
  }

  @ApiOperation({ summary: 'Onboard a client company and create its first representative user' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Post('client-companies/onboard')
  onboardClientCompany(@Body() dto: OnboardClientCompanyDto) {
    return this.authService.onboardClientCompany(dto);
  }

  @ApiOperation({ summary: 'Connect a client company to a port' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Post('client-companies/port-access')
  createCompanyPortAccess(@Body() dto: CreateCompanyPortAccessDto) {
    return this.authService.createCompanyPortAccess(dto);
  }

  @ApiOperation({ summary: 'List company-port access records' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Get('client-companies/port-access')
  findCompanyPortAccesses() {
    return this.authService.findAllCompanyPortAccesses();
  }

  @ApiOperation({ summary: 'List company-port access records for a specific client company' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER)
  @Get('client-companies/:clientId/port-access')
  findCompanyPortAccessesByClient(@Param('clientId') clientId: string) {
    return this.authService.findAllCompanyPortAccesses(clientId);
  }

  @ApiOperation({ summary: 'Deactivate company access to a port' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Patch('client-companies/port-access/:id/deactivate')
  deactivateCompanyPortAccess(@Param('id') id: string) {
    return this.authService.setCompanyPortAccessActiveState(id, false);
  }

  @ApiOperation({ summary: 'Reactivate company access to a port' })
  @UseGuards(RolesGuard)
  @Roles(Role.ADMIN, Role.SUPERVISOR)
  @Patch('client-companies/port-access/:id/reactivate')
  reactivateCompanyPortAccess(@Param('id') id: string) {
    return this.authService.setCompanyPortAccessActiveState(id, true);
  }

  @ApiOperation({ summary: 'Sign in a client company representative with login and password' })
  @Post('client-login')
  clientLogin(@Body() dto: ClientLoginDto) {
    return this.authService.loginClientUser(dto);
  }

  @ApiOperation({ summary: 'Sign in a port staff member with login and password' })
  @Post('port-login')
  portLogin(@Body() dto: PortLoginDto) {
    return this.authService.loginPortUser(dto);
  }

  @ApiOperation({ summary: 'Change password for the current client company representative' })
  @UseGuards(RolesGuard)
  @Roles(Role.CLIENT)
  @Post('client/change-password')
  changeClientPassword(
    @Req()
    request: Request & {
      authClient?: import('./auth.service').AuthenticatedClient;
    },
    @Body() dto: ChangeClientPasswordDto,
  ) {
    return this.authService.changeClientPassword(request.authClient!, dto);
  }

  @ApiOperation({ summary: 'Sign out current client company representative session' })
  @UseGuards(RolesGuard)
  @Roles(Role.CLIENT)
  @Post('client/logout')
  logoutClient(
    @Req()
    request: Request & {
      authClient?: import('./auth.service').AuthenticatedClient;
    },
  ) {
    return this.authService.logoutClient(request.authClient!);
  }

  @ApiOperation({ summary: 'Change password for the current port staff user' })
  @UseGuards(RolesGuard)
  @Roles(
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.WAREHOUSE,
    Role.DOCUMENTS,
    Role.VIEWER,
  )
  @Post('port/change-password')
  changePortPassword(
    @Req()
    request: Request & {
      authClient?: import('./auth.service').AuthenticatedClient;
    },
    @Body() dto: ChangePortPasswordDto,
  ) {
    return this.authService.changePortPassword(request.authClient!, dto);
  }

  @ApiOperation({ summary: 'Sign out current port staff session' })
  @UseGuards(RolesGuard)
  @Roles(
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.WAREHOUSE,
    Role.DOCUMENTS,
    Role.VIEWER,
  )
  @Post('port/logout')
  logoutPortUser(
    @Req()
    request: Request & {
      authClient?: import('./auth.service').AuthenticatedClient;
    },
  ) {
    return this.authService.logoutPortUser(request.authClient!);
  }

  @ApiOperation({ summary: 'Get current authenticated context' })
  @UseGuards(RolesGuard)
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.WAREHOUSE,
    Role.DOCUMENTS,
    Role.CLIENT,
    Role.VIEWER,
  )
  @Get('me')
  getCurrentAuthContext(
    @Req()
    request: Request & {
      authClient?: import('./auth.service').AuthenticatedClient;
    },
  ) {
    return this.authService.getCurrentAuthContext(request.authClient!);
  }

  @ApiOperation({ summary: 'Select the active port for the current client portal session' })
  @UseGuards(RolesGuard)
  @Roles(Role.CLIENT)
  @Post('client/select-port/:portId')
  selectClientPort(
    @Req()
    request: Request & {
      authClient?: import('./auth.service').AuthenticatedClient;
    },
    @Param('portId') portId: string,
  ) {
    return this.authService.selectClientPort(request.authClient!, portId);
  }
}
