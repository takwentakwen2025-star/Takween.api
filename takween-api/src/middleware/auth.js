const jwt = require('jsonwebtoken');
const { accessSecret } = require('../config');

function requireAuth(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ error: 'يلزم تسجيل الدخول' });
  try {
    const p = jwt.verify(token, accessSecret, { algorithms: ['HS256'] });
    req.user = { id: p.sub, role: p.role };
    next();
  } catch {
    res.status(401).json({ error: 'الجلسة غير صالحة أو منتهية' });
  }
}

const requireRole = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'غير مصرّح لك بهذا الإجراء' });

module.exports = { requireAuth, requireRole };
