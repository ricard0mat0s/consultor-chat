import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const CHAT_E2E_EMAIL = 'chat-e2e@example.com';

describe('ChatsController (e2e)', () => {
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
    await prisma.user.deleteMany({ where: { email: CHAT_E2E_EMAIL } });
  });

  afterEach(async () => {
    if (prisma) {
      await prisma.user.deleteMany({ where: { email: CHAT_E2E_EMAIL } });
    }
    await app?.close();
  });

  it('creates, lists, and fetches a chat for the authenticated user', async () => {
    const server = app.getHttpServer();

    // 1. Reject unauthenticated request
    await request(server).post('/chats').expect(401);

    // 2. Register & login
    await request(server)
      .post('/auth/register')
      .send({
        username: 'chat-e2e',
        email: CHAT_E2E_EMAIL,
        password: 'password123',
      })
      .expect(201);

    const loginRes = await request(server)
      .post('/auth/login')
      .send({ email: CHAT_E2E_EMAIL, password: 'password123' })
      .expect(200);

    const { accessToken } = loginRes.body;

    // 3. Create chat (returns 201 Created)
    const createRes = await request(server)
      .post('/chats')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(201);

    const chatId = createRes.body.id;

    // 4. List user's chats
    const listRes = await request(server)
      .get('/chats')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(listRes.body).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: chatId })]),
    );

    // 5. Fetch single owned chat
    const getRes = await request(server)
      .get(`/chats/${chatId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(getRes.body.id).toBe(chatId);
  });
});
