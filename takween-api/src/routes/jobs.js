const router = require('express').Router();
const prisma = require('../prisma');
const { validate, asyncHandler } = require('../middleware/helpers');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParam, createJobSchema, updateJobSchema, jobsQuery } = require('../validators');

const publicSelect = {
  id: true, title: true, description: true, requirements: true, city: true, type: true, createdAt: true,
  company: { select: { companyName: true, industry: true } },
};

// قائمة الوظائف المفتوحة (عامة)
router.get('/', validate(jobsQuery, 'query'), asyncHandler(async (req, res) => {
  const { q, city, page, limit } = req.query;
  const where = {
    isOpen: true,
    ...(city ? { city: { equals: city, mode: 'insensitive' } } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { description: { contains: q, mode: 'insensitive' } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.job.findMany({ where, select: publicSelect, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
    prisma.job.count({ where }),
  ]);
  res.json({ items, page, limit, total });
}));

// وظائف الشركة الحالية
router.get('/mine', requireAuth, requireRole('COMPANY'), asyncHandler(async (req, res) => {
  const items = await prisma.job.findMany({
    where: { company: { userId: req.user.id } },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { applications: true } } },
  });
  res.json({ items });
}));

router.post('/', requireAuth, requireRole('COMPANY'), validate(createJobSchema), asyncHandler(async (req, res) => {
  const company = await prisma.companyProfile.findUnique({ where: { userId: req.user.id } });
  if (!company) return res.status(403).json({ error: 'ملف الشركة غير موجود' });
  const job = await prisma.job.create({ data: { ...req.body, companyId: company.id }, select: publicSelect });
  res.status(201).json(job);
}));

router.patch('/:id', requireAuth, requireRole('COMPANY'), validate(idParam, 'params'), validate(updateJobSchema), asyncHandler(async (req, res) => {
  const own = await prisma.job.findFirst({ where: { id: req.params.id, company: { userId: req.user.id } }, select: { id: true } });
  if (!own) return res.status(404).json({ error: 'الوظيفة غير موجودة' });
  const job = await prisma.job.update({ where: { id: own.id }, data: req.body, select: publicSelect });
  res.json(job);
}));

module.exports = router;
