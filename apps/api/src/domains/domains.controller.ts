import { Controller, Get, Post, Delete, Body, Param, UseGuards, Request, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { DomainsService } from './domains.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

class AddDomainDto {
  @ApiProperty({ example: 'api.yourapp.com' }) @IsString() domain!: string;
}

@ApiTags('Custom Domains')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('projects/:projectId/domains')
export class DomainsController {
  constructor(private domains: DomainsService) {}

  @Post()
  @ApiOperation({ summary: 'Register a custom domain for this project' })
  add(@Param('projectId') projectId: string, @Request() req: any, @Body() dto: AddDomainDto) {
    return this.domains.addDomain(projectId, req.user.id, dto.domain);
  }

  @Get()
  @ApiOperation({ summary: 'List custom domains for this project' })
  list(@Param('projectId') projectId: string, @Request() req: any) {
    return this.domains.listDomains(projectId, req.user.id);
  }

  @Post(':domainId/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Check DNS for the verification TXT record and mark the domain verified' })
  verify(@Param('projectId') projectId: string, @Param('domainId') domainId: string, @Request() req: any) {
    return this.domains.verifyDomain(projectId, req.user.id, domainId);
  }

  @Delete(':domainId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a custom domain' })
  remove(@Param('projectId') projectId: string, @Param('domainId') domainId: string, @Request() req: any) {
    return this.domains.removeDomain(projectId, req.user.id, domainId);
  }
}
