import { z } from 'zod';
import { ANSWER_TYPES } from '@pe/shared';

const answerType = z.string().refine((v) => v in ANSWER_TYPES, 'نوع پاسخ نامعتبر است.');
const evaluatorRole = z.enum(['self', 'manager', 'peer', 'report', 'hr', 'other']);
const subjectType = z.enum(['self', 'manager', 'employee', 'peer', 'report', 'other']);

export const questionCategorySchema = z.object({
  name: z.string().trim().min(2, 'نام دسته الزامی است.').max(120),
  sortOrder: z.coerce.number().int().min(0).default(0),
  status: z.enum(['active', 'archived']).default('active'),
});

export const questionOptionSchema = z.object({
  label: z.string().trim().min(1).max(200),
  value: z.string().trim().min(1).max(60),
  score: z.coerce.number().min(0).max(100).nullable().optional(),
  isNotApplicable: z.boolean().default(false),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const questionSchema = z.object({
  stableKey: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9_]+$/, 'شناسه پایدار فقط شامل حروف کوچک، رقم و زیرخط است.'),
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().min(2, 'عنوان پرسش الزامی است.').max(200),
  text: z.string().trim().min(2, 'متن پرسش الزامی است.').max(2000),
  guidance: z.string().trim().max(2000).optional(),
  subjectType: subjectType.default('employee'),
  respondentRoles: z.array(evaluatorRole).default(['manager']),
  answerType,
  required: z.boolean().default(true),
  weight: z.coerce.number().min(0).max(1000).default(1),
  scoring: z.record(z.any()).default({}),
  condition: z.record(z.any()).nullable().optional(),
  options: z.array(questionOptionSchema).default([]),
  status: z.enum(['draft', 'active', 'inactive', 'archived']).default('draft'),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

export const questionUpdateSchema = questionSchema.partial();

/**
 * Bulk selection actions in the question bank.
 *
 * The operator ticks rows in the table; both endpoints take the ids and apply
 * one rule per question, so a selection can never silently touch a row that
 * belongs to another organization (the route scopes the query).
 */
export const questionBulkIdsSchema = z.object({
  ids: z.array(z.coerce.number().int().positive()).min(1, 'هیچ پرسشی انتخاب نشده است.').max(200, 'در هر بار حداکثر ۲۰۰ پرسش قابل انتخاب است.'),
});

/** Fields a bulk edit may touch; anything that changes scoring bumps a version. */
export const questionBulkPatchSchema = z.object({
  categoryId: z.coerce.number().int().positive().nullable().optional(),
  status: z.enum(['draft', 'active', 'inactive', 'archived']).optional(),
  weight: z.coerce.number().min(0).max(1000).optional(),
  required: z.boolean().optional(),
});

export const questionBulkUpdateSchema = questionBulkIdsSchema.extend({
  patch: questionBulkPatchSchema.refine((patch) => Object.values(patch).some((value) => value !== undefined), {
    message: 'برای ویرایش گروهی، حداقل یک مقدار انتخاب کنید.',
  }),
});

/**
 * One row of a bulk question-bank import.
 *
 * `stableKey` is normalised by the preview step (lowercased, non `[a-z0-9_]`
 * characters replaced with `_`) so a Persian title can be imported without the
 * operator hand-writing an identifier; the normalised key is shown in the
 * preview before anything is written.
 */
export const questionImportRowSchema = questionSchema.omit({ categoryId: true, condition: true }).extend({
  categoryName: z.string().trim().max(120).optional(),
  scoring: z.record(z.any()).default({}),
});

export const questionImportConfirmSchema = z.object({
  rows: z.array(questionImportRowSchema).min(1, 'هیچ ردیفی برای ثبت وجود ندارد.').max(500, 'در هر بار حداکثر ۵۰۰ پرسش قابل ثبت است.'),
  /** Categories named in the file are created when they do not exist yet. */
  createMissingCategories: z.boolean().default(true),
});
