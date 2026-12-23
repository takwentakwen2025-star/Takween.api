const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const rateLimit = require('express-rate-limit');
const prisma = require('../prisma');
const cfg = require('../config');
const { validate, asyncHandler } = require('../middleware/helpers');
const { requireAuth } = require('../middleware/auth');
const { registerSchema, loginSchema } = require('../validators');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'محاولات كثيرة، أعد المحاولة بعد قليل' },
});

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
// يُستخدم لتوحيد زمن الرد عندما لا يوجد المستخدم (يمنع كشف وجود البريد من زمن الاستجابة)
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-password', 12);
const cookieOpts = { httpOnly: true, secure: cfg.isProd, sameSite: cfg.cookieSameSite, path: '/api/auth' };
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

async function issueSession(res, user) {
  const accessToken = jwt.sign({ role: user.role }, cfg.accessSecret, {
    subject: user.id, expiresIn: cfg.accessTtl, algorithm: 'HS256',
  });
  const raw = crypto.randomBytes(48).toString('hex');
  const expiresAt = new Date(Date.now() + cfg.refreshTtlDays * 864e5);
  await prisma.refreshToken.create({ data: { userId: user.id, tokenHash: sha(raw), expiresAt } });
  res.cookie('rt', raw, { ...cookieOpts, expires: expiresAt });
  return accessToken;
}

router.post('/register', authLimiter, validate(registerSchema), asyncHandler(async (req, res) => {
  const { name, email, password, role, companyName } = req.body;
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const user = await prisma.user.create({
      data: {
        name, email, passwordHash, role,
        ...(role === 'CANDIDATE' ? { candidate: { create: {} } } : {}),
        ...(role === 'COMPANY' ? { company: { create: { companyName } } } : {}),
      },
    });
    const accessToken = await issueSession(res, user);
    res.status(201).json({ user: publicUser(user), accessToken });
  } catch (e) {
    if (e.code === 'P2002') return res.status(409).json({ error: 'هذا البريد مسجّل مسبقًا' });
    throw e;
  }
}));

router.post('/login', authLimiter, validate(loginSchema), asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) return res.status(401).json({ error: 'البريد أو كلمة المرور غير صحيحة' });
  const accessToken = await issueSession(res, user);
  res.json({ user: publicUser(user), accessToken });
}));

router.post('/refresh', asyncHandler(async (req, res) => {
  const raw = req.cookies && req.cookies.rt;
  if (!raw) return res.status(401).json({ error: 'يلزم تسجيل الدخول' });
  const rec = await prisma.refreshToken.findUnique({ where: { tokenHash: sha(raw) }, include: { user: true } });
  if (!rec) return res.status(401).json({ error: 'يلزم تسجيل الدخول' });
  if (rec.revokedAt) {
    // إعادة استخدام رمز مُلغى = احتمال سرقة. نلغي كل جلسات المستخدم.
    await prisma.refreshToken.updateMany({ where: { userId: rec.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    res.clearCookie('rt', cookieOpts);
    return res.status(401).json({ error: 'يلزم تسجيل الدخول' });
  }
  if (rec.expiresAt < new Date()) return res.status(401).json({ error: 'انتهت الجلسة' });
  await prisma.refreshToken.update({ where: { id: rec.id }, data: { revokedAt: new Date() } });
  const accessToken = await issueSession(res, rec.user);
  res.json({ user: publicUser(rec.user), accessToken });
}));

router.post('/logout', asyncHandler(async (req, res) => {
  const raw = req.cookies && req.cookies.rt;
  if (raw) await prisma.refreshToken.updateMany({ where: { tokenHash: sha(raw), revokedAt: null }, data: { revokedAt: new Date() } });
  res.clearCookie('rt', cookieOpts);
  res.json({ ok: true });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id }, select: { id: true, name: true, email: true, role: true, createdAt: true } });
  if (!user) return res.status(401).json({ error: 'الحساب غير موجود' });
  res.json({ user });
}));

module.exports = router;
