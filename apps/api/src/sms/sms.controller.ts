import { Controller, Post, Get, Body, Param, Query, UseGuards, Request } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiSecurity, ApiHeader } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { SmsService } from './sms.service';
import { ApiKeyGuard, assertScope } from '../database/guards/api-key.guard';

export class SendSmsDto {
  @ApiProperty({ example: '+919876543210' }) @IsString() to!: string;
  @ApiProperty({ example: 'Your order has shipped!' }) @IsString() @MinLength(1) @MaxLength(1600) body!: string;
}

@ApiTags('SMS')
@ApiSecurity('ApiKey')
@ApiHeader({ name: 'x-api-key', description: 'Project API key' })
@UseGuards(ApiKeyGuard)
@Controller('sms')
export class SmsController {
  constructor(private smsService: SmsService) {}

  @Post(':projectId/send')
  @ApiOperation({ summary: 'Send an SMS from your project' })
  async send(@Param('projectId') projectId: string, @Request() req: any, @Body() dto: SendSmsDto) {
    assertScope(req, 'WRITE');
    return this.smsService.sendFromProject(projectId, dto.to, dto.body);
  }

  @Get(':projectId/logs')
  @ApiOperation({ summary: 'List recent SMS sent from this project' })
  async logs(@Param('projectId') projectId: string, @Request() req: any, @Query('limit') limit?: number) {
    assertScope(req, 'READ');
    return this.smsService.getLogs(projectId, limit ? Number(limit) : 50);
  }
}
