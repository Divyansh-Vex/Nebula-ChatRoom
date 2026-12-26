const AppError = require('../utils/AppError');

// Usage: validate(registerSchema) as a route middleware.
// Parses req.body against the given Zod schema and replaces
// req.body with the parsed (and type-coerced) result.
function validate(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const errors = result.error.issues.map(
        (issue) => `${issue.path.join('.')}: ${issue.message}`
      );
      return next(new AppError('Validation failed', 400, errors));
    }
    req.body = result.data;
    next();
  };
}

module.exports = validate;
