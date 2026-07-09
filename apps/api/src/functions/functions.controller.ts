import {
  Controller, Get, Post, Patch, Delete, Body, Param,
  UseGuards, Request, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiSecurity, ApiHeader } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, IsIn, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { FunctionsService } from './functions.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiKeyGuard, assertScope } from '../database/guards/api-key.guard';

class CreateFunctionDto {
  @ApiProperty({ example: 'calculateShipping' }) @IsString() @MaxLength(64) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiProperty({ example: '(ctx) => { return { total: ctx.input.weight * 2 }; }' })
  @IsString() @MaxLength(50000) code!: string;
  @ApiPropertyOptional({ enum: ['HTTP', 'ON_INSERT', 'ON_UPDATE', 'ON_DELETE'] })
  @IsOptional() @IsIn(['HTTP', 'ON_INSERT', 'ON_UPDATE', 'ON_DELETE']) trigger?: string;
  @ApiPropertyOptional({ description: 'Required for ON_INSERT/ON_UPDATE/ON_DELETE triggers' })
  @IsOptional() @IsString() tableName?: string;
}

class UpdateFunctionDto {
  // Current Prisma schema for CloudFunction only supports: entrypoint, runtime (and name for unique lookups)
  @ApiPropertyOptional() @IsOptional() @IsString() entrypoint?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() runtime?: string;

  // Backwards-compatible fields (ignored by current FunctionsService/CloudFunction schema)
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(50000) code?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() enabled?: boolean;
}

// ── Dashboard: function management (JWT) ──────────────────────────────────────
@ApiTags('Functions')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('projects/:projectId/functions')
export class FunctionsController {
  constructor(private functions: FunctionsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a sandboxed backend function' })
  create(@Param('projectId') projectId: string, @Request() req: any, @Body() dto: CreateFunctionDto) {
    return this.functions.create(projectId, req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List functions in a project' })
  list(@Param('projectId') projectId: string, @Request() req: any) {
    return this.functions.list(projectId, req.user.id);
  }

  @Patch(':name')
  @ApiOperation({ summary: 'Update a function (code, description, enabled)' })
  update(@Param('projectId') projectId: string, @Param('name') name: string, @Request() req: any, @Body() dto: UpdateFunctionDto) {
    return this.functions.update(projectId, req.user.id, name, dto);
  }

  @Delete(':name')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a function' })
  remove(@Param('projectId') projectId: string, @Param('name') name: string, @Request() req: any) {
    return this.functions.delete(projectId, req.user.id, name);
  }

  @Post(':name/test')
  @ApiOperation({ summary: 'Run a function with test input from the dashboard' })
  test(@Param('projectId') projectId: string, @Param('name') name: string, @Request() req: any, @Body() input: unknown) {
    return this.functions.invokeHttp(projectId, name, input);
  }
}

// ── Auto API: invoke an HTTP-triggered function (API key) ─────────────────────
@ApiTags('Functions Auto API')
@ApiSecurity('ApiKey')
@ApiHeader({ name: 'x-api-key', description: 'Project API key' })
@UseGuards(ApiKeyGuard)
@Controller('functions')
export class FunctionsAutoApiController {
  constructor(private functions: FunctionsService) {}

  @Post(':projectId/:name/invoke')
  @ApiOperation({ summary: 'Invoke an HTTP-triggered backend function' })
  invoke(
    @Param('projectId') projectId: string,
    @Param('name') name: string,
    @Request() req: any,
    @Body() input: unknown,
  ) {
    assertScope(req, 'WRITE');
    return this.functions.invokeHttp(projectId, name, input);
  }
}
