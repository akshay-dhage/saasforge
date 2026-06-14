import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TeamService, InviteMemberDto, UpdateMemberRoleDto } from './team.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@ApiTags('Team')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('projects/:projectId/team')
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Get()
  @ApiOperation({ summary: 'List team members' })
  getMembers(@Param('projectId') projectId: string, @Request() req: any) {
    return this.teamService.getMembers(projectId, req.user.id);
  }

  @Post('invite')
  @ApiOperation({ summary: 'Invite a user to the project' })
  inviteMember(@Param('projectId') projectId: string, @Body() dto: InviteMemberDto, @Request() req: any) {
    return this.teamService.inviteMember(projectId, req.user.id, dto);
  }

  @Patch(':memberId')
  @ApiOperation({ summary: 'Update a member role' })
  updateRole(@Param('projectId') projectId: string, @Param('memberId') memberId: string, @Body() dto: UpdateMemberRoleDto, @Request() req: any) {
    return this.teamService.updateRole(projectId, memberId, req.user.id, dto);
  }

  @Delete(':memberId')
  @ApiOperation({ summary: 'Remove a member from the project' })
  removeMember(@Param('projectId') projectId: string, @Param('memberId') memberId: string, @Request() req: any) {
    return this.teamService.removeMember(projectId, memberId, req.user.id);
  }
}
