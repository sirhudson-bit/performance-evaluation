import { Router } from 'express';
import { questionSchema, questionUpdateSchema, questionCategorySchema, questionBulkIdsSchema, questionBulkUpdateSchema } from '@pe/validation';
import { db } from '../../db.js';
import { asyncHandler, conflict, notFound, sendData } from '../../lib/http.js';
import { recordAudit } from '../../lib/audit.js';
import { requirePermission, getAuth } from '../../middleware/auth.js';
import { requireOrganization } from '../../middleware/scope.js';
import { validateBody } from '../../middleware/validate.js';
import { createQuestionVersion, createQuestionWithOptions } from './service.js';

export const questionsRouter = Router();

// --- Categories ------------------------------------------------------------
questionsRouter.get(
  '/categories',
  requirePermission('questions.view'),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const items = await db.questionCategory.findMany({ where: { organizationId: orgId }, orderBy: { sortOrder: 'asc' }, include: { _count: { select: { questions: true } } } });
    sendData(res, { items });
  }),
);

questionsRouter.post(
  '/categories',
  requirePermission('questions.create'),
  validateBody(questionCategorySchema),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const body = req.body as { name: string; sortOrder: number; status: string };
    const row = await db.questionCategory.create({ data: { organizationId: orgId, name: body.name, sortOrder: body.sortOrder, status: body.status } });
    await recordAudit({ organizationId: orgId, actorUserId: auth.id, action: 'question_category.created', entityType: 'question_category', entityId: row.id, after: body }, req);
    sendData(res, { id: row.id }, 201);
  }),
);

questionsRouter.patch(
  '/categories/:id',
  requirePermission('questions.edit'),
  validateBody(questionCategorySchema.partial()),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const id = Number(req.params.id);
    const row = await db.questionCategory.findFirst({ where: { id, organizationId: orgId } });
    if (!row) throw notFound();
    const body = req.body as Record<string, unknown>;
    await db.questionCategory.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name as string } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder as number } : {}),
        ...(body.status !== undefined ? { status: body.status as string } : {}),
      },
    });
    await recordAudit({ organizationId: orgId, actorUserId: auth.id, action: 'question_category.updated', entityType: 'question_category', entityId: id, after: body }, req);
    sendData(res, { ok: true });
  }),
);

// --- Questions -------------------------------------------------------------
questionsRouter.get(
  '/',
  requirePermission('questions.view'),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 120) : undefined;

    const items = await db.question.findMany({
      where: {
        organizationId: orgId,
        ...(status ? { status } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' as const } },
                { text: { contains: q, mode: 'insensitive' as const } },
                { stableKey: { contains: q, mode: 'insensitive' as const } },
                { category: { is: { name: { contains: q, mode: 'insensitive' as const } } } },
              ],
            }
          : {}),
      },
      include: { options: { orderBy: { sortOrder: 'asc' } }, category: { select: { id: true, name: true } } },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    sendData(res, { items });
  }),
);

questionsRouter.post(
  '/',
  requirePermission('questions.create'),
  validateBody(questionSchema),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const body = req.body;

    const dup = await db.question.findFirst({ where: { organizationId: orgId, stableKey: body.stableKey } });
    if (dup) throw conflict('پرسشی با این شناسه پایدار وجود دارد.', [{ path: 'stableKey', message: 'شناسه تکراری است.' }]);

    const question = await createQuestionWithOptions(
      orgId,
      {
        stableKey: body.stableKey,
        categoryId: body.categoryId ?? null,
        title: body.title,
        text: body.text,
        guidance: body.guidance ?? null,
        subjectType: body.subjectType,
        respondentRoles: body.respondentRoles,
        answerType: body.answerType,
        required: body.required,
        weight: body.weight,
        scoring: body.scoring,
        condition: body.condition ?? null,
        status: body.status,
        sortOrder: body.sortOrder,
        options: body.options as { label: string; value: string; score?: number | null; isNotApplicable: boolean; sortOrder: number }[],
      },
      auth.id,
    );

    await recordAudit({ organizationId: orgId, actorUserId: auth.id, action: 'question.created', entityType: 'question', entityId: question.id, after: { stableKey: body.stableKey } }, req);
    sendData(res, { id: question.id, version: 1 }, 201);
  }),
);

questionsRouter.get(
  '/:id',
  requirePermission('questions.view'),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const id = Number(req.params.id);
    const question = await db.question.findFirst({
      where: { id, organizationId: orgId },
      include: { options: { orderBy: { sortOrder: 'asc' } }, category: true, versions: { orderBy: { version: 'desc' }, select: { id: true, version: true, createdAt: true } } },
    });
    if (!question) throw notFound();
    sendData(res, { question });
  }),
);

questionsRouter.patch(
  '/:id',
  requirePermission('questions.edit'),
  validateBody(questionUpdateSchema),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const id = Number(req.params.id);
    const question = await db.question.findFirst({ where: { id, organizationId: orgId } });
    if (!question) throw notFound();

    const body = req.body as Record<string, unknown>;

    await db.question.update({
      where: { id },
      data: {
        ...(body.categoryId !== undefined ? { categoryId: (body.categoryId as number | null) ?? null } : {}),
        ...(body.title !== undefined ? { title: body.title as string } : {}),
        ...(body.text !== undefined ? { text: body.text as string } : {}),
        ...(body.guidance !== undefined ? { guidance: (body.guidance as string) ?? null } : {}),
        ...(body.subjectType !== undefined ? { subjectType: body.subjectType as string } : {}),
        ...(body.respondentRoles !== undefined ? { respondentRoles: body.respondentRoles as string[] } : {}),
        ...(body.answerType !== undefined ? { answerType: body.answerType as string } : {}),
        ...(body.required !== undefined ? { required: body.required as boolean } : {}),
        ...(body.weight !== undefined ? { weight: body.weight as number } : {}),
        ...(body.scoring !== undefined ? { scoring: body.scoring as object } : {}),
        ...(body.condition !== undefined ? { condition: (body.condition as object) ?? undefined } : {}),
        ...(body.status !== undefined ? { status: body.status as string } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: body.sortOrder as number } : {}),
      },
    });

    if (Array.isArray(body.options)) {
      await db.questionOption.deleteMany({ where: { questionId: id } });
      const options = body.options as { label: string; value: string; score?: number | null; isNotApplicable: boolean; sortOrder: number }[];
      if (options.length > 0) {
        await db.questionOption.createMany({
          data: options.map((o) => ({ questionId: id, label: o.label, value: o.value, score: o.score ?? null, isNotApplicable: o.isNotApplicable, sortOrder: o.sortOrder })),
        });
      }
    }

    // Editing a question mints a new immutable version (historical forms keep vN).
    const nextVersion = question.currentVersion + 1;
    await db.question.update({ where: { id }, data: { currentVersion: nextVersion } });
    await createQuestionVersion(id, nextVersion, auth.id);

    await recordAudit({ organizationId: orgId, actorUserId: auth.id, action: 'question.updated', entityType: 'question', entityId: id, after: { version: nextVersion } }, req);
    sendData(res, { ok: true, version: nextVersion });
  }),
);

questionsRouter.post(
  '/:id/archive',
  requirePermission('questions.archive'),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const id = Number(req.params.id);
    const question = await db.question.findFirst({ where: { id, organizationId: orgId } });
    if (!question) throw notFound();
    await db.question.update({ where: { id }, data: { status: 'archived' } });
    await recordAudit({ organizationId: orgId, actorUserId: auth.id, action: 'question.archived', entityType: 'question', entityId: id }, req);
    sendData(res, { ok: true });
  }),
);

// --- Delete (single + bulk) ------------------------------------------------
/**
 * How many form versions already reference this question.
 *
 * A `FormQuestion` points at a `QuestionVersion` row, and that relation is
 * `onDelete: Restrict`; deleting a used question would either fail with a
 * foreign-key error or (worse) rewrite the meaning of a published form. Used
 * questions are therefore archived instead, and the API says exactly that.
 */
async function formUsageCount(ids: number[]): Promise<Map<number, number>> {
  const rows = await db.formQuestion.findMany({
    where: { questionVersion: { questionId: { in: ids } } },
    select: { questionVersion: { select: { questionId: true } } },
  });
  const counts = new Map<number, number>();
  for (const row of rows) {
    const key = row.questionVersion.questionId;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

questionsRouter.delete(
  '/:id',
  requirePermission('questions.archive'),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const id = Number(req.params.id);
    const question = await db.question.findFirst({ where: { id, organizationId: orgId }, select: { id: true, title: true } });
    if (!question) throw notFound();

    const usage = (await formUsageCount([id])).get(id) ?? 0;
    if (usage > 0) {
      throw conflict('این پرسش در فرم‌های ارزیابی استفاده شده است و حذف آن نتایج قبلی را خراب می‌کند؛ به‌جای حذف، آن را بایگانی کنید.', [
        { path: 'id', message: 'پرسش در فرم‌ها استفاده شده است.' },
      ]);
    }

    await db.question.delete({ where: { id } });
    await recordAudit({ organizationId: orgId, actorUserId: auth.id, action: 'question.deleted', entityType: 'question', entityId: id, before: { title: question.title } }, req);
    sendData(res, { ok: true });
  }),
);

/**
 * Bulk delete. Per-row outcome so one used question never aborts the batch:
 * `deleted` ids are gone, `blocked` ids need archiving, `missing` were not in
 * this organization (already deleted, or a forged id).
 */
questionsRouter.post(
  '/bulk-delete',
  requirePermission('questions.archive'),
  validateBody(questionBulkIdsSchema),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const ids = [...new Set((req.body as { ids: number[] }).ids)];

    const questions = await db.question.findMany({
      where: { id: { in: ids }, organizationId: orgId },
      select: { id: true, title: true },
    });
    const found = new Set(questions.map((q) => q.id));
    const usage = await formUsageCount(questions.map((q) => q.id));

    const deleted: number[] = [];
    const blocked: { id: number; title: string; reason: string }[] = [];

    for (const question of questions) {
      const used = usage.get(question.id) ?? 0;
      if (used > 0) {
        blocked.push({
          id: question.id,
          title: question.title,
          reason: `در ${used.toLocaleString('fa-IR')} فرم استفاده شده است`,
        });
        continue;
      }
      await db.question.delete({ where: { id: question.id } });
      deleted.push(question.id);
    }

    await recordAudit(
      { organizationId: orgId, actorUserId: auth.id, action: 'question.bulk_deleted', entityType: 'question', after: { deleted: deleted.length, blocked: blocked.length } },
      req,
    );
    sendData(res, { deleted, blocked, missing: ids.filter((id) => !found.has(id)) });
  }),
);

/**
 * Bulk edit of the metadata an operator actually sets in a table: category,
 * status, weight and required. A weight/required change alters scoring, so it
 * mints a new immutable question version exactly like a single edit does.
 */
questionsRouter.post(
  '/bulk-update',
  requirePermission('questions.edit'),
  validateBody(questionBulkUpdateSchema),
  asyncHandler(async (req, res) => {
    const auth = getAuth(req);
    const orgId = requireOrganization(auth);
    const { ids, patch } = req.body as {
      ids: number[];
      patch: { categoryId?: number | null; status?: string; weight?: number; required?: boolean };
    };
    const uniqueIds = [...new Set(ids)];

    const questions = await db.question.findMany({ where: { id: { in: uniqueIds }, organizationId: orgId } });
    if (questions.length === 0) throw notFound();

    if (patch.categoryId !== undefined && patch.categoryId !== null) {
      const category = await db.questionCategory.findFirst({ where: { id: patch.categoryId, organizationId: orgId } });
      if (!category) throw notFound('دسته انتخاب‌شده یافت نشد.');
    }

    const data = {
      ...(patch.categoryId !== undefined ? { categoryId: patch.categoryId } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.weight !== undefined ? { weight: patch.weight } : {}),
      ...(patch.required !== undefined ? { required: patch.required } : {}),
    };
    const scoringChanged = patch.weight !== undefined || patch.required !== undefined;

    await db.question.updateMany({ where: { id: { in: questions.map((q) => q.id) }, organizationId: orgId }, data });

    if (scoringChanged) {
      for (const question of questions) {
        const nextVersion = question.currentVersion + 1;
        await db.question.update({ where: { id: question.id }, data: { currentVersion: nextVersion } });
        await createQuestionVersion(question.id, nextVersion, auth.id);
      }
    }

    await recordAudit(
      { organizationId: orgId, actorUserId: auth.id, action: 'question.bulk_updated', entityType: 'question', after: { count: questions.length, ...patch } },
      req,
    );
    sendData(res, { updated: questions.length, versioned: scoringChanged });
  }),
);
