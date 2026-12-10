const express = require('express');
const prisma = require('../config/prisma');
const { authenticate } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');

const router = express.Router();

/**
 * @swagger
 * /api/tasks:
 *   get:
 *     summary: Список задач (фильтр по статусу, проекту, исполнителю + пагинация)
 *     tags: [Tasks]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [TODO, IN_PROGRESS, DONE] }
 *       - in: query
 *         name: projectId
 *         schema: { type: integer }
 *       - in: query
 *         name: assigneeId
 *         schema: { type: integer }
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 10 }
 *     responses:
 *       200:
 *         description: Список задач
 */
router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 10));

    const where = {};
    if (req.query.status) where.status = req.query.status;
    if (req.query.projectId) where.projectId = Number(req.query.projectId);
    if (req.query.assigneeId) where.assigneeId = Number(req.query.assigneeId);

    const [items, total] = await Promise.all([
      prisma.task.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          project: { select: { id: true, title: true } },
          assignee: { select: { id: true, name: true } },
        },
      }),
      prisma.task.count({ where }),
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
 * /api/tasks:
 *   post:
 *     summary: Создать задачу
 *     tags: [Tasks]
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, projectId]
 *             properties:
 *               title: { type: string }
 *               description: { type: string }
 *               projectId: { type: integer }
 *               assigneeId: { type: integer }
 *     responses:
 *       201:
 *         description: Созданная задача
 */
router.post('/', authenticate, async (req, res, next) => {
  try {
    const { title, description, projectId, assigneeId } = req.body;
    if (!title || !projectId) throw new AppError('Title and projectId required', 400);

    const project = await prisma.project.findUnique({ where: { id: Number(projectId) } });
    if (!project) throw new AppError('Project not found', 404);

    const finalAssigneeId = assigneeId || req.user.id;
    if (finalAssigneeId !== req.user.id && req.user.role !== 'ADMIN') {
      throw new AppError('Cannot assign to other users', 403);
    }

    const task = await prisma.task.create({
      data: {
        title,
        description,
        projectId: Number(projectId),
        assigneeId: Number(finalAssigneeId),
      },
    });
    res.status(201).json(task);
  } catch (e) {
    next(e);
  }
});

/**
 * @swagger
 * /api/tasks/{id}:
 *   patch:
 *     summary: Обновить задачу (исполнитель или админ)
 *     tags: [Tasks]
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     responses:
 *       200:
 *         description: Обновленная задача
 */
router.patch('/:id', authenticate, async (req, res, next) => {
  try {
    const task = await prisma.task.findUnique({ where: { id: Number(req.params.id) } });
    if (!task) throw new AppError('Not found', 404);
    if (task.assigneeId !== req.user.id && req.user.role !== 'ADMIN') {
      throw new AppError('Forbidden', 403);
    }

    const { title, description, status, assigneeId } = req.body;
    const updated = await prisma.task.update({
      where: { id: Number(req.params.id) },
      data: {
        ...(title !== undefined && { title }),
        ...(description !== undefined && { description }),
        ...(status !== undefined && { status }),
        ...(assigneeId !== undefined && req.user.role === 'ADMIN' && { assigneeId: Number(assigneeId) }),
      },
    });
    res.json(updated);
  } catch (e) {
    next(e);
  }
});

/**
 * @swagger
 * /api/tasks/{id}:
 *   delete:
 *     summary: Удалить задачу (исполнитель или админ)
 *     tags: [Tasks]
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
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    const task = await prisma.task.findUnique({ where: { id: Number(req.params.id) } });
    if (!task) throw new AppError('Not found', 404);
    if (task.assigneeId !== req.user.id && req.user.role !== 'ADMIN') {
      throw new AppError('Forbidden', 403);
    }
    await prisma.task.delete({ where: { id: Number(req.params.id) } });
    res.status(204).send();
  } catch (e) {
    next(e);
  }
});

module.exports = router;