import {
  Injectable, NotFoundException, ForbiddenException, BadRequestException, Logger
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma.service';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { IsString, IsBoolean, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBucketDto {
  @ApiProperty() @IsString() name: string;
  @ApiPropertyOptional() @IsBoolean() @IsOptional() isPublic?: boolean;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private s3: S3Client;
  private r2Bucket: string;
  private publicUrl: string;
  private devMode = false;

  constructor(private prisma: PrismaService, private config: ConfigService) {
    const accountId = config.get<string>('R2_ACCOUNT_ID');
    const accessKeyId = config.get<string>('R2_ACCESS_KEY_ID') ?? '';
    const secretAccessKey = config.get<string>('R2_SECRET_ACCESS_KEY') ?? '';
    this.r2Bucket = config.get<string>('R2_BUCKET_NAME') ?? 'nexus-storage';
    this.publicUrl = config.get<string>('R2_PUBLIC_URL') ?? '';

    if (!accountId || !accessKeyId) {
      this.devMode = true;
      this.logger.warn('Storage mode: dev (R2 not configured) — uploads will skip R2 and only write DB');
    } else {
      this.logger.log('Storage mode: live (R2 configured)');
    }
    this.s3 = new S3Client({
      region: 'auto',
      endpoint: accountId ? `https://${accountId}.r2.cloudflarestorage.com` : 'http://localhost:9000',
      credentials: { accessKeyId: accessKeyId || 'dev', secretAccessKey: secretAccessKey || 'devdev' },
    });
  }

  // ── Buckets ─────────────────────────────────────────────────────────────
  async createBucket(projectId: string, userId: string, dto: CreateBucketDto) {
    await this.assertAdminOrOwner(projectId, userId);
    const slug = dto.name.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 40);
    const exists = await this.prisma.storageBucket.findFirst({ where: { projectId, name: slug } });
    if (exists) throw new BadRequestException('A bucket with this name already exists');
    return this.prisma.storageBucket.create({
      data: { projectId, name: slug, isPublic: dto.isPublic ?? false },
    });
  }

  async listBuckets(projectId: string, userId: string) {
    await this.assertMember(projectId, userId);
    return this.prisma.storageBucket.findMany({
      where: { projectId },
      include: { _count: { select: { objects: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteBucket(projectId: string, bucketId: string, userId: string) {
    await this.assertAdminOrOwner(projectId, userId);
    const bucket = await this.prisma.storageBucket.findFirst({ where: { id: bucketId, projectId } });
    if (!bucket) throw new NotFoundException('Bucket not found');
    const count = await this.prisma.storageObject.count({ where: { bucketId } });
    if (count > 0) throw new BadRequestException('Delete all files before deleting the bucket');
    return this.prisma.storageBucket.delete({ where: { id: bucketId } });
  }

  // ── Objects ─────────────────────────────────────────────────────────────
  async uploadObject(
    projectId: string, bucketName: string, userId: string,
    file: any, customPath?: string,
  ) {
    await this.assertMember(projectId, userId);
    const bucket = await this.getBucket(projectId, bucketName);
    const r2Key = customPath
      ? `${projectId}/${bucketName}/${customPath}`
      : `${projectId}/${bucketName}/${Date.now()}-${file.originalname.replace(/\s+/g, '_')}`;

    if (!this.devMode) {
      await this.s3.send(new PutObjectCommand({
        Bucket: this.r2Bucket,
        Key: r2Key,
        Body: file.buffer,
        ContentType: file.mimetype,
      }));
    }

    return this.prisma.storageObject.create({
      data: {
        projectId,
        bucketId: bucket.id,
        filename: file.originalname,
        path: r2Key,
        r2Key,
        sizeBytes: BigInt(file.size),
        mimeType: file.mimetype,
        isPublic: bucket.isPublic,
      },
    });
  }

  async listObjects(projectId: string, bucketName: string, userId: string) {
    await this.assertMember(projectId, userId);
    const bucket = await this.getBucket(projectId, bucketName);
    const objects = await this.prisma.storageObject.findMany({
      where: { bucketId: bucket.id },
      orderBy: { uploadedAt: 'desc' },
    });
    return objects.map((o: any) => ({ 
      ...o,
      sizeBytes: Number(o.sizeBytes),
      url: bucket.isPublic && this.publicUrl ? `${this.publicUrl}/${o.r2Key}` : undefined,
    }));
  }

  async getSignedDownloadUrl(
    projectId: string, bucketName: string, objectId: string, userId: string, expiresIn = 3600,
  ) {
    await this.assertMember(projectId, userId);
    const bucket = await this.getBucket(projectId, bucketName);
    const obj = await this.prisma.storageObject.findFirst({ where: { id: objectId, bucketId: bucket.id } });
    if (!obj) throw new NotFoundException('File not found');
    if (bucket.isPublic && this.publicUrl) return { url: `${this.publicUrl}/${obj.r2Key}` };
    if (this.devMode) return { url: `http://localhost:9000/${this.r2Bucket}/${obj.r2Key}` };
    const url = await getSignedUrl(
      this.s3,
      new GetObjectCommand({ Bucket: this.r2Bucket, Key: obj.r2Key }),
      { expiresIn },
    );
    return { url };
  }

  async deleteObject(projectId: string, bucketName: string, objectId: string, userId: string) {
    await this.assertAdminOrOwner(projectId, userId);
    const bucket = await this.getBucket(projectId, bucketName);
    const obj = await this.prisma.storageObject.findFirst({ where: { id: objectId, bucketId: bucket.id } });
    if (!obj) throw new NotFoundException('File not found');
    if (!this.devMode) {
      await this.s3.send(new DeleteObjectCommand({ Bucket: this.r2Bucket, Key: obj.r2Key }));
    }
    return this.prisma.storageObject.delete({ where: { id: objectId } });
  }

  // ── Helpers ─────────────────────────────────────────────────────────────
  private async getBucket(projectId: string, bucketName: string) {
    const b = await this.prisma.storageBucket.findFirst({ where: { projectId, name: bucketName } });
    if (!b) throw new NotFoundException('Bucket not found');
    return b;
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
