const { z } = require('zod');

const userIdParamSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
const accountStatusSchema = z
  .object({ accountStatus: z.enum(['approved', 'rejected']) })
  .strict();

module.exports = { userIdParamSchema, accountStatusSchema };
