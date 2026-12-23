# Takween API — خادم منصة تكوين

خادم Node.js (Express + Prisma + PostgreSQL) فيه: تسجيل ودخول آمنان، وظائف، طلبات تقديم، برامج تدريبية، وبنك كفاءات مع التحكم بالخصوصية.

## 1) المتطلبات
- **Node.js 20 أو أحدث** (حمّل نسخة LTS من nodejs.org).
- **قاعدة PostgreSQL.** أسهل طريقة قاعدة مجانية مستضافة من **Neon** أو **Supabase**، ثم انسخ منها "Connection string".

## 2) التشغيل خطوة بخطوة
```bash
cd takween-api
npm install
cp .env.example .env        # على ويندوز: copy .env.example .env
```
افتح ملف `.env` واملأه:
1. `DATABASE_URL`: رابط قاعدتك.
2. `JWT_ACCESS_SECRET`: ولّد مفتاحًا عشوائيًا بهذا الأمر والصق ناتجه:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
3. `CORS_ORIGINS`: عنوان الموقع الذي سيتصل بالخادم (مثل `http://localhost:3000`).

ثم أنشئ الجداول وشغّل الخادم:
```bash
npx prisma migrate dev --name init
npm run dev
```
افتح `http://localhost:5000/health` فإن ظهر `{"ok":true}` فالخادم يعمل.

## 2.5) إنشاء حساب مسؤول (اختياري)
لا يوجد مسار API ينشئ مسؤولًا، وهذا مقصود. ضع `ADMIN_EMAIL` و`ADMIN_PASSWORD` في `.env` ثم شغّل `npm run create-admin`، وبعدها **احذف** كلمة المرور من `.env`.

## 3) تجربة سريعة
```bash
# تسجيل شركة
curl -X POST localhost:5000/api/auth/register -H "Content-Type: application/json" \
 -d '{"name":"سارة","email":"hr@example.com","password":"StrongPass123","role":"COMPANY","companyName":"شركة نماء"}'
# انسخ accessToken من الرد ثم انشر وظيفة
curl -X POST localhost:5000/api/jobs -H "Content-Type: application/json" -H "Authorization: Bearer TOKEN" \
 -d '{"title":"أخصائي موارد بشرية","description":"وصف الوظيفة هنا","city":"الرياض"}'
# عرض الوظائف (عام)
curl "localhost:5000/api/jobs?q=موارد"
```

## 4) المسارات
| المسار | من يستخدمه |
|---|---|
| `POST /api/auth/register` · `login` · `refresh` · `logout` · `GET /me` | الجميع |
| `GET /api/jobs` (بحث `q`, `city`, `page`) | عام |
| `POST /api/jobs` · `PATCH /api/jobs/:id` · `GET /api/jobs/mine` | شركة (لوظائفها فقط) |
| `POST /api/jobs/:id/apply` · `GET /api/applications/mine` | مرشح |
| `GET /api/jobs/:id/applications` · `PATCH /api/applications/:id/status` | شركة (لوظائفها فقط) |
| `GET /api/courses` · `POST /api/courses/:id/enroll` | عام / مرشح |
| `POST /api/courses` · `GET /api/courses/mine` | مدرّب |
| `GET/PUT /api/profile/candidate` | مرشح |
| `GET /api/talent` (بنك الكفاءات) | شركة |

## 5) الحماية المطبّقة فعلًا
- كلمات المرور مشفّرة بـ bcrypt (cost 12)، ولا تُخزَّن ولا تُعاد في أي رد.
- Access token لمدة 15 دقيقة، وRefresh token عشوائي في كوكي `HttpOnly` + `Secure` (في الإنتاج) + `SameSite`، ومحفوظ في القاعدة **مُجزّأً (hash)** مع تدوير عند كل تجديد وإلغاء كل الجلسات عند اكتشاف إعادة استخدام رمز قديم.
- التسجيل يقبل ثلاثة أدوار فقط (مرشح/شركة/مدرّب)، ولا يمكن لأحد جعل نفسه مسؤولًا عبر الـ API.
- التحقق من كل مدخل بـ Zod مع رفض الحقول الزائدة، وحد 10KB للطلب.
- استعلامات Prisma المعلَّمة (لا حقن SQL).
- تحقق من الملكية: الشركة لا ترى ولا تعدّل إلا وظائفها وطلباتها.
- Helmet، وCORS بقائمة بيضاء، وحد للطلبات (عام + أشد على الدخول والتسجيل).
- رسائل الأخطاء العامة لا تكشف تفاصيل داخلية، وتوحيد زمن الرد عند الدخول بحساب غير موجود.
- بنك الكفاءات يعرض فقط الملفات التي اختار أصحابها إظهارها، دون بريد.

## 6) ما ليس موجودًا بعد (يلزم قبل الإطلاق العام)
- تأكيد البريد الإلكتروني، واستعادة كلمة المرور.
- المصادقة الثنائية (2FA).
- رفع السير الذاتية (يحتاج فحص فيروسات وتخزينًا معزولًا).
- سجل تدقيق (Audit Log) ولوحة إدارة.
- اختبارات آلية، وتدقيق أمني خارجي. **لم أشغّل هذا الكود على قاعدة بيانات حقيقية**، فجرّبه محليًا أولًا.

> لا يوجد نظام "آمن 100٪". هذا خط أساس قوي، لكنه يحتاج الاختبار والمراجعة الدورية.

## 7) النشر (Render كمثال)
1. ارفع المشروع إلى GitHub (ملف `.env` مستثنى تلقائيًا).
2. في Render: New → Web Service، واختر المستودع.
3. Build: `npm install` · Start: `npx prisma migrate deploy && npm start`
4. أضف متغيرات البيئة نفسها من `.env`، مع `NODE_ENV=production`، و`CORS_ORIGINS` بعنوان موقعك الحقيقي.
5. **الكوكي:** الأفضل أن يكون الموقع والخادم تحت دومين رئيسي واحد (مثل `takween.sa` و`api.takween.sa`) مع `COOKIE_SAMESITE=strict`. إن كانا على دومينين مختلفين استخدم `none` (يعمل مع HTTPS فقط).

## 8) ربط الواجهة
```js
// تسجيل الدخول
const r = await fetch(`${API}/api/auth/login`, {
  method: 'POST', credentials: 'include',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
const { accessToken } = await r.json();   // احفظه في متغير بالذاكرة (لا localStorage)
// طلب محمي
fetch(`${API}/api/applications/mine`, { headers: { Authorization: `Bearer ${accessToken}` }, credentials: 'include' });
// عند انتهاء الـ token: POST /api/auth/refresh مع credentials:'include' ثم أعد المحاولة
```
