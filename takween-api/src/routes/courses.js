const router = require('express').Router();
const prisma = require('../prisma');
const { validate, asyncHandler } = require('../middleware/helpers');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParam, courseSchema, pageQuery } = require('../validators');

router.get('/', validate(pageQuery, 'query'), asyncHandler(async (req, res) => {
  const { page, limit } = req.query;
  const items = await prisma.course.findMany({
    orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit,
    select: { id: true, title: true, description: true, level: true, weeks: true, trainer: { select: { name: true } }, _count: { select: { enrollments: true } } },
  });
  res.json({ items, page, limit });
}));

router.get('/mine', requireAuth, requireRole('TRAINER'), asyncHandler(async (req, res) => {
  const items = await prisma.course.findMany({
    where: { trainerId: req.user.id }, orderBy: { createdAt: 'desc' },
    include: { _count: { select: { enrollments: true } } },
  });
  res.json({ items });
}));

router.post('/', requireAuth, requireRole('TRAINER'), validate(courseSchema), asyncHandler(async (req, res) => {
  const course = await prisma.course.create({ data: { ...req.body, trainerId: req.user.id } });
  res.status(201).json(course);
}));

router.post('/:id/enroll', requireAuth, requireRole('CANDIDATE'), validate(idParam, 'params'), asyncHandler(async (req, res) => {
  const course = await prisma.course.findUnique({ where: { id: req.params.id }, select: { id: true } });
  if (!course) return res.status(404).json({ error: 'البرنامج غير موجود' });
  try {
    const e = await prisma.enrollment.create({ data: { courseId: course.id, userId: req.user.id } });
    res.status(201).json(e);
  } catch (err) {
    if (err.code === 'P2002') return res.status(409).json({ error: 'أنت مسجّل في هذا البرنامج مسبقًا' });
    throw err;
  }
}));

module.exports = router;
