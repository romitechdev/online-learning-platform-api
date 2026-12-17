import 'dotenv/config';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

interface AuthResponse {
  accessToken: string;
}

interface CourseResponse {
  id: number;
  title: string;
}

describe('ScholarNest API (e2e)', () => {
  let app: INestApplication<App>;
  let jwtToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Auth', () => {
    const testUser = {
      email: `e2e-${Date.now()}@test.com`,
      password: 'strongpass123',
      name: 'E2E Tester',
    };

    it('POST /auth/signup — creates an account and returns a token', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/signup')
        .send(testUser)
        .expect(201);

      const body = res.body as AuthResponse;
      expect(body).toHaveProperty('accessToken');
      expect(typeof body.accessToken).toBe('string');
    });

    it('POST /auth/login — returns a token with valid credentials', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testUser.email, password: testUser.password })
        .expect(200);

      const body = res.body as AuthResponse;
      expect(body).toHaveProperty('accessToken');
      jwtToken = body.accessToken;
    });

    it('POST /auth/login — returns 401 with wrong password', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: testUser.email, password: 'wrongpassword' })
        .expect(401);
    });
  });

  describe('Courses (protected routes)', () => {
    it('POST /courses — creates a course when authenticated', async () => {
      const res = await request(app.getHttpServer())
        .post('/courses')
        .set('Authorization', `Bearer ${jwtToken}`)
        .send({ title: 'Intro to NestJS', description: 'A beginner course' })
        .expect(201);

      const body = res.body as CourseResponse;
      expect(body).toHaveProperty('id');
      expect(body.title).toBe('Intro to NestJS');
    });

    it('POST /courses — returns 401 when no token is provided', async () => {
      await request(app.getHttpServer())
        .post('/courses')
        .send({ title: 'Should be rejected' })
        .expect(401);
    });

    it('GET /courses — returns list of courses without auth', async () => {
      const res = await request(app.getHttpServer())
        .get('/courses')
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});
