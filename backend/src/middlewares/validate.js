const { z } = require('zod');

const registerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128),
  role: z.enum(['BUYER', 'SELLER']).default('BUYER'),
});

const loginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

const demoAuthSchema = z.object({
  role: z.enum(['BUYER', 'SELLER', 'VERIFIER', 'ADMIN']).default('BUYER'),
});

const createLandSchema = z.object({
  title: z.string().trim().min(3).max(140),
  survey_number: z.string().trim().min(3).max(40),
  area_sqft: z.coerce.number().int().min(500).max(50000000),
  price: z.coerce.number().min(1000).max(500000000),
  location: z.string().trim().min(2).max(140).default('Strategic Freight Corridor'),
  zoning_code: z.string().trim().min(2).max(80).default('M-3 Intermodal'),
  features: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
});

const createTxSchema = z.object({
  land_id: z.string().trim().min(3).max(60),
  amount: z.coerce.number().min(1000).max(500000000),
});

const updateTxStatusSchema = z.object({
  status: z.enum(['ESCROW_DEPOSITED', 'VERIFICATION_PENDING', 'APPROVED', 'RELEASED', 'CANCELLED']),
});

function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    req.body = parsed.data;
    return next();
  };
}

module.exports = {
  registerSchema,
  loginSchema,
  demoAuthSchema,
  createLandSchema,
  createTxSchema,
  updateTxStatusSchema,
  validateBody,
};
