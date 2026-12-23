const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const validate = (schema, where = 'body') => (req, res, next) => {
  const r = schema.safeParse(req[where]);
  if (!r.success) {
    return res.status(400).json({
      error: 'بيانات غير صحيحة',
      details: r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  req[where] = r.data;
  next();
};

module.exports = { asyncHandler, validate };
