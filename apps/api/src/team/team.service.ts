import {
  Injectable, NotFoundException, ForbiddenException,
  ConflictException, BadRequestException
} from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { IsEmail, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export enum TeamRole { ADMIN = 'ADMIN', MEMBER = 'MEMBER' }

export class InviteMemberDto {
  @ApiProperty() @IsEmail() email: string;
  @ApiProperty({ enum: TeamRole }) @IsEnum(TeamRole) role: TeamRole;
}

export class UpdateMemberRoleDto {
  @ApiProperty({ enum: TeamRole }) @IsEnum(TeamRole) role: TeamRole;
}

@Injectable()
export class TeamService {
  constructor(private prisma: PrismaService) {}

  async getMembers(projectId: string, userId: string) {
    await this.assertMember(projectId, userId);
    return this.prisma.projectMember.findMany({
      where: { projectId },
      select: {
        id: true, role: true, joinedAt: true,
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
      },
      orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
    });
  }

  async inviteMember(projectId: string, requesterId: string, dto: InviteMemberDto) {
    await this.assertAdminOrOwner(projectId, requesterId);
    const target = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (!target) throw new NotFoundException(`No Nexus account found for ${dto.email}`);

    const exists = await this.prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: target.id } },
    });
    if (exists) throw new ConflictException('User is already a member of this project');

    return this.prisma.projectMember.create({
      data: { projectId, userId: target.id, role: dto.role as any, joinedAt: new Date() },
      select: { id: true, role: true, user: { select: { id: true, name: true, email: true } } },
    });
  }

  async updateRole(projectId: string, memberId: string, requesterId: string, dto: UpdateMemberRoleDto) {
    await this.assertAdminOrOwner(projectId, requesterId);
    const member = await this.prisma.projectMember.findFirst({ where: { id: memberId, projectId } });
    if (!member) throw new NotFoundException('Member not found');
    if (member.role === 'OWNER') throw new ForbiddenException('Cannot change the owner role');
    return this.prisma.projectMember.update({ where: { id: memberId }, data: { role: dto.role as any } });
  }

  async removeMember(projectId: string, memberId: string, requesterId: string) {
    await this.assertAdminOrOwner(projectId, requesterId);
    const member = await this.prisma.projectMember.findFirst({ where: { id: memberId, projectId } });
    if (!member) throw new NotFoundException('Member not found');
    if (member.role === 'OWNER') throw new ForbiddenException('Cannot remove the project owner');
    if (member.userId === requesterId) throw new BadRequestException('You cannot remove yourself');
    return this.prisma.projectMember.delete({ where: { id: memberId } });
  }

  private async assertMember(projectId: string, userId: string) {
    const m = await this.prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } } });
    if (!m) throw new ForbiddenException('Access denied');
    return m;
  }

  private async assertAdminOrOwner(projectId: string, userId: string) {
    const m = await this.prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } } });
    if (!m || (m.role !== 'OWNER' && m.role !== 'ADMIN')) throw new ForbiddenException('Insufficient permissions');
    return m;
  }
}
