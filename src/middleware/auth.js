const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const { AppError } = require('./errorHandler');

const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new AppError('No token provided', 401);
    }
    const token = header.split(' ')[1];
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new AppError('User not found', 401);
    req.user = user;
    next();
  } catch (e) {
    next(new AppError(e.message || 'Invalid token', 401));
  }
};

const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new AppError('Forbidden: insufficient role', 403));
  }
  next();
};

const requireOwner = (getModel, getId) => async (req, res, next) => {
  const id = getId(req);
  const item = await getModel(id);
  if (!item) return next(new AppError('Not found', 404));
  if (item.ownerId !== req.user.id && req.user.role !== 'ADMIN') {
    return next(new AppError('Forbidden: not the owner', 403));
  }
  req.resource = item;
  next();
};

module.exports = { authenticate, requireRole, requireOwner };