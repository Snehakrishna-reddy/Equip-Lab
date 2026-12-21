const { z } = require('zod');

const MAX_EVIDENCE_IMAGE_BYTES = 5 * 1024 * 1024;
const evidenceImageSchema = z
  .string()
  .max(Math.ceil((MAX_EVIDENCE_IMAGE_BYTES * 4) / 3) + 32)
  .regex(/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/)
  .refine((value) => {
    const encodedImage = value.slice(value.indexOf(',') + 1);
    return Buffer.from(encodedImage, 'base64').length <= MAX_EVIDENCE_IMAGE_BYTES;
  }, 'Evidence image must be 5 MB or smaller.');

const checklistResultSchema = z
  .object({
    item: z.string().trim().min(1).max(200),
    result: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

const conditionInput = {
  checklistResults: z.array(checklistResultSchema).max(100).default([]),
  hasIssue: z.boolean(),
  description: z.string().trim().max(2000).optional(),
  evidenceImage: evidenceImageSchema.optional(),
  evidenceUrl: z.string().url().max(2048).optional(),
};

const checkoutSchema = z
  .object({
    bookingId: z.string().regex(/^[a-f\d]{24}$/i),
    acknowledgePendingInspection: z.boolean().default(false),
    initialReport: z.object(conditionInput).strict(),
  })
  .strict();

const returnSchema = z
  .object({
    transactionId: z.string().regex(/^[a-f\d]{24}$/i),
    returnReport: z.object(conditionInput).strict(),
  })
  .strict();

module.exports = { checkoutSchema, returnSchema };
