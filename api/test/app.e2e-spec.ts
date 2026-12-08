import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { PrismaService } from './../src/prisma/prisma.service.js';

const E2E_TEST_EMAIL = 'e2e@example.com';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeEach(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    prisma = moduleFixture.get(PrismaService);
    await prisma.user.deleteMany({ where: { email: E2E_TEST_EMAIL } });
  });

  afterEach(async () => {
    if (prisma) {
      await prisma.user.deleteMany({ where: { email: E2E_TEST_EMAIL } });
    }
    await app?.close();
  });

  it('registers, logs in, refreshes, and logs out', async () => {
    const server = app.getHttpServer();

    // 1. Register
    await request(server)
      .post('/auth/register')
      .send({
        username: 'e2e',
        email: E2E_TEST_EMAIL,
        password: 'password123',
      })
      .expect(201);

    // 2. Login and capture tokens
    const loginRes = await request(server)
      .post('/auth/login')
      .send({ email: E2E_TEST_EMAIL, password: 'password123' })
      .expect(200);

    const { refreshToken } = loginRes.body;

    // 3. Protected route fails without Bearer token
    await request(server)
      .post('/auth/logout')
      .send({ refreshToken })
      .expect(401);

    // 4. Refresh rotates tokens
    const refreshRes = await request(server)
      .post('/auth/refresh')
      .send({ refreshToken })
      .expect(200);

    // 5. Logout succeeds with Bearer token
    await request(server)
      .post('/auth/logout')
      .set('Authorization', `Bearer ${refreshRes.body.accessToken}`)
      .send({ refreshToken: refreshRes.body.refreshToken })
      .expect(204);
  });
});
