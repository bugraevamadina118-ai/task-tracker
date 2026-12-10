const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

let userAToken, userBToken, adminToken;
let userIdA, userIdB, adminId;
let projectIdA;

beforeAll(async () => {
  await prisma.task.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Auth', () => {
  it('1. POST /api/auth/register — регистрация', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'a@test.com', password: 'password123', name: 'User A' });
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeDefined();
    userAToken = res.body.accessToken;
    userIdA = res.body.user.id;
  });

  it('2. POST /api/auth/login — вход', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@test.com', password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toBeDefined();
    userAToken = res.body.accessToken;
  });
});

describe('Projects CRUD + Access', () => {
  beforeAll(async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: 'b@test.com', password: 'password123', name: 'User B' });
    userBToken = res.body.accessToken;
    userIdB = res.body.user.id;

    const bcrypt = require('bcryptjs');
    const admin = await prisma.user.create({
      data: {
        email: 'admin@test.com',
        name: 'Admin',
        passwordHash: await bcrypt.hash('admin123', 10),
        role: 'ADMIN',
      },
    });
    adminId = admin.id;
    const jwt = require('jsonwebtoken');
    adminToken = jwt.sign({ sub: admin.id, role: 'ADMIN' }, process.env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
  });

  it('3. POST /api/projects — создание проекта (с токеном)', async () => {
    const res = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: 'My Project', description: 'desc' });
    expect(res.status).toBe(201);
    projectIdA = res.body.id;
  });

  it('4. GET /api/projects — пагинация', async () => {
    const res = await request(app).get('/api/projects?page=1&limit=5');
    expect(res.status).toBe(200);
    expect(res.body.pagination).toBeDefined();
    expect(res.body.data.length).toBeGreaterThan(0);
  });

  it('5. PUT /api/projects/:id — чужой пользователь не может редактировать (403)', async () => {
    const res = await request(app)
      .put(`/api/projects/${projectIdA}`)
      .set('Authorization', `Bearer ${userBToken}`)
      .send({ title: 'Hacked' });
    expect(res.status).toBe(403);
  });

  it('6. PUT /api/projects/:id — владелец может редактировать', async () => {
    const res = await request(app)
      .put(`/api/projects/${projectIdA}`)
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: 'Updated' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Updated');
  });
});

describe('Tasks + Admin role', () => {
  let taskId;

  it('7. POST /api/tasks — создание задачи', async () => {
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ title: 'Task 1', projectId: projectIdA });
    expect(res.status).toBe(201);
    taskId = res.body.id;
  });

  it('8. DELETE /api/projects/:id — админ может удалить чужой проект', async () => {
    const res = await request(app)
      .delete(`/api/projects/${projectIdA}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(204);
  });
});
