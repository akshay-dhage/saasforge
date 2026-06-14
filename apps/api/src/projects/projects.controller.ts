import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { CreateProjectDto, UpdateProjectDto } from './projects.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Projects')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private projects: ProjectsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new project' })
  create(@Request() req: any, @Body() dto: CreateProjectDto) {
    return this.projects.create(req.user.id, dto);
  }

  @Get()
  @ApiOperation({ summary: 'List all projects for the current user' })
  findAll(@Request() req: any) {
    return this.projects.findAll(req.user.id);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single project by ID' })
  findOne(@Param('id') id: string, @Request() req: any) {
    return this.projects.findOne(id, req.user.id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update project name or description' })
  update(@Param('id') id: string, @Request() req: any, @Body() dto: UpdateProjectDto) {
    return this.projects.update(id, req.user.id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a project (owner only)' })
  remove(@Param('id') id: string, @Request() req: any) {
    return this.projects.remove(id, req.user.id);
  }

  @Get(':id/usage')
  @ApiOperation({ summary: 'Get usage stats for a project' })
  getUsage(@Param('id') id: string, @Request() req: any) {
    return this.projects.getUsage(id, req.user.id);
  }
}
