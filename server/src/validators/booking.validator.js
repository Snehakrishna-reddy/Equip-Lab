const { z } = require('zod');

const timeRangeSchema = z
  .object({
    startTime: z.coerce.date(),
    endTime: z.coerce.date(),
  })
  .strict()
  .refine((value) => value.endTime > value.startTime, {
    message: 'endTime must be later than startTime.',
    path: ['endTime'],
  });

const createBookingSchema = timeRangeSchema
  .extend({
    equipment: z.string().regex(/^[a-f\d]{24}$/i),
    purpose: z.string().trim().min(1).max(1000),
  })
  .strict();

const availabilityQuerySchema = timeRangeSchema
  .extend({
    equipmentId: z.string().regex(/^[a-f\d]{24}$/i),
  })
  .strict();

const bookingIdParamSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
const availabilityIdParamSchema = z
  .object({ equipmentId: z.string().regex(/^[a-f\d]{24}$/i) })
  .strict();

module.exports = {
  createBookingSchema,
  availabilityQuerySchema,
  bookingIdParamSchema,
  availabilityIdParamSchema,
};
