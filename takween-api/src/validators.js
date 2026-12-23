const { z } = require('zod');

const text = (min, max) => z.string().trim().min(min).max(max);

const passwordSchema = z
  .string()
  .min(10, 'كلمة المرور 10 خانات على الأقل')
  .max(72, 'كلمة المرور 72 خانة كحد أقصى')
  .regex(/[A-Za-z]/, 'يجب أن تحتوي كلمة المرور على حرف إنجليزي')
  .regex(/\d/, 'يجب أن تحتوي كلمة المرور على رقم');

const emailSchema = z.string().trim().toLowerCase().email('بريد إلكتروني غير صحيح').max(254);

const uuid = z.string().uuid('معرّف غير صحيح');
const idParam = z.object({ id: uuid });

const registerSchema = z
  .object({
    name: text(2, 80),
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(['CANDIDATE', 'COMPANY', 'TRAINER']).default('CANDIDATE'),
    companyName: text(2, 120).optional(),
  })
  .strict()
  .refine((d) => d.role !== 'COMPANY' || d.companyName, {
    message: 'اسم الشركة مطلوب',
    path: ['companyName'],
  });

const loginSchema = z
  .object({ email: emailSchema, password: z.string().min(1).max(72) })
  .strict();

const jobType = z.enum(['FULL_TIME', 'PART_TIME', 'REMOTE', 'HYBRID']);

const createJobSchema = z
  .object({
    title: text(3, 120),
    description: text(10, 5000),
    requirements: text(0, 3000).default(''),
    city: text(2, 60),
    type: jobType.default('FULL_TIME'),
  })
  .strict();

const updateJobSchema = createJobSchema.partial().extend({ isOpen: z.boolean().optional() }).strict();

const pagination = {
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
};

const jobsQuery = z.object({ q: text(1, 80).optional(), city: text(1, 60).optional(), ...pagination });
const pageQuery = z.object(pagination);
const talentQuery = z.object({ q: text(1, 80).optional(), ...pagination });

const statusSchema = z
  .object({ status: z.enum(['PENDING', 'REVIEWED', 'ACCEPTED', 'REJECTED']) })
  .strict();

const courseSchema = z
  .object({
    title: text(3, 120),
    description: text(10, 3000),
    level: z.enum(['مبتدئ', 'متوسط', 'متقدّم']),
    weeks: z.number().int().min(1).max(52),
  })
  .strict();

const candidateProfileSchema = z
  .object({
    specialty: text(0, 80),
    skills: z.array(text(1, 40)).max(30),
    yearsOfExp: z.number().int().min(0).max(60),
    visibility: z.enum(['PUBLIC', 'COMPANIES', 'PRIVATE']),
  })
  .strict();

module.exports = {
  passwordSchema, emailSchema, idParam, registerSchema, loginSchema, createJobSchema,
  updateJobSchema, jobsQuery, pageQuery, talentQuery, statusSchema, courseSchema,
  candidateProfileSchema,
};
