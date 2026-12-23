const router = require('express').Router();
const prisma = require('../prisma');
const { validate, asyncHandler } = require('../middleware/helpers');
const { requireAuth, requireRole } = require('../middleware/auth');
const { idParam, statusSchema, pageQuery } = require('../validators');

// تقديم مرشح على وظيفة
router.post('/jobs/:id/apply', requireAuth, requireRole('CANDIDATE'), validate(idParam, 'params'), asyncHandler(async (req, res) => {
  const job = await prisma.job.findFirst({ where: { id: req.params.id, isOpen: true }, select: { id: true } });
  if (!job) return res.status(404).json({ error: 'الوظيفة غير متاحة' });
  try {
    const application = await prisma.application.create({ data: { jobId: job.id, applicantId: req.user.id } });
    res.status(201).json(application);
  } catch (e) {
    if (e.code === 'P2002') return res.status(409).json({ error: 'سبق أن قدّمت على هذه الوظيفة' });
    throw e;
  }
}));

// طلبات المرشح
router.get('/applications/mine', requireAuth, requireRole('CANDIDATE'), asyncHandler(async (req, res) => {
  const items = await prisma.application.findMany({
    where: { applicantId: req.user.id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, status: true, createdAt: true, job: { select: { id: true, title: true, city: true, company: { select: { companyName: true } } } } },
  });
  res.json({ items });
}));

// متقدمو وظيفة (لصاحب الوظيفة فقط)
router.get('/jobs/:id/applications', requireAuth, requireRole('COMPANY'), validate(idParam, 'params'), validate(pageQuery, 'query'), asyncHandler(async (req, res) => {
  const own = await prisma.job.findFirst({ where: { id: req.params.id, company: { userId: req.user.id } }, select: { id: true } });
  if (!own) return res.status(404).json({ error: 'الوظيفة غير موجودة' });
  const { page, limit } = req.query;
  const items = await prisma.application.findMany({
    where: { jobId: own.id },
    orderBy: { createdAt: 'desc' },
    skip: (page - 1) * limit,
    take: limit,
    select: {
      id: true, status: true, createdAt: true,
      applicant: { select: { id: true, name: true, email: true, candidate: { select: { specialty: true, skills: true, yearsOfExp: true } } } },
    },
  });
  res.json({ items, page, limit });
}));

// تغيير حالة طلب (لصاحب الوظيفة فقط)
router.patch('/applications/:id/status', requireAuth, requireRole('COMPANY'), validate(idParam, 'params'), validate(statusSchema), asyncHandler(async (req, res) => {
  const app = await prisma.application.findFirst({ where: { id: req.params.id, job: { company: { userId: req.user.id } } }, select: { id: true } });
  if (!app) return res.status(404).json({ error: 'الطلب غير موجود' });
  const updated = await prisma.application.update({ where: { id: app.id }, data: { status: req.body.status }, select: { id: true, status: true } });
  res.json(updated);
}));

module.exports = router;
