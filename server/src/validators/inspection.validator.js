const { z } = require('zod');

const inspectionSchema = z
  .object({
    equipment: z.string().regex(/^[a-f\d]{24}$/i),
    previousReport: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    currentReport: z.string().regex(/^[a-f\d]{24}$/i).optional(),
    outcome: z.enum([
      'verified',
      'issue_confirmed',
      'issue_not_confirmed',
      'sent_to_maintenance',
    ]),
    notes: z.string().trim().max(2000).optional(),
    actionTaken: z.string().trim().max(2000).optional(),
  })
  .strict()
  .refine((value) => value.previousReport || value.currentReport, {
    message: 'At least one student condition report reference is required.',
    path: ['currentReport'],
  });

module.exports = { inspectionSchema };
