import { Controller, Get, Post, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ApiKeysService, CreateApiKeyDto } from './api-keys.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('API Keys')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('projects/:projectId/api-keys')
export class ApiKeysController {
  constructor(private readonly apiKeysService: ApiKeysService) {}



  @Post()
  @ApiOperation({ summary: 'Create a new API key' })
  create(@Param('projectId') projectId: string, @Body() dto: CreateApiKeyDto, @Request() req: any) {
    return this.apiKeysService.create(projectId, req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all API keys for a project' })
  findAll(@Param('projectId') projectId: string, @Request() req: any) {
    return this.apiKeysService.findAll(projectId, req.user.id);
  }

  @Delete(':keyId')
  @ApiOperation({ summary: 'Revoke an API key' })
  revoke(@Param('projectId') projectId: string, @Param('keyId') keyId: string, @Request() req: any) {
    return this.apiKeysService.revoke(projectId, keyId, req.user.id);
  }
}
