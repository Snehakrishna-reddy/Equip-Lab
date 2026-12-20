const { z } = require('zod');

const checklistItemSchema = z
  .object({
    item: z.string().trim().min(1).max(200),
    required: z.boolean().optional(),
  })
  .strict();

const createEquipmentSchema = z
  .object({
    equipmentCode: z.string().trim().min(1).max(100),
    name: z.string().trim().min(1).max(200),
    category: z.string().trim().min(1).max(100),
    location: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).optional(),
    checklistTemplate: z.array(checklistItemSchema).optional(),
    requireInspectionBeforeCheckout: z.boolean().optional(),
    availabilityStatus: z
      .enum([
        'available',
        'checked_out',
        'returned_pending_inspection',
        'inspection_required',
        'maintenance',
        'unavailable',
      ])
      .optional(),
    studentReportedCondition: z.enum(['no_issue', 'issue_reported', 'not_reported']).optional(),
    inspectionStatus: z
      .enum(['pending', 'verified', 'issue_confirmed', 'issue_not_confirmed'])
      .optional(),
  })
  .strict();

const updateEquipmentSchema = createEquipmentSchema
  .omit({ equipmentCode: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'At least one field must be provided.');

const equipmentQuerySchema = z
  .object({
    search: z.string().trim().max(200).optional(),
    category: z.string().trim().max(100).optional(),
    availabilityStatus: z
      .enum([
        'available',
        'checked_out',
        'returned_pending_inspection',
        'inspection_required',
        'maintenance',
        'unavailable',
      ])
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const idParamSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/i) }).strict();
const codeParamSchema = z.object({ equipmentCode: z.string().trim().min(1).max(100) }).strict();

module.exports = {
  createEquipmentSchema,
  updateEquipmentSchema,
  equipmentQuerySchema,
  idParamSchema,
  codeParamSchema,
};
