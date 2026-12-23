require('dotenv').config();

function need(key) {
  const v = process.env[key];
  if (!v) {
    console.error(`متغير البيئة ${key} مفقود. راجع ملف .env`);
    process.exit(1);
  }
  return v;
}

const accessSecret = need('JWT_ACCESS_SECRET');
if (accessSecret.length < 32 || accessSecret.includes('CHANGE_ME')) {
  console.error('JWT_ACCESS_SECRET ضعيف أو لم يُغيَّر. ولّد مفتاحًا عشوائيًا (انظر README).');
  process.exit(1);
}

const sameSite = (process.env.COOKIE_SAMESITE || 'strict').toLowerCase();

module.exports = {
  port: Number(process.env.PORT) || 5000,
  isProd: process.env.NODE_ENV === 'production',
  databaseUrl: need('DATABASE_URL'),
  accessSecret,
  accessTtl: '15m',
  refreshTtlDays: 14,
  cookieSameSite: ['strict', 'lax', 'none'].includes(sameSite) ? sameSite : 'strict',
  corsOrigins: (process.env.CORS_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean),
};
