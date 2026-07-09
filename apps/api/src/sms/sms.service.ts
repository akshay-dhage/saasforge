import { Injectable, Logger, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import twilio, { Twilio } from 'twilio';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { UsageService } from '../usage/usage.service';

const SMS_OTP_TTL_SECONDS = 10 * 60;
const SMS_OTP_RESEND_COOLDOWN_SECONDS = 60;

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private client: Twilio | null = null;
  private fromNumber: string | null = null;
  private devMode = false;

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
    private redis: RedisService,
    private usageService: UsageService,
  ) {
    const sid = this.config.get<string>('TWILIO_ACCOUNT_SID');
    const token = this.config.get<string>('TWILIO_AUTH_TOKEN');
    this.fromNumber = this.config.get<string>('TWILIO_FROM_NUMBER') ?? null;

    if (!sid || !token || !this.fromNumber) {
      this.devMode = true;
      this.logger.warn('Twilio not configured — SMS will be logged, not sent');
    } else {
      this.client = twilio(sid, token);
    }
  }

  // ── Core send + log (used by both project SMS API and internal SMS OTP) ───
  async sendSms(projectId: string | null, to: string, body: string, purpose: 'OTP' | 'ALERT' | 'CUSTOM' = 'CUSTOM') {
    let status: 'pending' | 'delivered' | 'failed' = 'pending';
    let twilioSid: string | undefined;
    let errorMsg: string | undefined;

    if (this.devMode || !this.client) {
      this.logger.debug(`[DEV SMS] to=${to} body="${body}"`);
      status = 'delivered';
    } else {
      try {
        const message = await this.client.messages.create({ to, from: this.fromNumber!, body });
        twilioSid = message.sid;
        status = message.status === 'failed' || message.status === 'undelivered' ? 'failed' : 'delivered';
        if (status === 'failed') errorMsg = message.errorMessage ?? 'Delivery failed';
      } catch (err: any) {
        status = 'failed';
        errorMsg = err?.message ?? 'Unknown SMS error';
        this.logger.error(`Failed to send SMS to ${to}`, err);
      }
    }

    // Current Prisma schema for SmsLog only supports: phone, provider, message, status, error, createdAt.
    if (projectId) {
      try {
        await this.prisma.smsLog.create({
          data: {
            phone: to,
            provider: 'twilio',
            message: body,
            status,
            error: errorMsg,
          },
        });
      } catch (err) {
        this.logger.error('Failed to write SmsLog', err);
      }
    }

    return { success: status !== 'failed', sid: twilioSid, error: errorMsg };
  }

  // ── Phone OTP (parallel to email OTP in AuthService) ──────────────────────
  async requestPhoneOtp(phone: string) {
    const cooldownKey = `sms-otp:cooldown:${phone}`;
    if (await this.redis.exists(cooldownKey)) {
      throw new BadRequestException('Please wait before requesting another code');
    }

    // Current Prisma schema for SmsOtpCode only supports: phone, code, expiresAt
    // Delete any existing codes for this phone.
    await this.prisma.smsOtpCode.deleteMany({ where: { phone } });

    const code = this.generateNumericCode(6);
    await this.prisma.smsOtpCode.create({
      data: { phone, code, expiresAt: new Date(Date.now() + SMS_OTP_TTL_SECONDS * 1000) },
    });

    await this.sendSms(null, phone, `Your verification code is ${code}. It expires in 10 minutes.`, 'OTP');
    await this.redis.set(cooldownKey, '1', SMS_OTP_RESEND_COOLDOWN_SECONDS);

    return { success: true, expiresInSeconds: SMS_OTP_TTL_SECONDS };
  }

  async verifyPhoneOtp(phone: string, code: string): Promise<boolean> {
    const record = await this.prisma.smsOtpCode.findFirst({
      where: { phone },
      orderBy: { createdAt: 'desc' },
    });
    if (!record) throw new BadRequestException('No active code for this number — request a new one');
    if (record.expiresAt < new Date()) throw new BadRequestException('Code has expired — request a new one');
    if (record.code !== code) throw new UnauthorizedException('Incorrect code');

    // Current Prisma schema has no consumedAt/attempts; delete the code on successful verification.
    await this.prisma.smsOtpCode.delete({ where: { id: record.id } }).catch(() => {});
    return true;
  }

  private generateNumericCode(length: number): string {
    const max = 10 ** length;
    return crypto.randomInt(0, max).toString().padStart(length, '0');
  }

  // ── Project-facing API (so apps built on Nexus can send SMS via their key) ─
  async sendFromProject(projectId: string, to: string, body: string) {
    await this.usageService.recordApiCall(projectId);
    return this.sendSms(projectId, to, body, 'CUSTOM');
  }

  async getLogs(projectId: string, limit = 50) {
    // Current Prisma schema for SmsLog has no projectId/sentAt.
    return this.prisma.smsLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 200),
    });
  }
}
