import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery, ApiHeader, ApiSecurity } from '@nestjs/swagger';
import { IsString, IsArray, IsOptional, IsBoolean, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DatabaseService, ColumnType } from './database.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiKeyGuard, assertScope } from './guards/api-key.guard';

class ColumnDefDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty({ enum: ['text','integer','float','boolean','timestamp','uuid','json','bigint'] })
  type: ColumnType;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() required?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() unique?: boolean;
  @ApiPropertyOptional() @IsOptional() default?: any;
}

class CreateTableDto {
  @ApiProperty() @IsString() name: string;
  @ApiProperty({ type: [ColumnDefDto] }) @IsArray() @ValidateNested({ each: true }) @Type(() => ColumnDefDto) columns: ColumnDefDto[];
  @ApiPropertyOptional({ description: 'Auto-adds a tenant_id column and requires x-tenant-id on every API request to this table' })
  @IsOptional() @IsBoolean() tenantScoped?: boolean;
}


// ── Table management (dashboard users only — requires login JWT) ──────────────
@ApiTags('Database')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller()
export class DatabaseController {
  constructor(private db: DatabaseService) {}

  @Post('projects/:projectId/tables')
  @ApiOperation({ summary: 'Create a new dynamic database table' })
  createTable(
    @Param('projectId') projectId: string,
    @Request() req: any,
    @Body() dto: CreateTableDto,
  ) {
    return this.db.createTable(projectId, req.user.id, dto.name, { columns: dto.columns }, dto.tenantScoped ?? false);
  }

  @Get('projects/:projectId/tables')
  @ApiOperation({ summary: 'List all tables in a project' })
  listTables(@Param('projectId') projectId: string, @Request() req: any) {
    return this.db.listTables(projectId, req.user.id);
  }

  @Get('projects/:projectId/tables/:tableName')
  @ApiOperation({ summary: 'Get schema for a specific table' })
  getSchema(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Request() req: any,
  ) {
    return this.db.getTableSchema(projectId, tableName, req.user.id);
  }

  @Delete('projects/:projectId/tables/:tableName')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Drop a table and all its data' })
  deleteTable(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Request() req: any,
  ) {
    return this.db.deleteTable(projectId, tableName, req.user.id);
  }
}

// ── Auto-generated REST API (external consumers — requires project API key) ──
@ApiTags('Auto API')
@ApiSecurity('ApiKey')
@ApiHeader({ name: 'x-api-key', description: 'Project API key (created in the dashboard)' })
@UseGuards(ApiKeyGuard)
@Controller('db')
export class AutoApiController {
  constructor(private db: DatabaseService) {}

  @Get(':projectId/:tableName')
  @ApiOperation({ summary: 'Fetch rows from a table (with filtering, sorting, pagination)' })
  @ApiQuery({ name: 'filter', required: false, description: 'JSON filter: {"col": "val"} or {"col": {"$gt": 5}}' })
  @ApiQuery({ name: 'sort', required: false, description: 'Sort: "column:asc" or "column:desc"' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({ name: 'select', required: false, description: 'Comma-separated columns to return' })
  @Get(':projectId/:tableName')
  @ApiOperation({ summary: 'Fetch rows from a table (with filtering, sorting, pagination)' })
  @ApiHeader({ name: 'x-tenant-id', description: 'Required for tenant-scoped tables — isolates rows per end-user/tenant', required: false })
  @ApiQuery({ name: 'filter', required: false, description: 'JSON filter: {"col": "val"} or {"col": {"$gt": 5}}' })
  @ApiQuery({ name: 'sort', required: false, description: 'Sort: "column:asc" or "column:desc"' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({ name: 'select', required: false, description: 'Comma-separated columns to return' })
  async selectRows(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Request() req: any,
    @Query('filter') filter?: string,
    @Query('sort') sort?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('select') select?: string,
  ) {
    assertScope(req, 'READ');
    const tenantId = await this.requireTenantIdIfScoped(projectId, tableName, req);
    return this.db.selectRows(projectId, tableName, { filter, sort, limit, offset, select }, tenantId);
  }

  @Post(':projectId/:tableName')
  @ApiOperation({ summary: 'Insert a row into a table' })
  @ApiHeader({ name: 'x-tenant-id', description: 'Required for tenant-scoped tables', required: false })
  async insertRow(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Request() req: any,
    @Body() data: Record<string, unknown>,
  ) {
    assertScope(req, 'WRITE');
    const tenantId = await this.requireTenantIdIfScoped(projectId, tableName, req);
    return this.db.insertRow(projectId, tableName, data, tenantId);
  }

  @Patch(':projectId/:tableName/:rowId')
  @ApiOperation({ summary: 'Update a row by ID' })
  @ApiHeader({ name: 'x-tenant-id', description: 'Required for tenant-scoped tables', required: false })
  async updateRow(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Param('rowId') rowId: string,
    @Request() req: any,
    @Body() data: Record<string, unknown>,
  ) {
    assertScope(req, 'WRITE');
    const tenantId = await this.requireTenantIdIfScoped(projectId, tableName, req);
    return this.db.updateRow(projectId, tableName, rowId, data, tenantId);
  }

  @Delete(':projectId/:tableName/:rowId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a row by ID' })
  @ApiHeader({ name: 'x-tenant-id', description: 'Required for tenant-scoped tables', required: false })
  async deleteRow(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Param('rowId') rowId: string,
    @Request() req: any,
  ) {
    assertScope(req, 'DELETE');
    const tenantId = await this.requireTenantIdIfScoped(projectId, tableName, req);
    return this.db.deleteRow(projectId, tableName, rowId, tenantId);
  }

  private async requireTenantIdIfScoped(projectId: string, tableName: string, req: any): Promise<string | undefined> {
    const scoped = await this.db.isTenantScoped(projectId, tableName);
    if (!scoped) return undefined;
    const tenantId = req.headers['x-tenant-id'];
    if (!tenantId || typeof tenantId !== 'string') {
      throw new BadRequestException('This table is tenant-scoped — the x-tenant-id header is required');
    }
    return tenantId;
  }
}

