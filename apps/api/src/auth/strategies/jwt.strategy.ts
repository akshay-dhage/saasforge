import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../../common/redis.service';
import { PrismaService } from '../../common/prisma.service';

interface JwtPayload {
  sub: string;
  email: string;
  jti?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private redis: RedisService,
    private prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey:
        config.get<string>('JWT_SECRET') ||
        process.env.JWT_SECRET ||
        process.env['JWT_SECRET'] ||
        (() => {
          const v = config.get<string>('JWT_SECRET');
          return v || 'dev-jwt-secret-change-in-production-min-64-chars-xxxxxxxxxxxxxxxx';
        })(),
      passReqToCallback: false,
    });
  }

  async validate(payload: JwtPayload) {
    // Check if token has been blacklisted (logged out)
    if (payload.jti) {
      const isBlacklisted = await this.redis.isTokenBlacklisted(payload.jti);
      if (isBlacklisted) {
        throw new UnauthorizedException('Token has been revoked');
      }
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, role: true, emailVerified: true },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return { ...user, jti: payload.jti };
  }
}
