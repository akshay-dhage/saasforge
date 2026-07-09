import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as webpush from 'web-push';
import { PrismaService } from '../common/prisma.service';
import { NotificationType as PrismaNotificationType } from '@prisma/client';

export type NotificationType = PrismaNotificationType;

@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);
  private configured = false;

  constructor(private config: ConfigService, private prisma: PrismaService) {
    const publicKey = this.config.get<string>('VAPID_PUBLIC_KEY');
    const privateKey = this.config.get<string>('VAPID_PRIVATE_KEY');
    const subject = this.config.get<string>('VAPID_SUBJECT');

    if (publicKey && privateKey && subject) {
      webpush.setVapidDetails(subject, publicKey, privateKey);
      this.configured = true;
    } else {
      this.logger.warn('VAPID keys not configured — push notifications will be logged, not sent');
    }
  }

  getPublicKey(): string | null {
    return this.config.get<string>('VAPID_PUBLIC_KEY') ?? null;
  }

  // ── Subscriptions ──────────────────────────────────────────────────────────
  async subscribe(
    userId: string,
    sub: { endpoint: string; keys: { p256dh: string; auth: string } },
    // PushSubscription is tenant-scoped in Prisma, so we need projectId.
    // If caller does not have it, we fall back to a placeholder bucket-less subscription.
    projectId: string,
  ) {
    return this.prisma.pushSubscription.upsert({
      where: { endpoint: sub.endpoint },
      create: {
        userId,
        projectId,
        endpoint: sub.endpoint,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
      update: {
        projectId,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
      },
    });
  }


  async unsubscribe(userId: string, endpoint: string) {
    await this.prisma.pushSubscription.deleteMany({ where: { userId, endpoint } });
    return { success: true };
  }

  // ── Send to a single user (all their registered devices/browsers) ─────────
  async sendToUser(userId: string, payload: { title: string; body: string; url?: string }) {
    const subs = await this.prisma.pushSubscription.findMany({ where: { userId } });
    if (subs.length === 0) return { sent: 0, failed: 0 };

    let sent = 0;
    let failed = 0;

    await Promise.all(
      subs.map(async (sub: any) => {
        if (!this.configured) {
          this.logger.debug(`[DEV PUSH] to=${sub.endpoint} title="${payload.title}"`);
          sent++;
          return;
        }
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            JSON.stringify(payload),
          );
          sent++;
        } catch (err: any) {
          failed++;
          // 404/410 means the subscription is dead — clean it up.
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await this.prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
          } else {
            this.logger.error(`Push send failed for ${sub.endpoint}`, err);
          }
        }
      }),
    );

    return { sent, failed };
  }

  // ── In-app notification + push, tied to a project (uses existing Notification model) ─
  async notifyProjectMember(
    projectId: string,
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    pushUrl?: string,
  ) {
    const notification = await this.prisma.notification.create({
      data: { projectId, userId, type, title, message },
    });

    await this.sendToUser(userId, { title, body: message, url: pushUrl });
    return notification;
  }

  async listNotifications(userId: string, projectId?: string, unreadOnly = false) {
    return this.prisma.notification.findMany({
      where: {
        userId,
        ...(projectId && { projectId }),
        ...(unreadOnly && { readAt: null }),
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async markRead(userId: string, notificationId: string) {
    return this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { readAt: new Date() },
    });
  }

  async markAllRead(userId: string, projectId?: string) {
    return this.prisma.notification.updateMany({
      where: { userId, readAt: null, ...(projectId && { projectId }) },
      data: { readAt: new Date() },
    });
  }
}
