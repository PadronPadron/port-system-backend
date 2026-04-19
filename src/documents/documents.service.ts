import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { mkdir, writeFile } from 'fs/promises';
import { basename, extname, join } from 'path';
import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { resolveOperationStatus } from '../operations/operation-status.util';
import { AuthenticatedClient } from '../auth/auth.service';
import { Role } from '../auth/role.enum';
import { CreateOperationDocumentDto } from './dto/create-operation-document.dto';
import { ReviewOperationDocumentDto } from './dto/review-operation-document.dto';
import { UpdateOperationDocumentDto } from './dto/update-operation-document.dto';
import { CreateDocumentRequirementRuleDto } from './dto/create-document-requirement-rule.dto';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private async ensureOperationExists(
    operationId: string,
    authClient?: AuthenticatedClient,
  ) {
    const operation = await this.prisma.operation.findUnique({
      where: { id: operationId },
    });

    if (!operation) {
      throw new NotFoundException(`Operation with id "${operationId}" not found`);
    }

    if (authClient) {
      await this.assertOperationAccess(operation.portId, operation.clientId, authClient);
    }

    return operation;
  }

  private async assertOperationAccess(
    operationPortId: string,
    operationClientId: string | null,
    authClient: AuthenticatedClient,
  ) {
    if (authClient.role === Role.ADMIN) {
      return;
    }

    if (authClient.role === Role.CLIENT) {
      if (!authClient.clientId || authClient.clientId !== operationClientId) {
        throw new ForbiddenException('Client access is limited to company-owned operations');
      }

      if (!authClient.portId) {
        throw new ForbiddenException('Client access requires an active port context');
      }

      const access = await this.prisma.companyPortAccess.findFirst({
        where: {
          clientId: authClient.clientId,
          portId: authClient.portId,
          isActive: true,
          status: 'ACTIVE',
          portalEnabled: true,
        },
      });

      if (!access || authClient.portId !== operationPortId) {
        throw new ForbiddenException('Client access is limited to the selected port');
      }

      return;
    }

    if (!authClient.portId || authClient.portId !== operationPortId) {
      throw new ForbiddenException('This action is limited to the authenticated port');
    }
  }

  private async recalculateOperationDocumentsStatus(operationId: string) {
    const documents = await this.prisma.operationDocument.findMany({
      where: { operationId },
      include: {
        documentType: true,
      },
    });

    const requiredDocumentTypes = await this.getRequiredDocumentTypesForOperation(
      operationId,
    );

    const operationHasDocuments = documents.length > 0;

    const uploadedRequiredTypeIds = new Set(
      documents
        .filter((doc) =>
          ['UPLOADED', 'UNDER_REVIEW', 'VERIFIED', 'WAIVED'].includes(doc.status),
        )
        .map((doc) => doc.documentTypeId),
    );

    const allRequiredDocumentsPresent =
      requiredDocumentTypes.length > 0 &&
      requiredDocumentTypes.every((docType) =>
        uploadedRequiredTypeIds.has(docType.id),
      );

    const allDocumentsVerified =
      operationHasDocuments &&
      documents.every((doc) =>
        ['VERIFIED', 'WAIVED'].includes(doc.status),
      );

    const nextDocumentsStatus =
      allRequiredDocumentsPresent && allDocumentsVerified ? 'READY' : 'PENDING';

    const operation = await this.prisma.operation.findUnique({
      where: { id: operationId },
    });

    if (!operation) {
      throw new NotFoundException(`Operation with id "${operationId}" not found`);
    }

    const nextOperationStatus = resolveOperationStatus({
      arrivalStatus: operation.arrivalStatus,
      cargoStatus: operation.cargoStatus,
      documentsStatus: nextDocumentsStatus,
      currentStatus: operation.status,
    });

    await this.prisma.operation.update({
      where: { id: operationId },
      data: {
        documentsStatus: nextDocumentsStatus,
        status: nextOperationStatus,
      },
    });
  }

  async create(dto: CreateOperationDocumentDto, authClient?: AuthenticatedClient) {
    await this.ensureOperationExists(dto.operationId, authClient);

    const documentType = await this.prisma.documentType.findUnique({
      where: { id: dto.documentTypeId },
    });

    if (!documentType) {
      throw new NotFoundException(
        `DocumentType with id "${dto.documentTypeId}" not found`,
      );
    }

    const document = await this.prisma.operationDocument.create({
      data: {
        operationId: dto.operationId,
        documentTypeId: dto.documentTypeId,
        title: dto.title,
        comment: dto.comment,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
        status: 'NOT_UPLOADED',
      },
      include: {
        documentType: true,
      },
    });

    await this.recalculateOperationDocumentsStatus(dto.operationId);

    await this.auditService.logOperationEvent({
      operationId: dto.operationId,
      action: 'OPERATION_UPDATED',
      message: 'Document added to operation',
      metadata: {
        documentId: document.id,
        documentTypeId: document.documentTypeId,
        title: document.title,
      },
    });

    return document;
  }

  async upload(dto: CreateOperationDocumentDto, file: {
    originalname?: string;
    mimetype?: string;
    size?: number;
    buffer?: Buffer;
  }, authClient?: AuthenticatedClient) {
    if (!file?.buffer || !file.originalname) {
      throw new BadRequestException('Document file is required');
    }

    await this.ensureOperationExists(dto.operationId, authClient);

    const documentType = await this.prisma.documentType.findUnique({
      where: { id: dto.documentTypeId },
    });

    if (!documentType) {
      throw new NotFoundException(
        `DocumentType with id "${dto.documentTypeId}" not found`,
      );
    }

    const storageDir = join(
      process.env.DOCUMENTS_STORAGE_PATH ?? process.cwd(),
      'storage',
      'documents',
      dto.operationId,
    );

    await mkdir(storageDir, { recursive: true });

    const safeOriginalName = this.sanitizeFileName(file.originalname);
    const storedFileName = `${Date.now()}-${randomUUID()}${extname(safeOriginalName)}`;
    const storagePath = join(storageDir, storedFileName);

    await writeFile(storagePath, file.buffer);

    const document = await this.prisma.operationDocument.create({
      data: {
        operationId: dto.operationId,
        documentTypeId: dto.documentTypeId,
        title: dto.title,
        comment: dto.comment,
        originalFileName: safeOriginalName,
        storedFileName,
        storagePath,
        mimeType: file.mimetype ?? 'application/octet-stream',
        sizeBytes: file.size ?? file.buffer.length,
        uploadedAt: new Date(),
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
        status: 'UPLOADED',
      },
      include: {
        documentType: true,
      },
    });

    await this.prisma.documentVersion.create({
      data: {
        operationDocumentId: document.id,
        versionNumber: 1,
        originalFileName: document.originalFileName,
        storedFileName: document.storedFileName,
        storagePath: document.storagePath,
        mimeType: document.mimeType,
        sizeBytes: document.sizeBytes,
        uploadedAt: document.uploadedAt,
      },
    });

    await this.recalculateOperationDocumentsStatus(dto.operationId);

    await this.auditService.logOperationEvent({
      operationId: dto.operationId,
      action: 'OPERATION_UPDATED',
      message: 'Document file uploaded to operation',
      metadata: {
        documentId: document.id,
        documentTypeId: document.documentTypeId,
        title: document.title,
        originalFileName: document.originalFileName,
      },
    });

    return document;
  }

  async findDocumentTypes() {
    return this.prisma.documentType.findMany({
      where: {
        isActive: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  async findRequiredDocumentTypes() {
    return this.prisma.documentType.findMany({
      where: {
        isActive: true,
        isRequired: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }

  async createRequirementRule(dto: CreateDocumentRequirementRuleDto) {
    if (dto.portId) {
      const port = await this.prisma.port.findUnique({
        where: { id: dto.portId },
      });

      if (!port) {
        throw new NotFoundException(`Port with id "${dto.portId}" not found`);
      }
    }

    const documentType = await this.prisma.documentType.findUnique({
      where: { id: dto.documentTypeId },
    });

    if (!documentType) {
      throw new NotFoundException(
        `DocumentType with id "${dto.documentTypeId}" not found`,
      );
    }

    if (dto.cargoTypeId) {
      const cargoType = await this.prisma.cargoType.findUnique({
        where: { id: dto.cargoTypeId },
      });

      if (!cargoType) {
        throw new NotFoundException(
          `CargoType with id "${dto.cargoTypeId}" not found`,
        );
      }
    }

    return this.prisma.documentRequirementRule.create({
      data: {
        portId: dto.portId,
        documentTypeId: dto.documentTypeId,
        cargoTypeId: dto.cargoTypeId,
        companyType: dto.companyType,
        direction: dto.direction,
        transportType: dto.transportType,
        hazardousCargo: dto.hazardousCargo,
        isRequired: dto.isRequired ?? true,
      },
      include: {
        documentType: true,
        cargoType: true,
        port: true,
      },
    });
  }

  async findRequirementRules(portId?: string) {
    return this.prisma.documentRequirementRule.findMany({
      where: {
        OR: [{ portId: null }, { portId: portId || undefined }],
      },
      include: {
        documentType: true,
        cargoType: true,
        port: true,
      },
      orderBy: [{ portId: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async getRequirementsForOperation(
    operationId: string,
    authClient?: AuthenticatedClient,
  ) {
    await this.ensureOperationExists(operationId, authClient);
    const requiredDocumentTypes = await this.getRequiredDocumentTypesForOperation(
      operationId,
    );
    const documents = await this.prisma.operationDocument.findMany({
      where: { operationId },
    });

    const uploadedTypeIds = new Set(documents.map((doc) => doc.documentTypeId));
    const missingRequired = requiredDocumentTypes.filter(
      (docType) => !uploadedTypeIds.has(docType.id),
    );

    return {
      requiredDocumentTypes,
      missingRequired,
      uploadedDocumentTypeIds: [...uploadedTypeIds],
    };
  }

  async findByOperation(operationId: string, authClient?: AuthenticatedClient) {
    await this.ensureOperationExists(operationId, authClient);

    return this.prisma.operationDocument.findMany({
      where: {
        operationId,
      },
      include: {
        documentType: true,
        versions: {
          orderBy: {
            versionNumber: 'desc',
          },
        },
        reviews: {
          orderBy: {
            createdAt: 'desc',
          },
        },
      },
      orderBy: {
        createdAt: 'asc',
      },
    });
  }

  async reviewDocument(
    documentId: string,
    dto: ReviewOperationDocumentDto,
    authClient?: AuthenticatedClient,
  ) {
    const existing = await this.prisma.operationDocument.findUnique({
      where: { id: documentId },
      include: {
        operation: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Document with id "${documentId}" not found`);
    }

    if (authClient) {
      await this.assertOperationAccess(
        existing.operation.portId,
        existing.operation.clientId,
        authClient,
      );
    }

    if (dto.status !== 'VERIFIED' && dto.status !== 'REJECTED') {
      throw new BadRequestException('Invalid document review status');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const document = await tx.operationDocument.update({
        where: { id: documentId },
        data: {
          status: dto.status,
          comment: dto.comment ?? existing.comment,
          verifiedAt: dto.status === 'VERIFIED' ? new Date() : null,
        },
        include: {
          documentType: true,
        },
      });

      await tx.documentReview.create({
        data: {
          operationDocumentId: documentId,
          status: dto.status,
          comment: dto.comment,
          reviewerId: authClient?.clientUserId ?? authClient?.portUserId ?? authClient?.id,
        },
      });

      return document;
    });

    await this.recalculateOperationDocumentsStatus(updated.operationId);

    await this.auditService.logOperationEvent({
      operationId: updated.operationId,
      action: 'OPERATION_UPDATED',
      message: `Document ${dto.status.toLowerCase()}`,
      metadata: {
        documentId: updated.id,
        status: updated.status,
        verifiedAt: updated.verifiedAt?.toISOString() ?? null,
      },
    });

    return updated;
  }

  async getOperationDocumentsSummary(
    operationId: string,
    authClient?: AuthenticatedClient,
  ) {
    await this.ensureOperationExists(operationId, authClient);

    const documents = await this.prisma.operationDocument.findMany({
      where: { operationId },
      include: {
        documentType: true,
      },
    });

    const requiredDocumentTypes = await this.getRequiredDocumentTypesForOperation(
      operationId,
    );

    const uploadedTypeIds = new Set(documents.map((doc) => doc.documentTypeId));

    const missingRequired = requiredDocumentTypes.filter(
      (docType) => !uploadedTypeIds.has(docType.id),
    );

    const verifiedCount = documents.filter(
      (doc) => doc.status === 'VERIFIED',
    ).length;

    const rejectedCount = documents.filter(
      (doc) => doc.status === 'REJECTED',
    ).length;

    const pendingCount = documents.filter(
      (doc) =>
        doc.status === 'NOT_UPLOADED' ||
        doc.status === 'UPLOADED' ||
        doc.status === 'UNDER_REVIEW',
    ).length;

    const expiredCount = documents.filter(
      (doc) => doc.status === 'EXPIRED',
    ).length;

    return {
      total: documents.length,
      verifiedCount,
      rejectedCount,
      pendingCount,
      expiredCount,
      requiredTotal: requiredDocumentTypes.length,
      missingRequiredCount: missingRequired.length,
      missingRequired,
    };
  }

  async updateDocument(
    documentId: string,
    dto: UpdateOperationDocumentDto,
    authClient?: AuthenticatedClient,
  ) {
    const existing = await this.prisma.operationDocument.findUnique({
      where: { id: documentId },
      include: {
        operation: true,
      },
    });

    if (!existing) {
      throw new NotFoundException(`Document with id "${documentId}" not found`);
    }

    if (authClient) {
      await this.assertOperationAccess(
        existing.operation.portId,
        existing.operation.clientId,
        authClient,
      );
    }

    if (dto.documentTypeId) {
      const documentType = await this.prisma.documentType.findUnique({
        where: { id: dto.documentTypeId },
      });

      if (!documentType) {
        throw new NotFoundException(
          `DocumentType with id "${dto.documentTypeId}" not found`,
        );
      }
    }

    const updated = await this.prisma.operationDocument.update({
      where: { id: documentId },
      data: {
        documentTypeId: dto.documentTypeId ?? undefined,
        title: dto.title ?? undefined,
        comment: dto.comment ?? undefined,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      },
      include: {
        documentType: true,
      },
    });

    await this.recalculateOperationDocumentsStatus(updated.operationId);

    await this.auditService.logOperationEvent({
      operationId: updated.operationId,
      action: 'OPERATION_UPDATED',
      message: 'Document updated',
      metadata: {
        documentId: updated.id,
        status: updated.status,
      },
    });

    return updated;
  }

  async findDocumentFile(documentId: string, authClient?: AuthenticatedClient) {
    const document = await this.prisma.operationDocument.findUnique({
      where: { id: documentId },
      include: {
        operation: true,
      },
    });

    if (!document) {
      throw new NotFoundException(`Document with id "${documentId}" not found`);
    }

    if (authClient) {
      await this.assertOperationAccess(
        document.operation.portId,
        document.operation.clientId,
        authClient,
      );
    }

    if (!document.storagePath) {
      throw new BadRequestException('This document has no uploaded file');
    }

    return document;
  }

  private sanitizeFileName(fileName: string) {
    const name = basename(fileName);
    return name.replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  async findDocumentVersions(documentId: string, authClient?: AuthenticatedClient) {
    const document = await this.findDocumentFile(documentId, authClient);

    return this.prisma.documentVersion.findMany({
      where: {
        operationDocumentId: document.id,
      },
      orderBy: {
        versionNumber: 'desc',
      },
    });
  }

  async findDocumentReviews(documentId: string, authClient?: AuthenticatedClient) {
    const document = await this.prisma.operationDocument.findUnique({
      where: { id: documentId },
      include: {
        operation: true,
      },
    });

    if (!document) {
      throw new NotFoundException(`Document with id "${documentId}" not found`);
    }

    if (authClient) {
      await this.assertOperationAccess(
        document.operation.portId,
        document.operation.clientId,
        authClient,
      );
    }

    return this.prisma.documentReview.findMany({
      where: {
        operationDocumentId: document.id,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  private async getRequiredDocumentTypesForOperation(operationId: string) {
    const operation = await this.prisma.operation.findUnique({
      where: { id: operationId },
      include: {
        client: true,
        cargoItems: true,
      },
    });

    if (!operation) {
      throw new NotFoundException(`Operation with id "${operationId}" not found`);
    }

    const cargoTypeIds = operation.cargoItems.map((item) => item.cargoTypeId);

    const rules = await this.prisma.documentRequirementRule.findMany({
      where: {
        isRequired: true,
        OR: [{ portId: null }, { portId: operation.portId }],
      },
      include: {
        documentType: true,
      },
    });

    const matchingRules = rules.filter((rule) => {
      if (rule.cargoTypeId && !cargoTypeIds.includes(rule.cargoTypeId)) {
        return false;
      }

      if (rule.companyType && rule.companyType !== operation.client?.companyType) {
        return false;
      }

      if (rule.direction && rule.direction !== operation.direction) {
        return false;
      }

      if (rule.transportType && rule.transportType !== operation.transportType) {
        return false;
      }

      if (
        typeof rule.hazardousCargo === 'boolean' &&
        rule.hazardousCargo !== operation.hazardousCargo
      ) {
        return false;
      }

      return true;
    });

    if (matchingRules.length > 0) {
      const unique = new Map(
        matchingRules.map((rule) => [rule.documentType.id, rule.documentType]),
      );
      return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name));
    }

    return this.prisma.documentType.findMany({
      where: {
        isActive: true,
        isRequired: true,
      },
      orderBy: {
        name: 'asc',
      },
    });
  }
}
