const { z } = require('zod');

const transactionIdParamSchema = z
  .object({ id: z.string().regex(/^[a-f\d]{24}$/i) })
  .strict();

module.exports = { transactionIdParamSchema };
