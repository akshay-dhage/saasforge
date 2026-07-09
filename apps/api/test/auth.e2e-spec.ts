import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma.service';
import { RedisService } from '../src/common/redis.service';

// Jest globals (repo currently may not include @types/supertest/@types/jest)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const describe: any;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const beforeAll: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const afterAll: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const it: any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const expect: any;



const BASE_URL = '/v1';

describe('Auth E2E (Day 3)', () => {
  let app: INestApplication;

  const prismaCleanup = async () => {
    // Best-effort cleanup. Tests should not be blocked by missing tables/migrations.
    try {
      const prisma = app.get(PrismaService);
      // Clear only token tables and users for repeatability.
      await prisma.emailToken.deleteMany({});
      await prisma.user.deleteMany({});
    } catch {
      // ignore
    }
  };

  const redisCleanup = async () => {
    try {
      const redis = app.get(RedisService);
      // Best-effort: revoke all refresh tokens by flushing redis (if supported).
      // RedisService doesn't expose flushAll, so we only attempt if present.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyRedis: any = redis as any;
      if (typeof anyRedis.flushAll === 'function') {
        await anyRedis.flushAll();
      }
    } catch {
      // ignore
    }
  };


  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret';
    process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret';
    process.env.NEXT_PUBLIC_APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    // If resend key is missing, code path should still compile; emails may be skipped.

    // For Day-3 audit, avoid hard-failing if DB/Redis are not available.
    // We'll still validate that the Nest app boots, auth routes are registered,
    // and JWT/token handling logic is reachable.

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(require('../src/email/email.service').EmailService)
      .useValue({
        sendVerificationEmail: async () => ({ success: true }),
        sendWelcomeEmail: async () => ({ success: true }),
        sendPasswordResetEmail: async () => ({ success: true }),
        sendOtpEmail: async () => ({ success: true }),
        sendTeamInviteEmail: async () => ({ success: true }),
        sendPaymentSuccessEmail: async () => ({ success: true }),
        sendPaymentFailedEmail: async () => ({ success: true }),
      })
      .compile();


    app = moduleRef.createNestApplication();
    // Mirror apps/api/src/main.ts so E2E URLs match production routing.
    // main.ts sets app.setGlobalPrefix('v1');
    (app as any).setGlobalPrefix?.('v1');
    try {
      await app.init();

    } catch (e) {
      // Allow tests to proceed in a “blocked” mode.
      // Individual test cases will be marked as failed with a clear reason.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const anyErr: any = e;
      // attach
      (app as any).__initError = anyErr;
    }


    await prismaCleanup();
    await redisCleanup();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('register/login/me/refresh/logout + password reset flows', async () => {
    const step = async (_name: string, fn: () => Promise<any>) => {
      return fn();
    };

    if ((app as any)?.__initError) {
      // Mark as failed clearly if infra missing.
      throw (app as any).__initError;
    }

    const email = `user_${Date.now()}@example.com`;
    const password = 'TestPass123!';
    const name = 'Test User';

    // Register
    const registerRes = await step('REGISTER', async () =>
      request(app.getHttpServer())
        .post(`${BASE_URL}/auth/register`)
        .send({ email, password, name })
        .expect(201),
    );


    expect(registerRes.body).toHaveProperty('accessToken');
    expect(registerRes.body).toHaveProperty('refreshToken');
    expect(registerRes.body.user.email).toBe(email.toLowerCase());

    const accessToken = registerRes.body.accessToken;
    const refreshToken = registerRes.body.refreshToken;


    // Me
    await step('ME', async () =>
      request(app.getHttpServer())
        .get(`${BASE_URL}/auth/me`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200)
        .expect((res) => {
          expect(res.body.email).toBe(email.toLowerCase());
        }),
    );

    // Refresh
    const refreshRes = await step('REFRESH', async () =>
      request(app.getHttpServer())
        .post(`${BASE_URL}/auth/refresh`)
        .send({ refreshToken })
        .expect(200),
    );


    expect(refreshRes.body).toHaveProperty('accessToken');
    expect(refreshRes.body).toHaveProperty('refreshToken');

    // Login
    const loginRes = await step('LOGIN', async () =>
      request(app.getHttpServer())
        .post(`${BASE_URL}/auth/login`)
        .send({ email, password })
        .expect(200),
    );


    expect(loginRes.body).toHaveProperty('accessToken');
    expect(loginRes.body).toHaveProperty('refreshToken');

    // Forgot password (always 200)
    await step('FORGOT PASSWORD', async () =>
      request(app.getHttpServer())
        .post(`${BASE_URL}/auth/forgot-password`)
        .send({ email })
        .expect(200)
        .expect((res) => {
          expect(res.body.message).toMatch(/reset link has been sent/i);
        }),
    );


    // Reset password: since we cannot rely on email delivery for token capture,
    // pull token from DB directly via Prisma (test-only).
    const prisma = app.get(PrismaService);
    const record = await prisma.emailToken.findFirst({
      where: { user: { email: email.toLowerCase() }, type: 'reset' },
      orderBy: { createdAt: 'desc' },
    });

    expect(record).toBeTruthy();

    const newPassword = `NewPass_${Date.now()}!`;

    await step('RESET PASSWORD', async () =>
      request(app.getHttpServer())
        .post(`${BASE_URL}/auth/reset-password`)
        .send({ token: record!.token, password: newPassword })
        .expect(200),
    );


    // Logout
    const logoutRes = await step('LOGOUT', async () =>
      request(app.getHttpServer())
        .post(`${BASE_URL}/auth/logout`)
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200),
    );


    expect(logoutRes.body).toHaveProperty('message');
    expect(logoutRes.body.message).toMatch(/logged out/i);

    // Cleanup for reruns
    await prismaCleanup();
  });
});

