import { Injectable, NotFoundException, ConflictException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { ProjectsService } from '../projects/projects.service';

export interface NosqlQueryOptions {
  filter?: string;  // JSON: { "field": "value" } — matches top-level keys inside `data`
  limit?: number;
  offset?: number;
  sort?: string;    // "field:asc" | "field:desc" — sorts by createdAt/updatedAt or a data field
}

@Injectable()
export class NosqlService {
  constructor(private prisma: PrismaService, private projectsService: ProjectsService) {}

  // ── Collections (dashboard-managed) ────────────────────────────────────────

  async createCollection(projectId: string, userId: string, name: string) {
    await this.projectsService.assertOwnerOrAdmin(projectId, userId);
    if (!/^[a-z][a-z0-9_]{1,62}$/.test(name)) {
      throw new BadRequestException('Collection name must be lowercase, start with a letter, and use only letters, numbers, underscores');
    }
    const exists = await this.prisma.nosqlCollection.findUnique({ where: { projectId_name: { projectId, name } } });
    if (exists) throw new ConflictException(`Collection "${name}" already exists`);

    return this.prisma.nosqlCollection.create({ data: { projectId, name } });
  }

  async listCollections(projectId: string, userId: string) {
    const member = await this.projectsService.isMember(projectId, userId);
    if (!member) throw new ForbiddenException('You are not a member of this project');
    return this.prisma.nosqlCollection.findMany({
      where: { projectId },
      include: { _count: { select: { documents: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteCollection(projectId: string, userId: string, name: string) {
    await this.projectsService.assertOwnerOrAdmin(projectId, userId);
    const collection = await this.getCollection(projectId, name);
    await this.prisma.nosqlCollection.delete({ where: { id: collection.id } });
    return { success: true };
  }

  private async getCollection(projectId: string, name: string) {
    const collection = await this.prisma.nosqlCollection.findUnique({ where: { projectId_name: { projectId, name } } });
    if (!collection) throw new NotFoundException(`Collection "${name}" not found`);
    return collection;
  }

  // ── Documents (used by the auto-API, API-key authenticated) ───────────────

  async insertDocument(projectId: string, collectionName: string, data: Record<string, unknown>) {
    const collection = await this.getOrAutoCreateCollection(projectId, collectionName);
    // Prisma expects InputJsonValue; accept Record<string, unknown> and pass through as JSON.
    return this.prisma.nosqlDocument.create({
      data: {
        collectionId: collection.id,
        documentId: crypto.randomUUID(),
        data: data as any,
      },
    });
  }

  async findDocuments(projectId: string, collectionName: string, opts: NosqlQueryOptions) {
    const collection = await this.getCollection(projectId, collectionName);

    let where: any = { collectionId: collection.id };
    if (opts.filter) {
      try {
        const filterObj = JSON.parse(opts.filter);
        // Use Prisma's per-key JSON path filtering — portable across Prisma/Postgres versions.
        const jsonFilters = Object.entries(filterObj).map(([key, value]) => ({
          data: { path: [key], equals: value },
        }));
        if (jsonFilters.length > 0) {
          where = { collectionId: collection.id, AND: jsonFilters };
        }
      } catch {
        throw new BadRequestException('filter must be valid JSON');
      }
    }

    const [field, direction] = (opts.sort ?? 'createdAt:desc').split(':');
    const orderBy = ['createdAt', 'updatedAt'].includes(field)
      ? { [field]: direction === 'asc' ? 'asc' : 'desc' }
      : { createdAt: 'desc' as const };

    return this.prisma.nosqlDocument.findMany({
      where,
      orderBy,
      take: Math.min(opts.limit ?? 50, 500),
      skip: opts.offset ?? 0,
    });
  }

  async getDocument(projectId: string, collectionName: string, docId: string) {
    const collection = await this.getCollection(projectId, collectionName);
    const doc = await this.prisma.nosqlDocument.findFirst({ where: { id: docId, collectionId: collection.id } });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }

  async updateDocument(projectId: string, collectionName: string, docId: string, data: Record<string, unknown>, merge = true) {
    const collection = await this.getCollection(projectId, collectionName);
    const existing = await this.prisma.nosqlDocument.findFirst({ where: { id: docId, collectionId: collection.id } });
    if (!existing) throw new NotFoundException('Document not found');

    const newData = merge ? { ...(existing.data as object), ...data } : data;
    return this.prisma.nosqlDocument.update({
      where: { id: docId },
      data: { data: newData as any },
    });
  }

  async deleteDocument(projectId: string, collectionName: string, docId: string) {
    const collection = await this.getCollection(projectId, collectionName);
    const existing = await this.prisma.nosqlDocument.findFirst({ where: { id: docId, collectionId: collection.id } });
    if (!existing) throw new NotFoundException('Document not found');
    await this.prisma.nosqlDocument.delete({ where: { id: docId } });
    return { success: true };
  }

  // Auto-creates the collection on first insert, the way Mongo/Firestore behave —
  // so external apps don't need a separate "create collection" step before writing.
  private async getOrAutoCreateCollection(projectId: string, name: string) {
    let collection = await this.prisma.nosqlCollection.findUnique({ where: { projectId_name: { projectId, name } } });
    if (!collection) {
      if (!/^[a-z][a-z0-9_]{1,62}$/.test(name)) {
        throw new BadRequestException('Collection name must be lowercase, start with a letter, and use only letters, numbers, underscores');
      }
      collection = await this.prisma.nosqlCollection.create({ data: { projectId, name } });
    }
    return collection;
  }
}
