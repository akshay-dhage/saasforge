import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import {
  IsString, IsArray, IsOptional, IsDateString, MinLength, IsEnum
} from 'class-validator';
import * as crypto from 'crypto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum ApiKeyScope { READ = 'READ', WRITE = 'WRITE', DELETE = 'DELETE', ADMIN = 'ADMIN' }

export class CreateApiKeyDto {
  @ApiProperty() @IsString() @MinLength(2) name: string;
  @ApiProperty({ enum: ApiKeyScope, isArray: true }) @IsArray() @IsEnum(ApiKeyScope, { each: true }) scopes: ApiKeyScope[];
  @ApiPropertyOptional() @IsOptional() @IsDateString() expiresAt?: string;
}

@Injectable()
export class ApiKeysService {
  constructor(private prisma: PrismaService, private redis: RedisService) {}

  private generateKey() {
    const raw = `nxk_${crypto.randomBytes(32).toString('hex')}`;
    const prefix = raw.slice(0, 12);
    const keyHash = crypto.createHash('sha256').update(raw).digest('hex');
    return { raw, prefix, keyHash };
  }

  async create(projectId: string, userId: string, dto: CreateApiKeyDto) {
    await this.assertAdminOrOwner(projectId, userId);
    const { raw, prefix, keyHash } = this.generateKey();
    const apiKey = await this.prisma.apiKey.create({
      data: {
        projectId, name: dto.name, prefix, keyHash,
        scopes: dto.scopes as any,
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
      },
      select: { id: true, name: true, prefix: true, scopes: true, expiresAt: true, createdAt: true },
    });
    return { key: raw, apiKey };
  }

  async findAll(projectId: string, userId: string) {
    await this.assertMember(projectId, userId);
    return this.prisma.apiKey.findMany({
      where: { projectId },
      select: { id: true, name: true, prefix: true, scopes: true, lastUsedAt: true, expiresAt: true, revokedAt: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revoke(projectId: string, keyId: string, userId: string) {
    await this.assertAdminOrOwner(projectId, userId);
    const key = await this.prisma.apiKey.findFirst({ where: { id: keyId, projectId } });
    if (!key) throw new NotFoundException('API key not found');
    return this.prisma.apiKey.update({ where: { id: keyId }, data: { revokedAt: new Date() } });
  }

  async validateKey(rawKey: string) {
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
    const cached = await this.redis.get(`apikey:hash:${keyHash}`);
    if (cached === 'invalid') return null;

    const key = await this.prisma.apiKey.findFirst({
      where: { keyHash, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      include: { project: { select: { id: true, name: true, plan: true } } },
    });
    if (!key) { await this.redis.set(`apikey:hash:${keyHash}`, 'invalid', 300); return null; }
    this.prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => {});
    return key;
  }

  private async assertMember(projectId: string, userId: string) {
    const m = await this.prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } } });
    if (!m) throw new ForbiddenException('Access denied');
    return m;
  }

  private async assertAdminOrOwner(projectId: string, userId: string) {
    const m = await this.prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } } });
    if (!m || (m.role !== 'OWNER' && m.role !== 'ADMIN')) throw new ForbiddenException('Insufficient permissions');
    return m;
  }
}
