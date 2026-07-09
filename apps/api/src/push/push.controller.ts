import { Controller, Get, Post, Delete, Body, Param, Query, UseGuards, Request, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiSecurity, ApiHeader } from '@nestjs/swagger';
import { IsString, ValidateNested, IsOptional } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PushService } from './push.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { ApiKeyGuard, assertScope } from '../database/guards/api-key.guard';

class PushKeysDto {
  @ApiProperty() @IsString() p256dh!: string;
  @ApiProperty() @IsString() auth!: string;
}

class SubscribeDto {
  @ApiProperty() @IsString() endpoint!: string;
  @ApiProperty({ type: PushKeysDto }) @ValidateNested() @Type(() => PushKeysDto) keys!: PushKeysDto;
}

class UnsubscribeDto {
  @ApiProperty() @IsString() endpoint!: string;
}

class SendPushDto {
  @ApiProperty() @IsString() userId!: string;
  @ApiProperty() @IsString() title!: string;
  @ApiProperty() @IsString() body!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() url?: string;
}

@ApiTags('Push Notifications')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('push')
export class PushController {
  constructor(private pushService: PushService) {}

  @Get('vapid-public-key')
  @ApiOperation({ summary: 'Get the VAPID public key needed to subscribe in the browser' })
  getPublicKey() {
    return { publicKey: this.pushService.getPublicKey() };
  }

  @Post('subscribe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Register this browser/device for push notifications' })
  subscribe(@Request() req: any, @Body() dto: SubscribeDto) {
    // Prisma PushSubscription requires projectId; best-effort fallback for user-wide subscriptions.
    // If your frontend always subscribes within a project context, add projectId to SubscribeDto.
    const projectId = req.body?.projectId ?? 'global';
    return this.pushService.subscribe(req.user.id, dto, projectId);
  }

  @Post('unsubscribe')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Stop sending push notifications to this browser/device' })
  unsubscribe(@Request() req: any, @Body() dto: UnsubscribeDto) {
    return this.pushService.unsubscribe(req.user.id, dto.endpoint);
  }

  @Get('notifications')
  @ApiOperation({ summary: 'List your notifications (optionally filtered by project or unread)' })
  list(@Request() req: any, @Query('projectId') projectId?: string, @Query('unread') unread?: string) {
    return this.pushService.listNotifications(req.user.id, projectId, unread === 'true');
  }

  @Post('notifications/:id/read')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark one notification as read' })
  markRead(@Request() req: any, @Param('id') id: string) {
    return this.pushService.markRead(req.user.id, id);
  }

  @Post('notifications/read-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@Request() req: any, @Query('projectId') projectId?: string) {
    return this.pushService.markAllRead(req.user.id, projectId);
  }
}

// ── Project-facing API (external apps sending push to their own users) ──────
@ApiTags('Push Notifications')
@ApiSecurity('ApiKey')
@ApiHeader({ name: 'x-api-key', description: 'Project API key' })
@UseGuards(ApiKeyGuard)
@Controller('push')
export class ProjectPushController {
  constructor(private pushService: PushService) {}

  @Post(':projectId/send')
  @ApiOperation({ summary: 'Send a push notification to one of your project users (by Nexus user ID)' })
  async send(@Param('projectId') projectId: string, @Request() req: any, @Body() dto: SendPushDto) {
    assertScope(req, 'WRITE');
    return this.pushService.notifyProjectMember(projectId, dto.userId, 'CUSTOM', dto.title, dto.body, dto.url);
  }
}
