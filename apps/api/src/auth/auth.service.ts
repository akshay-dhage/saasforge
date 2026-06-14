import {
  Injectable, UnauthorizedException, ConflictException,
  NotFoundException, BadRequestException, ForbiddenException, Logger
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../common/prisma.service';
import { RedisService } from '../common/redis.service';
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
  ) {}

  // ── Local strategy support (username/password) ───────────────────────────
  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });
    if (!user) return null;
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return null;
    return this.sanitize(user);
  }

  // ── Register ─────────────────────────────────────────────────────────────
  async register(dto: RegisterDto) {

    const exists = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (exists) throw new ConflictException('An account with this email already exists');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: { email: dto.email.toLowerCase(), name: dto.name, passwordHash },
    });

    // Send email verification token
    const verifyToken = crypto.randomBytes(32).toString('hex');
    await this.prisma.emailToken.create({
      data: { userId: user.id, token: verifyToken, type: 'EMAIL_VERIFY', expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    });
    // TODO: await emailService.sendVerification(user.email, verifyToken);

    const { accessToken, refreshToken } = await this.generateTokens(user.id, user.email, user.role);
    return { user: this.sanitize(user), accessToken, refreshToken };
  }

  // ── Login ─────────────────────────────────────────────────────────────────
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (!user) throw new UnauthorizedException('Invalid email or password');
    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) throw new UnauthorizedException('Invalid email or password');
    const { accessToken, refreshToken } = await this.generateTokens(user.id, user.email, user.role);
    return { user: this.sanitize(user), accessToken, refreshToken };
  }

  // ── Logout ────────────────────────────────────────────────────────────────
  async logout(userId: string, jti?: string) {
    if (jti) {
      const ttl = this.config.get<number>('JWT_ACCESS_TTL', 900);
      await this.redis.set(`blacklist:jti:${jti}`, '1', ttl);
    }
    await this.redis.del(`refresh:${userId}`);
    return { success: true };
  }

  // ── Refresh Tokens ────────────────────────────────────────────────────────
  async refreshTokens(userId: string, incomingRefreshToken: string) {
    const storedHash = await this.redis.get(`refresh:${userId}`);
    if (!storedHash) throw new UnauthorizedException('Session expired — please log in again');
    const valid = await bcrypt.compare(incomingRefreshToken, storedHash);
    if (!valid) {
      await this.redis.del(`refresh:${userId}`);
      throw new UnauthorizedException('Invalid refresh token');
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException();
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
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new BadRequestException('Current password is incorrect');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    // Invalidate all sessions
    await this.redis.del(`refresh:${userId}`);
    return { success: true };
  }

  // ── Delete Account ────────────────────────────────────────────────────────
  async deleteAccount(userId: string) {
    // Delete owned projects cascade handles all relations
    await this.prisma.user.delete({ where: { id: userId } });
    await this.redis.del(`refresh:${userId}`);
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
    if (!user) return { success: true }; // avoid email enumeration

    // Clean up old tokens
    await this.prisma.emailToken.deleteMany({ where: { userId: user.id, type: 'PASSWORD_RESET' } });
    const token = crypto.randomBytes(32).toString('hex');
    await this.prisma.emailToken.create({
      data: {
        userId: user.id, token, type: 'PASSWORD_RESET',
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    // TODO: await emailService.sendPasswordReset(user.email, token);
    this.logger.debug(`Password reset token for ${email}: ${token}`);
    return { success: true };
  }

  // ── Reset Password ────────────────────────────────────────────────────────
  async resetPassword(token: string, newPassword: string) {
    const record = await this.prisma.emailToken.findFirst({
      where: { token, type: 'PASSWORD_RESET', expiresAt: { gt: new Date() } },
    });
    if (!record) throw new BadRequestException('Invalid or expired reset link');
    const passwordHash = await bcrypt.hash(newPassword, 12);
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      this.prisma.emailToken.delete({ where: { id: record.id } }),
    ]);
    await this.redis.del(`refresh:${record.userId}`);
    return { success: true };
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

    const refreshHash = await bcrypt.hash(refreshToken, 8);
    await this.redis.set(`refresh:${userId}`, refreshHash, refreshTtl);
    return { accessToken, refreshToken };
  }

  private sanitize(user: any) {
    const { passwordHash, ...safe } = user;
    return safe;
  }
}
