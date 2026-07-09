import { Controller, Get, Post, Param, Body, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { TemplatesService } from './templates.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

class CreateFromTemplateDto {
  @ApiProperty({ example: 'My Marketplace' }) @IsString() @MinLength(2) @MaxLength(100) projectName!: string;
}

@ApiTags('Templates')
@Controller('templates')
export class TemplatesController {
  constructor(private templates: TemplatesService) {}

  @Get()
  @ApiOperation({ summary: 'List available ready-to-use business templates' })
  list() {
    return this.templates.list();
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get details of a single template' })
  get(@Param('slug') slug: string) {
    return this.templates.getBySlug(slug);
  }

  @Post(':slug/create-project')
  @ApiBearerAuth('JWT')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Create a new project pre-populated from this template' })
  createProject(@Param('slug') slug: string, @Request() req: any, @Body() dto: CreateFromTemplateDto) {
    return this.templates.createProjectFromTemplate(req.user.id, slug, dto.projectName);
  }
}
