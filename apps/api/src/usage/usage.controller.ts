import { Controller, Get, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { UsageService } from './usage.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Usage')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('projects/:projectId/usage')
export class UsageController {
  constructor(private readonly usageService: UsageService) {}

  @Get()
  @ApiOperation({ summary: 'Get usage stats for a project (last 7 days)' })
  getProjectUsage(@Param('projectId') projectId: string, @Request() req: any) {
    return this.usageService.getProjectUsage(projectId, req.user.id);
  }
}
