const request = require('supertest');
const createApp = require('../src/app');
const { startTestDB, stopTestDB, clearTestDB } = require('./setup');
const { createUser } = require('./helpers');

let app;

beforeAll(async () => {
  await startTestDB();
  app = createApp();
});

afterAll(async () => {
  await stopTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

describe('POST /api/auth/login', () => {
  it('rejects an incorrect password', async () => {
    await createUser({ role: 'admin', email: 'admin@example.com' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'wrong-password' });

    expect(res.status).toBe(401);
  });

  it('logs in successfully with the right credentials', async () => {
    await createUser({ role: 'admin', email: 'admin2@example.com' });

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin2@example.com', password: 'Password@123' });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.passwordHash).toBeUndefined();
  });
});

describe('role-based authorization', () => {
  it('denies an employee creating a slot', async () => {
    const { token } = await createUser({
      role: 'employee',
      department: 'Machining',
      email: 'emp@example.com',
    });

    const res = await request(app)
      .post('/api/slots')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Test slot',
        date: '2999-01-06',
        startTime: '10:00',
        endTime: '12:00',
        headcountRequired: 2,
      });

    expect(res.status).toBe(403);
  });
});
