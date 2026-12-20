const { z } = require('zod');

const notificationIdParamSchema = z
  .object({ id: z.string().regex(/^[a-f\d]{24}$/i) })
  .strict();

module.exports = { notificationIdParamSchema };
