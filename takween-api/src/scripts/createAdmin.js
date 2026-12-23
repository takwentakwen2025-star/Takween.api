// إنشاء حساب مسؤول. يُشغَّل يدويًا مرة واحدة فقط، ولا يوجد أي مسار API ينشئ مسؤولًا.
// ضع ADMIN_EMAIL و ADMIN_PASSWORD في .env ثم شغّل: npm run create-admin ثم احذفهما من .env
require('../config');
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { emailSchema, passwordSchema } = require('../validators');

(async () => {
  try {
    const email = emailSchema.parse(process.env.ADMIN_EMAIL);
    const password = passwordSchema.parse(process.env.ADMIN_PASSWORD);
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.create({ data: { email, passwordHash, name: 'Admin', role: 'ADMIN' } });
    console.log('تم إنشاء حساب المسؤول. احذف ADMIN_PASSWORD من .env الآن.');
  } catch (e) {
    console.error('فشل الإنشاء:', e.errors ? e.errors.map((x) => x.message).join(' | ') : e.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
})();
