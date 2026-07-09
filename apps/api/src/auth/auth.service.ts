import {
  Injectable, UnauthorizedException, ConflictException,
  NotFoundException, BadRequestException, Logger
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
import { EmailService } from '../email/email.service';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

import { RegisterDto, LoginDto } from './auth.dto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private jwtService: JwtService,
    private config: ConfigService,
    private emailService: EmailService,
  ) {}

  // ── Local strategy support ────────────────────────────────────────────────
  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    if (!user) return null;
    if (!user.passwordHash) return null; // OTP-only account
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return null;
    return this.sanitize(user);
  }

  // ── Register ──────────────────────────────────────────────────────────────
  async register(dto: RegisterDto) {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (exists) throw new ConflictException('An account with this email already exists');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: { email: dto.email.toLowerCase(), name: dto.name, passwordHash },
    });

    const verifyToken = crypto.randomBytes(32).toString('hex');
    await this.prisma.emailToken.create({
      data: {
          userId: user.id,
        token: verifyToken,
        type: 'EMAIL_VERIFY',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });

    await this.emailService.sendVerificationEmail(user.email, verifyToken);

    // Welcome email (best-effort; do not block signup on provider failures)
    try {
      await this.emailService.sendWelcomeEmail(user.email, user.name);
    } catch (e) {
      this.logger.warn(`Welcome email failed for ${user.email}: ${e instanceof Error ? e.message : String(e)}`);
    }

    const { accessToken, refreshToken } = await this.generateTokens(user.id, user.email, user.role);
    return { user: this.sanitize(user), accessToken, refreshToken };
  }

  // ── Login ─────────────────────────────────────────────────────────────────
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (!user) throw new UnauthorizedException('Invalid email or password');
    if (!user.passwordHash) throw new UnauthorizedException('This account uses OTP login. Please use Sign in with email code.');
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid email or password');
    const { accessToken, refreshToken } = await this.generateTokens(user.id, user.email, user.role);
    return { user: this.sanitize(user), accessToken, refreshToken };
  }

  // ── Logout ────────────────────────────────────────────────────────────────
  async logout(userId: string, jti?: string) {
    if (jti) {
      const ttl = this.config.get<number>('JWT_ACCESS_TTL', 900);
      // FIX: was 'blacklist:jti:${jti}' but RedisService checks 'blacklist:${jti}'
      await this.redis.blacklistToken(jti, ttl);
    }
    await this.redis.revokeAllRefreshTokens(userId);
    return { success: true, message: 'Logged out' };
  }


  // ── Refresh Tokens ────────────────────────────────────────────────────────
  async refreshTokens(userId: string, incomingRefreshToken: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();

    // FIX: use SHA-256 (deterministic) not bcrypt (non-deterministic) for Redis key lookup
    const tokenHash = crypto.createHash('sha256').update(incomingRefreshToken).digest('hex');
    const storedHash = await this.redis.getRefreshToken(userId, tokenHash);
    if (!storedHash) throw new UnauthorizedException('Session expired — please log in again');

    // storedHash is only the deterministic sha256(refreshToken) stored as the Redis value.
    // Redis key existence is the session validation; do not bcrypt-compare the raw JWT.
    const expectedStored = storedHash;
    if (!expectedStored) {
      throw new UnauthorizedException('Session expired — please log in again');
    }

    // Rotate session: revoke all existing refresh tokens for the user, then issue new pair.
    await this.redis.revokeAllRefreshTokens(userId);
    return this.generateTokens(user.id, user.email, user.role);

  }

  // ── Me ────────────────────────────────────────────────────────────────────
  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { _count: { select: { ownedProjects: true } } },
    });
    if (!user) throw new UnauthorizedException('User not found');
    return this.sanitize(user);
  }

  // ── Update Profile ────────────────────────────────────────────────────────
  async updateProfile(userId: string, dto: { name?: string; avatarUrl?: string }) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.name && { name: dto.name.trim() }),
        ...(dto.avatarUrl !== undefined && { avatarUrl: dto.avatarUrl }),
      },
    });
    return this.sanitize(user);
  }

  // ── Change Password ───────────────────────────────────────────────────────
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');
    if (!user.passwordHash) throw new BadRequestException('This account uses social login and has no password to change. Set one via "forgot password" first.');
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    await this.redis.revokeAllRefreshTokens(userId);
    return { success: true };
  }

  // ── Delete Account ────────────────────────────────────────────────────────
  async deleteAccount(userId: string) {
    await this.prisma.user.delete({ where: { id: userId } });
    await this.redis.revokeAllRefreshTokens(userId);
    return { success: true };
  }

  // ── Verify Email ──────────────────────────────────────────────────────────
  async verifyEmail(token: string) {
    const record = await this.prisma.emailToken.findFirst({
      where: { token, type: 'EMAIL_VERIFY', expiresAt: { gt: new Date() } },
    });
    if (!record) throw new BadRequestException('Invalid or expired verification link');
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { emailVerified: true } }),
      this.prisma.emailToken.delete({ where: { id: record.id } }),
    ]);
    return { success: true };
  }

  // ── Forgot Password ───────────────────────────────────────────────────────
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    // Avoid email enumeration.
    // Always return a generic message; reset token is stored only when user exists.
    if (!user) {
      return {
        message: 'If an account exists, a password reset link has been sent.',
        success: true,
      };
    }




    await this.prisma.emailToken.deleteMany({
      where: { userId: user.id, type: 'reset' },
    });

    const token = crypto.randomBytes(32).toString('hex');

    await this.prisma.emailToken.create({
      data: {
        userId: user.id, token, type: 'reset',

        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    await this.emailService.sendPasswordResetEmail(user.email, token);
    return {
      message: 'If an account exists, a password reset link has been sent.',
      success: true,
    };

  }

  // ── Reset Password ────────────────────────────────────────────────────────
  async resetPassword(token: string, newPassword: string) {
    const record = await this.prisma.emailToken.findFirst({
      where: { token, type: 'reset', expiresAt: { gt: new Date() } },
    });

    if (!record) throw new BadRequestException('Invalid or expired reset link');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      this.prisma.emailToken.delete({ where: { id: record.id } }),
    ]);
    await this.redis.revokeAllRefreshTokens(record.userId);
    return { success: true };
  }

  // ── OTP: Send ─────────────────────────────────────────────────────────────

  async requestOtp(email: string) {
    const normalizedEmail = email.toLowerCase();

    const rl = await this.redis.checkRateLimit(`otp:send:${normalizedEmail}`, 5, 60 * 60);
    if (!rl.allowed) {
      throw new BadRequestException('Too many OTP requests. Please try again later.');
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);


    await this.prisma.otpCode.deleteMany({ where: { purpose: 'EMAIL_LOGIN', code: { not: otp } } }).catch(() => undefined);
    await this.prisma.otpCode.create({
      data: {
        phone: null,
        userId: null,
        purpose: 'EMAIL_LOGIN',
        code: otp,
        expiresAt,
      },
    });

    await this.emailService.sendOtpEmail(normalizedEmail, otp);
    return { success: true };
  }

  // ── OTP: Verify ───────────────────────────────────────────────────────────
  async verifyOtp(email: string, otp: string) {
    const normalizedEmail = email.toLowerCase();


    const record = await this.prisma.otpCode.findFirst({
      where: {
        purpose: 'EMAIL_LOGIN',
        phone: null,
        userId: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) throw new BadRequestException('Invalid or expired OTP');

    const valid = otp === record.code || (await bcrypt.compare(otp, record.code));

    if (!valid) throw new BadRequestException('Invalid or expired OTP');

    await this.prisma.otpCode.delete({ where: { id: record.id } });

    let user = await this.prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email: normalizedEmail,
          name: normalizedEmail.split('@')[0] || normalizedEmail,
          passwordHash: 'OTP_ONLY',
          emailVerified: true,

        },
      });
    } else if (!user.emailVerified) {
      await this.prisma.user.update({ where: { id: user.id }, data: { emailVerified: true } });
    }

    const { accessToken, refreshToken } = await this.generateTokens(user.id, user.email, user.role);
    return { user: this.sanitize(user), accessToken, refreshToken };
  }

  // ── Token helpers ─────────────────────────────────────────────────────────
  private async generateTokens(userId: string, email: string, role: string) {
    const jti = uuidv4();
    const accessTtl = this.config.get<number>('JWT_ACCESS_TTL', 900);
    const refreshTtl = this.config.get<number>('JWT_REFRESH_TTL', 604800);

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { sub: userId, email, role, jti },
        { secret: this.config.get('JWT_SECRET'), expiresIn: accessTtl },
      ),
      this.jwtService.signAsync(
        { sub: userId, email, type: 'refresh' },
        { secret: this.config.get('JWT_REFRESH_SECRET'), expiresIn: refreshTtl },
      ),
    ]);

    // FIX: store with SHA-256 hash (deterministic) so refreshTokens() can look it up
    const refreshHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await this.redis.storeRefreshToken(userId, refreshHash, refreshTtl);
    return { accessToken, refreshToken };
  }

  // ── Phone OTP: Send ─────────────────────────────────────────────────────────
  async requestPhoneOtp(_phone: string) {
    // Phone OTP not implemented in this build.
    throw new BadRequestException('Phone OTP is not implemented in this build');
  }

  // ── Phone OTP: Verify ──────────────────────────────────────────────────────
  async verifyPhoneOtp(_phone: string, _code: string) {
    throw new BadRequestException('Phone OTP is not implemented in this build');
  }

  // ── Google Login ───────────────────────────────────────────────────────────
  async googleLogin(_idToken: string) {
    throw new BadRequestException('Google login is not implemented in this build');
  }


  private sanitize(user: any) {
    const { passwordHash, ...safe } = user;
    return safe;
  }

}
