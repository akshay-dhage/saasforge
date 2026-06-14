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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { IsString, IsArray, IsOptional, IsBoolean, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DatabaseService, ColumnType } from './database.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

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
}

@ApiTags('Database')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller()
export class DatabaseController {
  constructor(private db: DatabaseService) {}

  // ── Table management ───────────────────────────────────────────────────────

  @Post('projects/:projectId/tables')
  @ApiOperation({ summary: 'Create a new dynamic database table' })
  createTable(
    @Param('projectId') projectId: string,
    @Request() req: any,
    @Body() dto: CreateTableDto,
  ) {
    return this.db.createTable(projectId, req.user.id, dto.name, { columns: dto.columns });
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

  // ── Auto-REST API ──────────────────────────────────────────────────────────

  @Get('db/:projectId/:tableName')
  @ApiOperation({ summary: 'Fetch rows from a table (with filtering, sorting, pagination)' })
  @ApiQuery({ name: 'filter', required: false, description: 'JSON filter: {"col": "val"} or {"col": {"$gt": 5}}' })
  @ApiQuery({ name: 'sort', required: false, description: 'Sort: "column:asc" or "column:desc"' })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'offset', required: false, type: Number })
  @ApiQuery({ name: 'select', required: false, description: 'Comma-separated columns to return' })
  selectRows(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Query('filter') filter?: string,
    @Query('sort') sort?: string,
    @Query('limit') limit?: number,
    @Query('offset') offset?: number,
    @Query('select') select?: string,
  ) {
    return this.db.selectRows(projectId, tableName, { filter, sort, limit, offset, select });
  }

  @Post('db/:projectId/:tableName')
  @ApiOperation({ summary: 'Insert a row into a table' })
  insertRow(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Body() data: Record<string, unknown>,
  ) {
    return this.db.insertRow(projectId, tableName, data);
  }

  @Patch('db/:projectId/:tableName/:rowId')
  @ApiOperation({ summary: 'Update a row by ID' })
  updateRow(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Param('rowId') rowId: string,
    @Body() data: Record<string, unknown>,
  ) {
    return this.db.updateRow(projectId, tableName, rowId, data);
  }

  @Delete('db/:projectId/:tableName/:rowId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a row by ID' })
  deleteRow(
    @Param('projectId') projectId: string,
    @Param('tableName') tableName: string,
    @Param('rowId') rowId: string,
  ) {
    return this.db.deleteRow(projectId, tableName, rowId);
  }
}
