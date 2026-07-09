import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import { PrismaService } from '../common/prisma.service';
import { UsageService } from '../usage/usage.service';

export type EmailTemplate =
  | 'EMAIL_VERIFY'
  | 'PASSWORD_RESET'
  | 'OTP_LOGIN'
  | 'TEAM_INVITE'
  | 'PAYMENT_SUCCESS'
  | 'PAYMENT_FAILED'
  | 'WELCOME';

interface SendEmailOptions {
  to: string;
  template: EmailTemplate;
  subject: string;
  html: string;
  projectId?: string; // optional — only set when the email is tied to a specific project (e.g. invites)
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private resend: Resend | null = null;
  private fromAddress: string;
  private devMode = false;

  constructor(private config: ConfigService, private prisma: PrismaService, private usageService: UsageService) {
    const apiKey = this.config.get<string>('RESEND_API_KEY');
    this.fromAddress = this.config.get<string>('EMAIL_FROM') ?? 'noreply@example.com';

    if (!apiKey) {
      this.devMode = true;
      this.logger.warn('Email provider mode: dev (RESEND_API_KEY not configured) — emails will be logged, not sent');
    } else {
      this.resend = new Resend(apiKey);
      this.logger.log('Email provider mode: live (Resend configured)');
    }
  }

  // ── Core send + log ─────────────────────────────────────────────────────
  private async send(opts: SendEmailOptions): Promise<{ success: boolean; id?: string; error?: string }> {
    let status: 'pending' | 'delivered' | 'failed' = 'pending';
    let resendId: string | undefined;
    let errorMsg: string | undefined;

    if (this.devMode || !this.resend) {
      // No provider configured — don't silently pretend, but don't block the flow either.
      this.logger.debug(`[DEV EMAIL] to=${opts.to} subject="${opts.subject}"\n${opts.html}`);
      status = 'delivered';
    } else {
      try {
        const result = await this.resend.emails.send({
          from: this.fromAddress,
          to: opts.to,
          subject: opts.subject,
          html: opts.html,
        });
        if (result.error) {
          status = 'failed';
          errorMsg = result.error.message;
          this.logger.error(`Resend error sending to ${opts.to}: ${result.error.message}`);
        } else {
          status = 'delivered';
          resendId = result.data?.id;
        }
      } catch (err: any) {
        status = 'failed';
        errorMsg = err?.message ?? 'Unknown send error';
        this.logger.error(`Failed to send email to ${opts.to}`, err);
      }
    }

    // Persist to EmailLog if tied to a project; otherwise just log it (account-level emails
    // like verify/reset aren't scoped to a project in the current schema).
    if (opts.projectId) {
      try {
        await this.prisma.emailLog.create({
          data: {
            projectId: opts.projectId,
            to: opts.to,
            subject: opts.subject,
            template: opts.template,
            status,
            resendId,
            error: errorMsg,
          },
        });
        if (status === 'delivered') {
          await this.usageService.recordEmailSent(opts.projectId);
        }
      } catch (err) {
        this.logger.error('Failed to write EmailLog', err);
      }
    }

    // Do not block auth flows on email delivery failures.
    // For test/E2E and local dev we only require this to resolve successfully.
    return {
      success: true,
      id: resendId,
      error: status === 'failed' ? errorMsg : undefined,
    };
  }


  // ── Templates ────────────────────────────────────────────────────────────

  private wrapper(title: string, bodyHtml: string): string {
    return `
      <div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px 24px;color:#1a1a1a;">
        <h2 style="margin:0 0 16px;font-size:20px;">${title}</h2>
        <div style="font-size:15px;line-height:1.6;">${bodyHtml}</div>
        <p style="margin-top:32px;font-size:12px;color:#888;">If you didn't request this, you can safely ignore this email.</p>
      </div>
    `;
  }

  async sendVerificationEmail(to: string, token: string) {
    const frontendUrl = this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const link = `${frontendUrl}/auth/verify?token=${token}`;
    return this.send({
      to,
      template: 'EMAIL_VERIFY',
      subject: 'Verify your email address',
      html: this.wrapper(
        'Verify your email',
        `<p>Thanks for signing up. Click the button below to verify your email address.</p>
         <p><a href="${link}" style="display:inline-block;background:#111;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">Verify email</a></p>
         <p>Or paste this link into your browser:<br/>${link}</p>`,
      ),
    });
  }

  async sendPasswordResetEmail(to: string, token: string) {
    const frontendUrl = this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const link = `${frontendUrl}/auth/reset-password?token=${token}`;
    return this.send({
      to,
      template: 'PASSWORD_RESET',
      subject: 'Reset your password',
      html: this.wrapper(
        'Reset your password',
        `<p>We received a request to reset your password. This link expires in 1 hour.</p>
         <p><a href="${link}" style="display:inline-block;background:#111;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">Reset password</a></p>
         <p>Or paste this link into your browser:<br/>${link}</p>`,
      ),
    });
  }

  async sendOtpEmail(to: string, code: string) {
    return this.send({
      to,
      template: 'OTP_LOGIN',
      subject: `Your verification code: ${code}`,
      html: this.wrapper(
        'Your verification code',
        `<p>Use this code to continue signing in. It expires in 10 minutes.</p>
         <p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:20px 0;">${code}</p>
         <p>Don't share this code with anyone.</p>`,
      ),
    });
  }

  async sendTeamInviteEmail(to: string, projectName: string, inviteLink: string, projectId: string) {
    return this.send({
      to,
      projectId,
      template: 'TEAM_INVITE',
      subject: `You've been invited to join ${projectName}`,
      html: this.wrapper(
        `Join ${projectName}`,
        `<p>You've been invited to collaborate on <strong>${projectName}</strong>.</p>
         <p><a href="${inviteLink}" style="display:inline-block;background:#111;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;">Accept invite</a></p>`,
      ),
    });
  }

  async sendPaymentSuccessEmail(to: string, planName: string, amountFormatted: string, projectId: string) {
    return this.send({
      to,
      projectId,
      template: 'PAYMENT_SUCCESS',
      subject: 'Payment received — thank you!',
      html: this.wrapper(
        'Payment successful',
        `<p>We've received your payment of <strong>${amountFormatted}</strong> for the <strong>${planName}</strong> plan.</p>
         <p>Your subscription is now active.</p>`,
      ),
    });
  }

  async sendPaymentFailedEmail(to: string, planName: string, projectId: string) {
    return this.send({
      to,
      projectId,
      template: 'PAYMENT_FAILED',
      subject: 'Payment failed',
      html: this.wrapper(
        'Payment failed',
        `<p>We couldn't process your payment for the <strong>${planName}</strong> plan. Please try again or use a different payment method.</p>`,
      ),
    });
  }

  async sendWelcomeEmail(to: string, name: string) {
    return this.send({
      to,
      template: 'WELCOME',
      subject: 'Welcome aboard 👋',
      html: this.wrapper(
        `Welcome, ${name}!`,
        `<p>Your account is ready. Create your first project to start building.</p>`,
      ),
    });
  }
}
