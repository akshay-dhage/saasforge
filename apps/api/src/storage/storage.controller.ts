import {
  Controller, Get, Post, Delete, Body, Param, Query,
  UseGuards, Request, UseInterceptors, UploadedFile
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiConsumes } from '@nestjs/swagger';
import { StorageService, CreateBucketDto } from './storage.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Storage')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('storage/:projectId')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Get('buckets')
  @ApiOperation({ summary: 'List storage buckets' })
  listBuckets(@Param('projectId') projectId: string, @Request() req: any) {
    return this.storageService.listBuckets(projectId, req.user.id);
  }

  @Post('buckets')
  @ApiOperation({ summary: 'Create a new storage bucket' })
  createBucket(@Param('projectId') projectId: string, @Body() dto: CreateBucketDto, @Request() req: any) {
    return this.storageService.createBucket(projectId, req.user.id, dto);
  }

  @Delete('buckets/:bucketId')
  @ApiOperation({ summary: 'Delete a storage bucket' })
  deleteBucket(@Param('projectId') projectId: string, @Param('bucketId') bucketId: string, @Request() req: any) {
    return this.storageService.deleteBucket(projectId, bucketId, req.user.id);
  }

  @Get(':bucket')
  @ApiOperation({ summary: 'List files in a bucket' })
  listObjects(@Param('projectId') projectId: string, @Param('bucket') bucket: string, @Request() req: any) {
    return this.storageService.listObjects(projectId, bucket, req.user.id);
  }

  @Post(':bucket/upload')
  @ApiOperation({ summary: 'Upload a file to a bucket' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file'))
  uploadObject(
    @Param('projectId') projectId: string, @Param('bucket') bucket: string,
    @UploadedFile() file: Express.Multer.File,
    @Query('path') customPath: string | undefined, @Request() req: any,
  ) {
    return this.storageService.uploadObject(projectId, bucket, req.user.id, file, customPath);
  }

  @Get(':bucket/:objectId/signed')
  @ApiOperation({ summary: 'Get a signed download URL for a file' })
  getSignedUrl(
    @Param('projectId') projectId: string, @Param('bucket') bucket: string,
    @Param('objectId') objectId: string, @Query('expires') expires: string | undefined,
    @Request() req: any,
  ) {
    return this.storageService.getSignedDownloadUrl(
      projectId, bucket, objectId, req.user.id, expires ? parseInt(expires) : 3600,
    );
  }

  @Delete(':bucket/:objectId')
  @ApiOperation({ summary: 'Delete a file from a bucket' })
  deleteObject(
    @Param('projectId') projectId: string, @Param('bucket') bucket: string,
    @Param('objectId') objectId: string, @Request() req: any,
  ) {
    return this.storageService.deleteObject(projectId, bucket, objectId, req.user.id);
  }
}
