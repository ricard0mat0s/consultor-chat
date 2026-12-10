import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { RunStatus, Sender } from '../src/generated/prisma/client.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

const CHAT_E2E_EMAIL = 'chat-e2e@example.com';
const OTHER_E2E_EMAIL = 'chat-e2e-other@example.com';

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
    await prisma.user.deleteMany({
      where: { email: { in: [CHAT_E2E_EMAIL, OTHER_E2E_EMAIL] } },
    });
  });

  afterEach(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { in: [CHAT_E2E_EMAIL, OTHER_E2E_EMAIL] } },
      });
    }
    await app?.close();
  });

  async function registerAndLogin(email: string, username: string) {
    const server = app.getHttpServer();

    await request(server)
      .post('/auth/register')
      .send({ username, email, password: 'password123' })
      .expect(201);

    const loginRes = await request(server)
      .post('/auth/login')
      .send({ email, password: 'password123' })
      .expect(200);

    return loginRes.body.accessToken as string;
  }

  it('creates, lists, and fetches a chat for the authenticated user', async () => {
    const server = app.getHttpServer();

    // 1. Reject unauthenticated request
    await request(server).post('/chats').expect(401);

    // 2. Register & login
    const accessToken = await registerAndLogin(CHAT_E2E_EMAIL, 'chat-e2e');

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

  it('sends messages, cancels previous active run, enforces ownership, and lists messages in order', async () => {
    const server = app.getHttpServer();

    const ownerToken = await registerAndLogin(CHAT_E2E_EMAIL, 'chat-owner');
    const otherToken = await registerAndLogin(OTHER_E2E_EMAIL, 'chat-other');

    const chatRes = await request(server)
      .post('/chats')
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(201);
    const chatId = chatRes.body.id as number;

    // Blank message text is rejected with 400
    await request(server)
      .post(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ text: '   ' })
      .expect(400);

    // Other user cannot post or read messages on owner's chat (404)
    await request(server)
      .post(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ text: 'Intruder message' })
      .expect(404);

    await request(server)
      .get(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(404);

    // 1st message creates a queued run
    const firstRes = await request(server)
      .post(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ text: '  Quero uma moto trail  ' })
      .expect(201);

    expect(firstRes.body.message).toMatchObject({
      chatId,
      role: Sender.user,
      text: 'Quero uma moto trail',
    });
    expect(firstRes.body.run).toMatchObject({
      chatId,
      state: RunStatus.queued,
    });
    const firstRunId = firstRes.body.run.id as number;

    // 2nd message cancels the 1st run and creates a new queued run
    const secondRes = await request(server)
      .post(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ text: 'Posso pagar 600 por mes' })
      .expect(201);

    const secondRunId = secondRes.body.run.id as number;
    expect(secondRunId).not.toBe(firstRunId);
    expect(secondRes.body.run.state).toBe(RunStatus.queued);

    const firstRunInDb = await prisma.run.findUnique({
      where: { id: firstRunId },
    });
    expect(firstRunInDb?.state).toBe(RunStatus.cancelled);

    // GET /chats/:chatId/messages returns both messages in chronological order
    const messagesRes = await request(server)
      .get(`/chats/${chatId}/messages`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);

    expect(messagesRes.body).toHaveLength(2);
    expect(messagesRes.body[0].text).toBe('Quero uma moto trail');
    expect(messagesRes.body[1].text).toBe('Posso pagar 600 por mes');
  });
});
