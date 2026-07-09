import {
  Controller, Get, Post, Patch, Delete, Body, Param, Query,
  UseGuards, Request, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiSecurity, ApiHeader, ApiQuery } from '@nestjs/swagger';
import { IsString, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { NosqlService } from './nosql.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiKeyGuard, assertScope } from '../database/guards/api-key.guard';

class CreateCollectionDto {
  @ApiProperty({ example: 'orders' })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{1,62}$/, { message: 'lowercase letters, numbers, underscores only, starting with a letter' })
  name!: string;
}

// ── Dashboard: collection management (JWT) ────────────────────────────────────
@ApiTags('NoSQL')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('projects/:projectId/nosql')
export class NosqlController {
  constructor(private nosql: NosqlService) {}

  @Post('collections')
  @ApiOperation({ summary: 'Create a NoSQL collection' })
  createCollection(@Param('projectId') projectId: string, @Request() req: any, @Body() dto: CreateCollectionDto) {
    return this.nosql.createCollection(projectId, req.user.id, dto.name);
  }

  @Get('collections')
  @ApiOperation({ summary: 'List collections in a project' })
  listCollections(@Param('projectId') projectId: string, @Request() req: any) {
    return this.nosql.listCollections(projectId, req.user.id);
  }

  @Delete('collections/:name')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a collection and all its documents' })
  deleteCollection(@Param('projectId') projectId: string, @Param('name') name: string, @Request() req: any) {
    return this.nosql.deleteCollection(projectId, req.user.id, name);
  }
}

// ── Auto API: documents (API key, external apps) ──────────────────────────────
@ApiTags('NoSQL Auto API')
@ApiSecurity('ApiKey')
@ApiHeader({ name: 'x-api-key', description: 'Project API key' })
@UseGuards(ApiKeyGuard)
@Controller('nosql')
export class NosqlAutoApiController {
  constructor(private nosql: NosqlService) {}

  @Post(':projectId/:collection')
  @ApiOperation({ summary: 'Insert a document (auto-creates the collection on first write)' })
  insert(
    @Param('projectId') projectId: string,
    @Param('collection') collection: string,
    @Request() req: any,
    @Body() data: Record<string, unknown>,
  ) {
    assertScope(req, 'WRITE');
    return this.nosql.insertDocument(projectId, collection, data);
  }

  @Get(':projectId/:collection')
  @ApiOperation({ summary: 'Query documents in a collection' })
  @ApiQuery({ name: 'filter', required: false, description: 'JSON: {"field": "value"}' })
  @ApiQuery({ name: 'sort', required: false, description: '"createdAt:desc" or "updatedAt:asc"' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  find(
    @Param('projectId') projectId: string,
    @Param('collection') collection: string,
    @Request() req: any,
    @Query('filter') filter?: string,
    @Query('sort') sort?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
  ) {
    assertScope(req, 'READ');
    return this.nosql.findDocuments(projectId, collection, { filter, sort, limit, offset });
  }

  @Get(':projectId/:collection/:id')
  @ApiOperation({ summary: 'Get a single document by ID' })
  getOne(
    @Param('projectId') projectId: string,
    @Param('collection') collection: string,
    @Param('id') id: string,
    @Request() req: any,
  ) {
    assertScope(req, 'READ');
    return this.nosql.getDocument(projectId, collection, id);
  }

  @Patch(':projectId/:collection/:id')
  @ApiOperation({ summary: 'Update (merge) a document by ID' })
  update(
    @Param('projectId') projectId: string,
    @Param('collection') collection: string,
    @Param('id') id: string,
    @Request() req: any,
    @Body() data: Record<string, unknown>,
  ) {
    assertScope(req, 'WRITE');
    return this.nosql.updateDocument(projectId, collection, id, data, true);
  }

  @Delete(':projectId/:collection/:id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a document by ID' })
  remove(
    @Param('projectId') projectId: string,
    @Param('collection') collection: string,
    @Param('id') id: string,
    @Request() req: any,
  ) {
    assertScope(req, 'DELETE');
    return this.nosql.deleteDocument(projectId, collection, id);
  }
}
