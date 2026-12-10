const express = require('express');
const prisma = require('../config/prisma');
const { authenticate, requireOwner } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

const getProject = (id) => prisma.project.findUnique({ where: { id: Number(id) } });

/**
 * @swagger
 * /api/projects:
 *   get:
 *     summary: Список проектов (пагинация + поиск)
 *     tags: [Projects]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10 }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Список проектов
 */
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));
    const search = req.query.search || '';

    const where = search ? { title: { contains: search, mode: 'insensitive' } } : {};
    const [items, total] = await Promise.all([
      prisma.project.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: { owner: { select: { id: true, name: true, email: true } } },
      }),
      prisma.project.count({ where }),
    ]);

    res.json({
      data: items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (e) {
    next(e);
  }
});

/**
 * @swagger
 * /api/projects/{id}:
 *   get:
 *     summary: Получить проект по ID
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Проект
 */
router.get('/:id', async (req, res, next) => {
  try {
    const project = await prisma.project.findUnique({
      where: { id: Number(req.params.id) },
      include: { owner: { select: { id: true, name: true } }, tasks: true },
    });
    if (!project) throw new AppError('Not found', 404);
    res.json(project);
  } catch (e) {
    next(e);
  }
});

/**
 * @swagger
 * /api/projects:
 *   post:
 *     summary: Создать проект
 *     tags: [Projects]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title]
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *     responses:
 *       201:
 *         description: Созданный проект
 */
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { title, description } = req.body;
    if (!title) throw new AppError('Title is required', 400);
    const project = await prisma.project.create({
      data: { title, description, ownerId: req.user.id },
    });
    res.status(201).json(project);
  } catch (e) {
    next(e);
  }
});

/**
 * @swagger
 * /api/projects/{id}:
 *   put:
 *     summary: Обновить проект (только владелец или админ)
 *     tags: [Projects]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Обновленный проект
 */
router.put(
  '/:id',
  authenticate,
  requireOwner(getProject, (req) => req.params.id),
  async (req, res, next) => {
    try {
      const { title, description } = req.body;
      const updated = await prisma.project.update({
        where: { id: Number(req.params.id) },
        data: {
          ...(title !== undefined && { title }),
          ...(description !== undefined && { description }),
        },
      });
      res.json(updated);
    } catch (e) {
      next(e);
    }
  }
);

/**
 * @swagger
 * /api/projects/{id}:
 *   delete:
 *     summary: Удалить проект (только владелец или админ)
 *     tags: [Projects]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       204:
 *         description: Удалено
 */
router.delete(
  '/:id',
  authenticate,
  requireOwner(getProject, (req) => req.params.id),
  async (req, res, next) => {
    try {
      await prisma.project.delete({ where: { id: Number(req.params.id) } });
      res.status(204).send();
    } catch (e) {
      next(e);
    }
  }
);

module.exports = router;