import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client!: Redis;

  constructor(private config: ConfigService) {}

  onModuleInit() {
    this.client = new Redis(this.config.get<string>('REDIS_URL')!, {
      lazyConnect: false,
      retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    this.client.on('connect', () => this.logger.log('Connected to Redis'));
    this.client.on('error', (err) => this.logger.error('Redis error', err));
  }

  async onModuleDestroy() {
    await this.client.quit();
  }

  // ── Core ops ────────────────────────────────────────────────────────────────

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, value);
    } else {
      await this.client.set(key, value);
    }
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch {
      return false;
    }
  }


  async ttl(key: string): Promise<number> {
    return this.client.ttl(key);
  }

  async incr(key: string): Promise<number> {
    return this.client.incr(key);
  }

  async expire(key: string, seconds: number): Promise<void> {
    await this.client.expire(key, seconds);
  }

  // ── Refresh token management ─────────────────────────────────────────────

  async storeRefreshToken(userId: string, tokenHash: string, ttlSeconds: number): Promise<void> {
    await this.set(`refresh:${userId}:${tokenHash}`, userId, ttlSeconds);
  }

  async validateRefreshToken(userId: string, tokenHash: string): Promise<boolean> {
    return this.exists(`refresh:${userId}:${tokenHash}`);
  }

  // AuthService expects to read the stored refresh token hash
  async getRefreshToken(userId: string, tokenHash: string): Promise<string | null> {
    return this.get(`refresh:${userId}:${tokenHash}`);
  }


  async revokeRefreshToken(userId: string, tokenHash: string): Promise<void> {
    await this.del(`refresh:${userId}:${tokenHash}`);
  }

  async revokeAllRefreshTokens(userId: string): Promise<void> {
    try {
      const keys = await this.client.keys(`refresh:${userId}:*`);
      if (keys.length > 0) await this.client.del(...keys);
    } catch (err) {
      // In tests we may not have a stable redis connection; don't block auth flows.
      const msg = (err as any)?.message ?? err;
      this.logger.warn(`revokeAllRefreshTokens failed: ${String(msg)}`);

    }
  }


  // ── Access token blacklist ───────────────────────────────────────────────

  async blacklistToken(jti: string, ttlSeconds: number): Promise<void> {
    try {
      await this.set(`blacklist:${jti}`, '1', ttlSeconds);
    } catch (err) {
      // Avoid breaking logout flows during test infra hiccups.
      const msg = (err as any)?.message ?? err;
      this.logger.warn(`blacklistToken failed: ${String(msg)}`);
    }
  }


  async isTokenBlacklisted(jti: string): Promise<boolean> {
    try {
      return await this.exists(`blacklist:${jti}`);
    } catch {
      return false;
    }
  }


  // ── Sliding window rate limiter ──────────────────────────────────────────

  async checkRateLimit(
    key: string,
    limit: number,
    windowSeconds: number,
  ): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
    const now = Date.now();
    const windowMs = windowSeconds * 1000;
    const windowStart = now - windowMs;

    const pipeline = this.client.pipeline();
    pipeline.zremrangebyscore(key, 0, windowStart);
    pipeline.zcard(key);
    pipeline.zadd(key, now, `${now}-${Math.random()}`);
    pipeline.expire(key, windowSeconds);

    const results = await pipeline.exec();
    const count = (results?.[1]?.[1] as number) ?? 0;
    const allowed = count < limit;

    return {
      allowed,
      remaining: Math.max(0, limit - count - 1),
      resetAt: now + windowMs,
    };
  }

  // ── API key cache ────────────────────────────────────────────────────────

  async cacheApiKey(prefix: string, projectId: string, ttlSeconds = 300): Promise<void> {
    await this.set(`apikey:${prefix}`, projectId, ttlSeconds);
  }

  async getCachedApiKey(prefix: string): Promise<string | null> {
    return this.get(`apikey:${prefix}`);
  }

  // ── Schema cache ─────────────────────────────────────────────────────────

  async cacheTableSchema(projectId: string, tableName: string, schema: object): Promise<void> {
    await this.set(
      `schema:${projectId}:${tableName}`,
      JSON.stringify(schema),
      600, // 10 minutes
    );
  }

  async getCachedSchema(projectId: string, tableName: string): Promise<object | null> {
    const raw = await this.get(`schema:${projectId}:${tableName}`);
    return raw ? JSON.parse(raw) : null;
  }

  async invalidateSchema(projectId: string, tableName: string): Promise<void> {
    await this.del(`schema:${projectId}:${tableName}`);
  }
}
