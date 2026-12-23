const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const cfg = require('./config');

const app = express();
if (cfg.isProd) app.set('trust proxy', 1); // خلف وكيل الاستضافة (Render/Railway...)
app.disable('x-powered-by');

app.use(helmet());
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || cfg.corsOrigins.includes(origin)),
  credentials: true,
}));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'طلبات كثيرة، حاول لاحقًا' } }));

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/courses', require('./routes/courses'));
app.use('/api', require('./routes/applications'));
app.use('/api', require('./routes/talent'));

app.use((req, res) => res.status(404).json({ error: 'المسار غير موجود' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'حجم الطلب كبير' });
  if (err instanceof SyntaxError && err.status === 400) return res.status(400).json({ error: 'JSON غير صالح' });
  console.error(err); // التفاصيل في السجل فقط، لا تُرسل للمستخدم
  res.status(500).json({ error: 'حدث خطأ غير متوقع' });
});

module.exports = app;
