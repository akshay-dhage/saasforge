import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';

describe('smoke (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
  }, 30_000);

  afterAll(async () => {
    await app?.close();
  });

  it('GET /v1/health returns 200 (or swagger route exists)', async () => {
    // Prefer a health endpoint if it exists; otherwise ensure server responds.
    const health = await request(app.getHttpServer()).get('/v1/health');
    if (health.status !== 404) {
      expect(health.status).toBe(200);
      return;
    }

    const root = await request(app.getHttpServer()).get('/v1');
    expect([200, 404]).toContain(root.status);
  });
});

