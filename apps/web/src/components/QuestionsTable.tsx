'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Archive, CheckCircle2, Filter, MoreHorizontal, Pencil, Trash2, X } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/client';
import { Alert, Badge, Button, Input, Select, StatusBadge, Table, Td } from '@/components/ui';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { QuestionForm, type QuestionInitial } from '@/components/AdminForms';
import { faDigits } from '@/lib/format';
import { cn } from '@pe/ui';

export interface QuestionRow {
  id: number;
  stableKey: string;
  title: string;
  text: string;
  answerType: string;
  status: string;
  weight: string;
  currentVersion: number;
  categoryId: number | null;
  category: { id: number; name: string } | null;
  options: { id: number; label: string; value: string; score: string | null; sortOrder: number }[];
}

const ANSWER_LABELS: Record<string, string> = {
  rating_5: 'طیف پنج‌گزینه‌ای',
  numeric_scale: 'طیف عددی',
  single_choice: 'تک‌گزینه‌ای',
  multi_choice: 'چندگزینه‌ای',
  percentage: 'درصد',
  numeric: 'عدد',
  short_text: 'متن کوتاه',
  long_text: 'متن بلند',
  yes_no: 'بله/خیر',
};

type Note = { type: 'success' | 'danger' | 'warning' | 'info'; text: string } | null;

/**
 * Question bank table with row selection.
 *
 * Every destructive or bulk action reports per-row outcomes: a question that a
 * published form already uses cannot be deleted, and the operator sees exactly
 * which rows were skipped and why instead of a generic failure. Editing a row
 * opens the same QuestionForm used by the create dialog, so one component owns
 * the rules (immutable stable key, version bump on save).
 */
export function QuestionsTable({
  items,
  categories,
  canEdit,
  canArchive,
}: {
  items: QuestionRow[];
  categories: { id: number; name: string }[];
  canEdit: boolean;
  canArchive: boolean;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<number[]>([]);
  const [note, setNote] = useState<Note>(null);
  const [busy, setBusy] = useState(false);
  const [editTarget, setEditTarget] = useState<QuestionRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuestionRow | null>(null);
  const [bulkEditOpen, setBulkEditOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  const allIds = useMemo(() => items.map((item) => item.id), [items]);
  const allSelected = allIds.length > 0 && selected.length === allIds.length;
  const someSelected = selected.length > 0 && !allSelected;

  function toggle(id: number) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function toggleAll() {
    setSelected(allSelected ? [] : allIds);
  }

  function act(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setNote(null);
    return fn()
      .then(() => {
        setNote({ type: 'success', text: ok });
        setSelected([]);
        router.refresh();
      })
      .catch((err) => {
        setNote({ type: 'danger', text: err instanceof ApiClientError ? err.message : 'خطا در انجام عملیات.' });
      })
      .finally(() => setBusy(false));
  }

  async function bulkDelete() {
    setBusy(true);
    setNote(null);
    try {
      const res = await apiClient<{ deleted: number[]; blocked: { id: number; title: string; reason: string }[] }>(
        'POST',
        '/questions/bulk-delete',
        { ids: selected },
      );
      const parts: string[] = [];
      if (res.deleted.length > 0) parts.push(`${faDigits(res.deleted.length)} پرسش حذف شد.`);
      if (res.blocked.length > 0) {
        parts.push(`${faDigits(res.blocked.length)} پرسش حذف نشد چون در فرم‌ها استفاده شده است (${res.blocked.map((b) => b.title).join('، ')}). برای آن‌ها «بایگانی» را انتخاب کنید.`);
      }
      setNote({ type: res.blocked.length > 0 ? 'warning' : 'success', text: parts.join(' ') || 'چیزی برای حذف نبود.' });
      setSelected([]);
      setBulkDeleteOpen(false);
      router.refresh();
    } catch (err) {
      setNote({ type: 'danger', text: err instanceof ApiClientError ? err.message : 'حذف گروهی ممکن نشد.' });
    } finally {
      setBusy(false);
    }
  }

  async function bulkUpdate(patch: Record<string, unknown>) {
    setBusy(true);
    setNote(null);
    try {
      const res = await apiClient<{ updated: number; versioned: boolean }>('POST', '/questions/bulk-update', { ids: selected, patch });
      setNote({
        type: 'success',
        text: `${faDigits(res.updated)} پرسش به‌روزرسانی شد${res.versioned ? ' و نسخه جدید برای هر پرسش ثبت گردید.' : '.'}`,
      });
      setSelected([]);
      setBulkEditOpen(false);
      router.refresh();
    } catch (err) {
      setNote({ type: 'danger', text: err instanceof ApiClientError ? err.message : 'ویرایش گروهی ممکن نشد.' });
    } finally {
      setBusy(false);
    }
  }

  async function archiveSelected() {
    setBusy(true);
    setNote(null);
    let done = 0;
    for (const id of selected) {
      try {
        await apiClient('POST', `/questions/${id}/archive`);
        done += 1;
      } catch {
        /* continue; the count below reports what actually happened */
      }
    }
    setNote({ type: done === selected.length ? 'success' : 'warning', text: `${faDigits(done)} از ${faDigits(selected.length)} پرسش بایگانی شد.` });
    setSelected([]);
    setBusy(false);
    router.refresh();
  }

  async function activateSelected() {
    await bulkUpdate({ status: 'active' });
  }

  const checkboxClass =
    'h-4 w-4 cursor-pointer rounded border-slate-300 text-brand-600 focus:ring-brand-500/30 dark:border-slate-600 dark:bg-slate-800';

  return (
    <div className="space-y-3">
      {note ? (
        <Alert variant={note.type}>
          <div className="flex items-start justify-between gap-3">
            <span className="leading-6">{note.text}</span>
            <button type="button" aria-label="بستن پیام" className="shrink-0 rounded p-1 hover:bg-black/5 dark:hover:bg-white/5" onClick={() => setNote(null)}>
              <X aria-hidden className="h-3.5 w-3.5" />
            </button>
          </div>
        </Alert>
      ) : null}

      {/* Bulk toolbar: appears only while rows are selected. */}
      {selected.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3 dark:border-brand-900 dark:bg-brand-950/30">
          <p className="text-xs font-bold text-brand-800 dark:text-brand-200">{faDigits(selected.length)} پرسش انتخاب شده</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {canEdit ? (
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => setBulkEditOpen(true)}>
                <Pencil aria-hidden className="h-3.5 w-3.5" /> ویرایش گروهی
              </Button>
            ) : null}
            {canEdit ? (
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void activateSelected()}>
                <CheckCircle2 aria-hidden className="h-3.5 w-3.5" /> فعال‌سازی
              </Button>
            ) : null}
            {canArchive ? (
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void archiveSelected()}>
                <Archive aria-hidden className="h-3.5 w-3.5" /> بایگانی
              </Button>
            ) : null}
            {canArchive ? (
              <Button type="button" size="sm" variant="danger" disabled={busy} onClick={() => setBulkDeleteOpen(true)}>
                <Trash2 aria-hidden className="h-3.5 w-3.5" /> حذف
              </Button>
            ) : null}
            <Button type="button" size="sm" variant="ghost" onClick={() => setSelected([])}>
              <X aria-hidden className="h-3.5 w-3.5" /> پاک کردن انتخاب
            </Button>
          </div>
        </div>
      ) : null}

      {/* Desktop table */}
      <div className="hidden md:block">
        <Table
          head={[
            <input
              key="select-all"
              type="checkbox"
              className={checkboxClass}
              checked={allSelected}
              ref={(node) => {
                if (node) node.indeterminate = someSelected;
              }}
              onChange={toggleAll}
              aria-label="انتخاب همه پرسش‌ها"
            />,
            'عنوان',
            'دسته',
            'نوع پاسخ',
            'وزن',
            'نسخه',
            'وضعیت',
            '',
          ]}
        >
          {items.map((question) => {
            const checked = selected.includes(question.id);
            return (
              <tr
                key={question.id}
                className={cn('transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40', checked && 'bg-brand-50/50 dark:bg-brand-950/20')}
              >
                <Td className="w-10">
                  <input type="checkbox" className={checkboxClass} checked={checked} onChange={() => toggle(question.id)} aria-label={`انتخاب ${question.title}`} />
                </Td>
                <Td>
                  <div className="min-w-[15rem]">
                    <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">{question.title}</p>
                    <p dir="ltr" className="mt-0.5 truncate text-right text-[10px] text-slate-400">
                      {question.stableKey}
                    </p>
                  </div>
                </Td>
                <Td className="whitespace-nowrap text-xs">{question.category?.name ?? '—'}</Td>
                <Td className="whitespace-nowrap text-xs">{ANSWER_LABELS[question.answerType] ?? question.answerType}</Td>
                <Td className="tabular text-xs">{faDigits(question.weight)}</Td>
                <Td>
                  <Badge tone="muted" dot={false}>
                    نسخه {faDigits(question.currentVersion)}
                  </Badge>
                </Td>
                <Td>
                  <StatusBadge group="questionStatus" value={question.status} />
                </Td>
                <Td>
                  <div className="flex items-center justify-end gap-1">
                    {canEdit ? (
                      <Button type="button" size="sm" variant="ghost" onClick={() => setEditTarget(question)}>
                        <Pencil aria-hidden className="h-3.5 w-3.5" /> ویرایش
                      </Button>
                    ) : null}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`عملیات ${question.title}`} disabled={busy}>
                          <MoreHorizontal aria-hidden className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-48">
                        <DropdownMenuItem asChild>
                          <Link href={`/admin/questions/${question.id}`} className="flex items-center gap-2">
                            <Pencil aria-hidden className="h-4 w-4" /> ویرایش کامل و گزینه‌ها
                          </Link>
                        </DropdownMenuItem>
                        {canArchive ? (
                          <>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={busy}
                              onSelect={() => {
                                void act(() => apiClient('POST', `/questions/${question.id}/archive`), `پرسش «${question.title}» بایگانی شد.`);
                              }}
                            >
                              <Archive aria-hidden className="h-4 w-4" /> بایگانی
                            </DropdownMenuItem>
                            <DropdownMenuItem disabled={busy} destructive onSelect={() => setDeleteTarget(question)}>
                              <Trash2 aria-hidden className="h-4 w-4" /> حذف
                            </DropdownMenuItem>
                          </>
                        ) : null}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </Td>
              </tr>
            );
          })}
        </Table>
      </div>

      {/* Mobile list */}
      <div className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
        {items.map((question) => {
          const checked = selected.includes(question.id);
          return (
            <div key={question.id} className={cn('space-y-3 p-4', checked && 'bg-brand-50/60 dark:bg-brand-950/20')}>
              <div className="flex items-start gap-3">
                <input type="checkbox" className={cn(checkboxClass, 'mt-1')} checked={checked} onChange={() => toggle(question.id)} aria-label={`انتخاب ${question.title}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-slate-900 dark:text-slate-100">{question.title}</p>
                  <p dir="ltr" className="mt-0.5 truncate text-right text-[10px] text-slate-400">
                    {question.stableKey}
                  </p>
                </div>
                <StatusBadge group="questionStatus" value={question.status} />
              </div>
              <div className="flex flex-wrap items-center gap-1.5 ps-7 text-[11px] text-slate-500 dark:text-slate-400">
                <span>{question.category?.name ?? 'بدون دسته'}</span>
                <span>· {ANSWER_LABELS[question.answerType] ?? question.answerType}</span>
                <span>· وزن {faDigits(question.weight)}</span>
                <Badge tone="muted" dot={false}>
                  نسخه {faDigits(question.currentVersion)}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-2 ps-7">
                {canEdit ? (
                  <Button type="button" size="sm" variant="secondary" onClick={() => setEditTarget(question)}>
                    <Pencil aria-hidden className="h-3.5 w-3.5" /> ویرایش
                  </Button>
                ) : null}
                {canArchive ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      onClick={() => void act(() => apiClient('POST', `/questions/${question.id}/archive`), 'پرسش بایگانی شد.')}
                    >
                      <Archive aria-hidden className="h-3.5 w-3.5" /> بایگانی
                    </Button>
                    <Button type="button" size="sm" variant="ghost" className="text-rose-600 dark:text-rose-400" onClick={() => setDeleteTarget(question)}>
                      <Trash2 aria-hidden className="h-3.5 w-3.5" /> حذف
                    </Button>
                  </>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {/* Single edit */}
      <Dialog open={editTarget !== null} onOpenChange={(open) => (!open ? setEditTarget(null) : undefined)}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>ویرایش پرسش</DialogTitle>
            <DialogDescription>متن، دسته، وزن و گزینه‌ها را تغییر دهید. هر ذخیره یک نسخه جدید می‌سازد و نسخه‌های قبلی حفظ می‌شوند.</DialogDescription>
          </DialogHeader>
          {editTarget ? (
            <QuestionForm
              categories={categories}
              initial={toInitial(editTarget)}
              onDone={() => {
                setEditTarget(null);
                setNote({ type: 'success', text: 'پرسش ویرایش شد و نسخه جدید ثبت گردید.' });
                router.refresh();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Single delete */}
      <Dialog open={deleteTarget !== null} onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>حذف پرسش</DialogTitle>
            <DialogDescription>
              پرسش «{deleteTarget?.title}» و همه نسخه‌های آن حذف شود؟ پرسشی که در فرم‌های ارزیابی استفاده شده باشد حذف نمی‌شود و باید بایگانی شود.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)} disabled={busy}>
              انصراف
            </Button>
            <Button
              type="button"
              variant="danger"
              disabled={busy}
              onClick={() => {
                const target = deleteTarget;
                if (!target) return;
                setDeleteTarget(null);
                void act(() => apiClient('DELETE', `/questions/${target.id}`), `پرسش «${target.title}» حذف شد.`);
              }}
            >
              <Trash2 aria-hidden className="h-4 w-4" /> حذف پرسش
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk delete */}
      <Dialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>حذف گروهی</DialogTitle>
            <DialogDescription>
              {faDigits(selected.length)} پرسش انتخاب‌شده حذف شود؟ پرسش‌هایی که در فرم‌ها استفاده شده‌اند حذف نمی‌شوند و در گزارش نتیجه نشان داده می‌شوند.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setBulkDeleteOpen(false)} disabled={busy}>
              انصراف
            </Button>
            <Button type="button" variant="danger" disabled={busy} onClick={() => void bulkDelete()}>
              <Trash2 aria-hidden className="h-4 w-4" /> حذف {faDigits(selected.length)} پرسش
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk edit */}
      <BulkEditDialog
        open={bulkEditOpen}
        onOpenChange={setBulkEditOpen}
        categories={categories}
        count={selected.length}
        busy={busy}
        onApply={bulkUpdate}
      />
    </div>
  );
}

/** Maps a table row onto the shared form's initial state. */
function toInitial(question: QuestionRow): QuestionInitial {
  return {
    id: question.id,
    stableKey: question.stableKey,
    title: question.title,
    text: question.text,
    answerType: question.answerType,
    weight: question.weight,
    categoryId: question.categoryId,
    status: question.status,
    options: question.options.map((option) => ({ label: option.label, value: option.value, score: option.score })),
  };
}

const UNCHANGED = '__unchanged__';

/**
 * Bulk metadata edit. Each control has an explicit "بدون تغییر" option so an
 * empty field can never mean "clear it" — the same rule a spreadsheet import
 * needs: a blank cell is not a value.
 */
function BulkEditDialog({
  open,
  onOpenChange,
  categories,
  count,
  busy,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: { id: number; name: string }[];
  count: number;
  busy: boolean;
  onApply: (patch: Record<string, unknown>) => Promise<void>;
}) {
  const [categoryId, setCategoryId] = useState(UNCHANGED);
  const [status, setStatus] = useState(UNCHANGED);
  const [weight, setWeight] = useState('');
  const [required, setRequired] = useState(UNCHANGED);
  const [error, setError] = useState<string | null>(null);

  function reset() {
    setCategoryId(UNCHANGED);
    setStatus(UNCHANGED);
    setWeight('');
    setRequired(UNCHANGED);
    setError(null);
  }

  function submit() {
    const patch: Record<string, unknown> = {};
    if (categoryId !== UNCHANGED) patch.categoryId = categoryId === '' ? null : Number(categoryId);
    if (status !== UNCHANGED) patch.status = status;
    if (weight.trim() !== '') {
      const value = Number(weight);
      if (!Number.isFinite(value) || value < 0 || value > 1000) {
        setError('وزن باید عددی بین ۰ و ۱۰۰۰ باشد.');
        return;
      }
      patch.weight = value;
    }
    if (required !== UNCHANGED) patch.required = required === 'yes';
    if (Object.keys(patch).length === 0) {
      setError('حداقل یک مقدار را برای تغییر انتخاب کنید.');
      return;
    }
    setError(null);
    void onApply(patch).then(() => reset());
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) reset();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>
            <span className="flex items-center gap-2">
              <Filter aria-hidden className="h-4 w-4" /> ویرایش گروهی {faDigits(count)} پرسش
            </span>
          </DialogTitle>
          <DialogDescription>فقط فیلدهایی که تغییر می‌دهید روی پرسش‌های انتخاب‌شده اعمال می‌شود. تغییر وزن، نسخه جدید می‌سازد.</DialogDescription>
        </DialogHeader>

        {error ? <Alert variant="danger">{error}</Alert> : null}

        <div className="space-y-3">
          <label className="block space-y-1.5">
            <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">دسته</span>
            <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
              <option value={UNCHANGED}>بدون تغییر</option>
              <option value="">بدون دسته</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </Select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">وضعیت</span>
            <Select value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value={UNCHANGED}>بدون تغییر</option>
              <option value="active">فعال</option>
              <option value="draft">پیش‌نویس</option>
              <option value="inactive">غیرفعال</option>
              <option value="archived">بایگانی</option>
            </Select>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">وزن</span>
              <Input dir="ltr" type="number" min={0} max={1000} step="0.01" placeholder="بدون تغییر" value={weight} onChange={(event) => setWeight(event.target.value)} />
            </label>
            <label className="block space-y-1.5">
              <span className="text-[13px] font-semibold text-slate-700 dark:text-slate-300">پاسخ الزامی</span>
              <Select value={required} onChange={(event) => setRequired(event.target.value)}>
                <option value={UNCHANGED}>بدون تغییر</option>
                <option value="yes">الزامی</option>
                <option value="no">اختیاری</option>
              </Select>
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)} disabled={busy}>
            انصراف
          </Button>
          <Button type="button" disabled={busy} onClick={submit}>
            {busy ? 'در حال اعمال…' : 'اعمال روی انتخاب‌شده‌ها'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
