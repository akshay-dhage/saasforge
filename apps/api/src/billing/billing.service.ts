import {
  Injectable, NotFoundException, ForbiddenException, BadRequestException, Logger
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma.service';
import { EmailService } from '../email/email.service';
import { UsageService } from '../usage/usage.service';
import { PushService } from '../push/push.service';
import Razorpay from 'razorpay';
import * as crypto from 'crypto';
import { IsEnum, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SubscribeDto {
  @ApiProperty({ enum: ['STARTER', 'PRO', 'BUSINESS'] }) @IsEnum(['STARTER', 'PRO', 'BUSINESS']) plan: string;
}

export class VerifyPaymentDto {
  @ApiProperty() @IsString() razorpay_order_id: string;
  @ApiProperty() @IsString() razorpay_payment_id: string;
  @ApiProperty() @IsString() razorpay_signature: string;
  @ApiProperty() @IsString() plan: string;
}

const PLAN_PRICES: Record<string, number> = {
  STARTER: 99900, PRO: 349900, BUSINESS: 999900,
};

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);
  private razorpay: Razorpay | null = null;

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private emailService: EmailService,
    private usageService: UsageService,
    private pushService: PushService,
  ) {
    const keyId = config.get<string>('RAZORPAY_KEY_ID');
    const keySecret = config.get<string>('RAZORPAY_KEY_SECRET');
    if (keyId && keySecret) {
      this.razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
      this.logger.log('Billing mode: live (Razorpay configured)');
    } else {
      this.logger.warn('Billing mode: dev (Razorpay not configured) — upgrades will be DB-only');
    }
  }

  async getProjectBilling(projectId: string, userId: string) {
    await this.assertOwner(projectId, userId);
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, name: true, plan: true, subscription: true },
    });
    if (!project) throw new NotFoundException('Project not found');
    return project;
  }

  async createOrder(projectId: string, userId: string, dto: SubscribeDto) {
    await this.assertOwner(projectId, userId);
    const amount = PLAN_PRICES[dto.plan];
    if (!amount) throw new BadRequestException('Invalid plan');

    if (!this.razorpay) {
      // Dev mode: upgrade directly
      await this.prisma.project.update({
        where: { id: projectId },
        data: { plan: dto.plan as any },
      });
      return { success: true, devMode: true, message: `Upgraded to ${dto.plan} (dev mode — no Razorpay)` };
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true } });
    const order = await this.razorpay.orders.create({
      amount, currency: 'INR',
      notes: { projectId, plan: dto.plan, userId },
    });

    // Create a payment record
    await this.prisma.payment.create({
      data: {
        userId, projectId,
        razorpayOrderId: order.id as string,
        amountPaise: amount,
        currency: 'INR',
        status: 'created',
        description: `Upgrade to ${dto.plan}`,
      },
    });

    return {
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: this.config.get('RAZORPAY_KEY_ID'),
      prefill: { name: user?.name, email: user?.email },
    };
  }

  async verifyPayment(projectId: string, userId: string, dto: VerifyPaymentDto) {
    await this.assertOwner(projectId, userId);
    const keySecret = this.config.get<string>('RAZORPAY_KEY_SECRET') ?? '';
    const generated = crypto
      .createHmac('sha256', keySecret)
      .update(`${dto.razorpay_order_id}|${dto.razorpay_payment_id}`)
      .digest('hex');

    if (generated !== dto.razorpay_signature) {
      // Notify the user their payment failed verification, then surface the error.
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
      if (user) {
        await this.emailService.sendPaymentFailedEmail(user.email, dto.plan, projectId);
        await this.pushService.notifyProjectMember(
          projectId, userId, 'PAYMENT_FAILED',
          'Payment failed',
          `We couldn't process your payment for the ${dto.plan} plan.`,
        );
      }
      throw new BadRequestException('Payment verification failed');
    }

    const now = new Date();
    const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    await this.prisma.$transaction([
      this.prisma.project.update({
        where: { id: projectId },
        data: { plan: dto.plan as any },
      }),
      this.prisma.payment.updateMany({
        where: { projectId, razorpayOrderId: dto.razorpay_order_id },
        data: { razorpayPayId: dto.razorpay_payment_id, status: 'captured' },
      }),
      this.prisma.subscription.upsert({
        where: { projectId },
        create: {
          userId, projectId, planId: dto.plan,
          razorpaySubId: dto.razorpay_payment_id,
          status: 'ACTIVE',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
        update: {
          planId: dto.plan,
          status: 'ACTIVE',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
      }),
    ]);

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (user) {
      const amountRupees = (PLAN_PRICES[dto.plan] / 100).toLocaleString('en-IN');
      await this.emailService.sendPaymentSuccessEmail(user.email, dto.plan, `₹${amountRupees}`, projectId);
      await this.pushService.notifyProjectMember(
        projectId, userId, 'PAYMENT_SUCCESS',
        'Payment successful',
        `Your ${dto.plan} plan is now active.`,
      );
    }

    return { success: true };
  }

  async cancelSubscription(projectId: string, userId: string) {
    await this.assertOwner(projectId, userId);
    await this.prisma.$transaction([
      this.prisma.project.update({ where: { id: projectId }, data: { plan: 'FREE' } }),
      this.prisma.subscription.updateMany({
        where: { projectId },
        data: { status: 'CANCELLED', cancelledAt: new Date() },
      }),
    ]);
    return { success: true, message: 'Subscription cancelled, reverted to Free plan' };
  }

  async handleWebhook(payload: any, signature: string) {
    const secret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET') ?? '';
    const generated = crypto.createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex');
    if (generated !== signature) throw new BadRequestException('Invalid webhook signature');

    const { event } = payload;
    if (event === 'payment.captured') {
      const notes = payload.payload?.payment?.entity?.notes;
      if (notes?.projectId && notes?.plan) {
        await this.prisma.project.update({ where: { id: notes.projectId }, data: { plan: notes.plan } });
      }
    }
    return { received: true };
  }

  private async assertOwner(projectId: string, userId: string) {
    const m = await this.prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId } } });
    if (!m || m.role !== 'OWNER') throw new ForbiddenException('Only the project owner can manage billing');
    return m;
  }
}
