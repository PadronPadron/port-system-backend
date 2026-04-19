import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import { RolesGuard } from '../auth/roles.guard';
import { DocumentsService } from './documents.service';
import { CreateOperationDocumentDto } from './dto/create-operation-document.dto';
import { CreateDocumentRequirementRuleDto } from './dto/create-document-requirement-rule.dto';
import { ReviewOperationDocumentDto } from './dto/review-operation-document.dto';
import { UpdateOperationDocumentDto } from './dto/update-operation-document.dto';

@ApiTags('Documents')
@UseGuards(RolesGuard)
@Controller({
  path: 'documents',
  version: '1',
})
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @ApiOperation({ summary: 'Add document to operation' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.DOCUMENTS)
  @Post()
  create(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Body() dto: CreateOperationDocumentDto,
  ) {
    return this.documentsService.create(dto, request.authClient);
  }

  @ApiOperation({ summary: 'Upload document file to operation' })
  @ApiConsumes('multipart/form-data')
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DISPATCHER, Role.DOCUMENTS)
  @UseInterceptors(FileInterceptor('file'))
  @Post('upload')
  upload(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Body() dto: CreateOperationDocumentDto,
    @UploadedFile() file: any,
  ) {
    return this.documentsService.upload(dto, file, request.authClient);
  }

  @ApiOperation({ summary: 'Get required document types' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.DOCUMENTS,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  @Get('types/required')
  findRequiredDocumentTypes() {
    return this.documentsService.findRequiredDocumentTypes();
  }

  @ApiOperation({ summary: 'Get all document types' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.DOCUMENTS,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  @Get('types')
  findDocumentTypes() {
    return this.documentsService.findDocumentTypes();
  }

  @ApiOperation({ summary: 'Create document requirement rule' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DOCUMENTS)
  @Post('requirement-rules')
  createRequirementRule(@Body() dto: CreateDocumentRequirementRuleDto) {
    return this.documentsService.createRequirementRule(dto);
  }

  @ApiOperation({ summary: 'List document requirement rules' })
  @ApiQuery({ name: 'portId', required: false })
  @Get('requirement-rules')
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.DOCUMENTS,
    Role.VIEWER,
  )
  findRequirementRules(@Query('portId') portId?: string) {
    return this.documentsService.findRequirementRules(portId);
  }

  @ApiOperation({ summary: 'List operation documents' })
  @ApiParam({ name: 'operationId', description: 'Operation ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.DOCUMENTS,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  @Get('operation/:operationId')
  findByOperation(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Param('operationId') operationId: string,
  ) {
    return this.documentsService.findByOperation(operationId, request.authClient);
  }

  @ApiOperation({ summary: 'Get calculated document requirements for operation' })
  @ApiParam({ name: 'operationId', description: 'Operation ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.DOCUMENTS,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  @Get('operation/:operationId/requirements')
  getRequirementsForOperation(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Param('operationId') operationId: string,
  ) {
    return this.documentsService.getRequirementsForOperation(
      operationId,
      request.authClient,
    );
  }

  @ApiOperation({ summary: 'Review document' })
  @ApiParam({ name: 'documentId', description: 'Document ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DOCUMENTS)
  @Patch(':documentId/review')
  reviewDocument(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Param('documentId') documentId: string,
    @Body() dto: ReviewOperationDocumentDto,
  ) {
    return this.documentsService.reviewDocument(documentId, dto, request.authClient);
  }

  @ApiOperation({ summary: 'Update document' })
  @ApiParam({ name: 'documentId', description: 'Document ID' })
  @Roles(Role.ADMIN, Role.SUPERVISOR, Role.DOCUMENTS)
  @Patch(':documentId')
  updateDocument(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Param('documentId') documentId: string,
    @Body() dto: UpdateOperationDocumentDto,
  ) {
    return this.documentsService.updateDocument(documentId, dto, request.authClient);
  }

  @ApiOperation({ summary: 'Get operation documents summary' })
  @ApiParam({ name: 'operationId', description: 'Operation ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.DOCUMENTS,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  @Get('operation/:operationId/summary')
  getOperationDocumentsSummary(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Param('operationId') operationId: string,
  ) {
    return this.documentsService.getOperationDocumentsSummary(
      operationId,
      request.authClient,
    );
  }

  @ApiOperation({ summary: 'Download document file' })
  @ApiParam({ name: 'documentId', description: 'Document ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.DOCUMENTS,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  @Get(':documentId/file')
  async downloadDocumentFile(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Param('documentId') documentId: string,
    @Res() response: any,
  ) {
    const document = await this.documentsService.findDocumentFile(
      documentId,
      request.authClient,
    );

    return response.download(
      document.storagePath!,
      document.originalFileName ?? document.title,
    );
  }

  @ApiOperation({ summary: 'List document file versions' })
  @ApiParam({ name: 'documentId', description: 'Document ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.DOCUMENTS,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  @Get(':documentId/versions')
  findDocumentVersions(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Param('documentId') documentId: string,
  ) {
    return this.documentsService.findDocumentVersions(
      documentId,
      request.authClient,
    );
  }

  @ApiOperation({ summary: 'List document reviews' })
  @ApiParam({ name: 'documentId', description: 'Document ID' })
  @Roles(
    Role.ADMIN,
    Role.SUPERVISOR,
    Role.DISPATCHER,
    Role.OPERATOR,
    Role.GATE_OPERATOR,
    Role.DOCUMENTS,
    Role.WAREHOUSE,
    Role.VIEWER,
  )
  @Get(':documentId/reviews')
  findDocumentReviews(
    @Req()
    request: Request & {
      authClient?: import('../auth/auth.service').AuthenticatedClient;
    },
    @Param('documentId') documentId: string,
  ) {
    return this.documentsService.findDocumentReviews(
      documentId,
      request.authClient,
    );
  }
}
