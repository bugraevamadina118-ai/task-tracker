# Task Tracker API

Backend-приложение для управления проектами и задачами.

## Возможности
- Регистрация и вход с JWT (access + refresh токены)
- Роли: USER и ADMIN
- CRUD проектов с проверкой владельца
- CRUD задач с фильтрацией по статусу/проекту/исполнителю
- Пагинация и поиск
- Swagger-документация
- Docker Compose
- Автотесты (Jest + Supertest)

## Стек
Node.js, Express, PostgreSQL, Prisma, JWT, Swagger, Jest, Docker

## Запуск локально (без Docker)
1. npm install
2. Создать .env 
3. npx prisma migrate dev
4. npm start

## Запуск через Docker Compose
docker-compose up --build
API: http://localhost:3000
Swagger: http://localhost:3000/api/docs

## Тесты
npm test

## Эндпоинты (список адресов API)
- POST /api/auth/register (регистрация)
- POST /api/auth/login (вход)
- POST /api/auth/refresh (обновление токена)
- GET /api/auth/me (мой профиль)
- GET /api/projects (список проектов)
- POST /api/projects (создать проект)
- PUT /api/projects/:id (обновить проект)
- DELETE /api/projects/:id (удалить проект)
- GET /api/tasks (список задач)
- POST /api/tasks (создать задачу)
- PATCH /api/tasks/:id (обновить задачу)
- DELETE /api/tasks/:id (удалить задачу)