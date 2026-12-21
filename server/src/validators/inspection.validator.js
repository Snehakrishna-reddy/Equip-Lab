const { z } = require('zod');

const inspectionSchema = z
  .object({
    equipment: z.string().regex(/^[a-f\d]{24}$/i),
    previousReport: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(),
    currentReport: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional(),
    outcome: z.enum([
      'verified',
      'issue_confirmed',
      'issue_not_confirmed',
      'sent_to_maintenance',
    ]),
    notes: z.string().trim().max(2000).optional(),
    actionTaken: z.string().trim().max(2000).optional(),
  });

module.exports = { inspectionSchema };
