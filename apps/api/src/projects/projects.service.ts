import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import slugify from 'slugify';
import { nanoid } from 'nanoid';
import { PrismaService } from '../common/prisma.service';
import { CreateProjectDto, UpdateProjectDto } from './projects.dto';

@Injectable()
export class ProjectsService {
  constructor(private prisma: PrismaService) {}

  // ── Create project ─────────────────────────────────────────────────────────

  async create(userId: string, dto: CreateProjectDto) {
    const baseSlug = slugify(dto.name, { lower: true, strict: true });
    const slug = `${baseSlug}-${nanoid(6)}`;

    const project = await this.prisma.project.create({
      data: {
        name: dto.name,
        slug,
        description: dto.description,
        region: dto.region || 'ap-south-1',
        ownerId: userId,
        members: {
          create: {
            userId,
            role: 'OWNER',
            joinedAt: new Date(),
          },
        },
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        _count: { select: { members: true, tables: true, storageObjects: true } },
      },
    });

    return project;
  }

  // ── List user's projects ───────────────────────────────────────────────────

  async findAll(userId: string) {
    return this.prisma.project.findMany({
      where: {
        members: { some: { userId } },
      },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        members: {
          where: { userId },
          select: { role: true },
        },
        _count: {
          select: {
            members: true,
            tables: true,
            storageObjects: true,
            apiKeys: { where: { revokedAt: null } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ── Get one project ────────────────────────────────────────────────────────

  async findOne(projectId: string, userId: string) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      include: {
        owner: { select: { id: true, name: true, email: true } },
        members: {
          include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
        },
        _count: {
          select: {
            tables: true,
            storageObjects: true,
            apiKeys: { where: { revokedAt: null } },
          },
        },
      },
    });

    if (!project) throw new NotFoundException('Project not found');
    this.assertMember(project, userId);

    return project;
  }

  // ── Update project ─────────────────────────────────────────────────────────

  async update(projectId: string, userId: string, dto: UpdateProjectDto) {
    const project = await this.assertOwnerOrAdmin(projectId, userId);

    return this.prisma.project.update({
      where: { id: projectId },
      data: dto,
    });
  }

  // ── Delete project ─────────────────────────────────────────────────────────

  async remove(projectId: string, userId: string) {
    await this.assertOwner(projectId, userId);

    await this.prisma.project.delete({ where: { id: projectId } });
    return { message: 'Project deleted successfully' };
  }

  // ── Get usage stats ────────────────────────────────────────────────────────

  async getUsage(projectId: string, userId: string) {
    await this.assertMember(
      await this.prisma.project.findUniqueOrThrow({
        where: { id: projectId },
        include: { members: true },
      }),
      userId,
    );

    const [tables, storageStats, recentUsage] = await Promise.all([
      this.prisma.projectTable.count({ where: { projectId } }),
      this.prisma.storageObject.aggregate({
        where: { projectId },
        _sum: { sizeBytes: true },
        _count: true,
      }),
      this.prisma.usageStat.findMany({
        where: {
          projectId,
          date: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
        orderBy: { date: 'asc' },
      }),
    ]);

    return {
      tables,
      storageBytes: Number(storageStats._sum.sizeBytes ?? 0),
      storageFiles: storageStats._count,
      recentUsage,
    };
  }

  // ── Permission helpers ─────────────────────────────────────────────────────

  assertMember(project: { members: Array<{ userId: string }> }, userId: string) {
    const isMember = project.members.some((m) => m.userId === userId);
    if (!isMember) throw new ForbiddenException('You are not a member of this project');
  }

  async assertOwner(projectId: string, userId: string) {
    const member = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    if (!member || member.role !== 'OWNER') {
      throw new ForbiddenException('Only the project owner can perform this action');
    }
    return member;
  }

  async assertOwnerOrAdmin(projectId: string, userId: string) {
    const member = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    if (!member || (member.role !== 'OWNER' && member.role !== 'ADMIN')) {
      throw new ForbiddenException('Only owners and admins can perform this action');
    }
    return member;
  }

  async isMember(projectId: string, userId: string): Promise<boolean> {
    const member = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    return !!member;
  }
}
