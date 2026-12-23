const router = require('express').Router();
const prisma = require('../prisma');
const { validate, asyncHandler } = require('../middleware/helpers');
const { requireAuth, requireRole } = require('../middleware/auth');
const { candidateProfileSchema, talentQuery } = require('../validators');

// المرشح يدير ملفه وخصوصيته (الافتراضي: خاص)
router.get('/profile/candidate', requireAuth, requireRole('CANDIDATE'), asyncHandler(async (req, res) => {
  const profile = await prisma.candidateProfile.findUnique({ where: { userId: req.user.id }, select: { specialty: true, skills: true, yearsOfExp: true, visibility: true } });
  res.json({ profile });
}));

router.put('/profile/candidate', requireAuth, requireRole('CANDIDATE'), validate(candidateProfileSchema), asyncHandler(async (req, res) => {
  const profile = await prisma.candidateProfile.upsert({
    where: { userId: req.user.id },
    update: req.body,
    create: { ...req.body, userId: req.user.id },
    select: { specialty: true, skills: true, yearsOfExp: true, visibility: true },
  });
  res.json({ profile });
}));

// بنك الكفاءات: للشركات فقط، ويعرض الملفات المسموح بعرضها فقط، دون بريد أو هاتف
router.get('/talent', requireAuth, requireRole('COMPANY', 'ADMIN'), validate(talentQuery, 'query'), asyncHandler(async (req, res) => {
  const { q, page, limit } = req.query;
  const where = {
    visibility: { in: ['PUBLIC', 'COMPANIES'] },
    ...(q ? { OR: [{ specialty: { contains: q, mode: 'insensitive' } }, { skills: { has: q } }] } : {}),
  };
  const items = await prisma.candidateProfile.findMany({
    where, skip: (page - 1) * limit, take: limit,
    select: { id: true, specialty: true, skills: true, yearsOfExp: true, user: { select: { name: true } } },
  });
  res.json({ items, page, limit });
}));

module.exports = router;
