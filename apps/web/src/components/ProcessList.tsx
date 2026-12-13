'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Archive, GitBranch, Layers, ListChecks, MoreHorizontal, Pencil, Power, Target, Trash2, X } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/client';
import { Alert, Badge, Button, Card } from '@/components/ui';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { faDigits } from '@/lib/format';
import { MODEL_LABELS, STATUS_LABELS, sumWeights } from '@/components/processPresets';

export interface ProcessListItem {
  id: number;
  name: string;
  description: string | null;
  evaluationModel: string;
  status: string;
  version: number;
  steps: { id: number; name: string; order: number }[];
  dimensions: { id: number; name: string; weight: string }[];
  _count: { cycles: number };
}

/**
 * Process cards with inline edit/delete.
 *
 * Lifecycle actions live on the card so an operator never has to open a
 * process to archive or delete it; the destructive confirm reports *why* it is
 * unavailable (cycles attached) instead of presenting a dead button.
 */
export function ProcessList({ items, canManage }: { items: ProcessListItem[]; canManage: boolean }) {
  const router = useRouter();
  const [note, setNote] = useState<{ type: 'success' | 'danger' | 'warning'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProcessListItem | null>(null);

  async function act(fn: () => Promise<unknown>, ok: string) {
    setBusy(true);
    setNote(null);
    try {
      await fn();
      setNote({ type: 'success', text: ok });
      router.refresh();
    } catch (err) {
      setNote({ type: 'danger', text: err instanceof ApiClientError ? err.message : 'خطا در انجام عملیات.' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(target: ProcessListItem) {
    setDeleteTarget(null);
    await act(async () => {
      await apiClient('DELETE', `/processes/${target.id}`);
    }, `فرایند «${target.name}» حذف شد.`);
  }

  return (
    <div className="space-y-4">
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

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {items.map((process) => {
          const total = sumWeights(process.dimensions);
          return (
            <Card key={process.id} className="flex flex-col">
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 dark:border-slate-800">
                <div className="min-w-0">
                  <Link href={`/admin/processes/${process.id}`} className="block truncate font-semibold text-slate-900 hover:underline dark:text-slate-100">
                    {process.name}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500">{MODEL_LABELS[process.evaluationModel] ?? process.evaluationModel}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Badge tone={process.status === 'active' ? 'success' : process.status === 'archived' ? 'muted' : 'warning'}>
                    {STATUS_LABELS[process.status] ?? process.status}
                  </Badge>
                  {canManage ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label={`عملیات ${process.name}`} disabled={busy}>
                          <MoreHorizontal aria-hidden className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="w-52">
                        <DropdownMenuItem asChild>
                          <Link href={`/admin/processes/${process.id}`} className="flex items-center gap-2">
                            <Pencil aria-hidden className="h-4 w-4" /> ویرایش فرایند
                          </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={busy || process.status === 'active'}
                          onSelect={() => void act(() => apiClient('PATCH', `/processes/${process.id}`, { status: 'active' }), 'فرایند فعال شد.')}
                        >
                          <Power aria-hidden className="h-4 w-4" /> فعال‌سازی
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={busy || process.status === 'archived'}
                          onSelect={() => void act(() => apiClient('POST', `/processes/${process.id}/archive`), 'فرایند بایگانی شد.')}
                        >
                          <Archive aria-hidden className="h-4 w-4" /> بایگانی
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem destructive onSelect={() => setDeleteTarget(process)}>
                          <Trash2 aria-hidden className="h-4 w-4" /> حذف
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </div>
              </div>

              <div className="flex-1 space-y-3 px-5 py-4">
                {process.description ? <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{process.description}</p> : null}

                <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <li className="flex items-center gap-2">
                    <ListChecks aria-hidden className="h-3.5 w-3.5 text-slate-400" /> {faDigits(process.steps.length)} مرحله
                  </li>
                  <li className="flex items-center gap-2">
                    <Layers aria-hidden className="h-3.5 w-3.5 text-slate-400" /> {faDigits(process.dimensions.length)} بعد
                    {process.dimensions.length > 0 ? <Badge tone={total === 100 ? 'success' : 'warning'}>وزن {faDigits(total)}٪</Badge> : null}
                  </li>
                  <li className="flex items-center gap-2">
                    <GitBranch aria-hidden className="h-3.5 w-3.5 text-slate-400" /> {faDigits(process._count.cycles)} دوره ارزیابی
                  </li>
                </ul>

                {process.steps.length > 0 ? (
                  <p className="text-xs text-slate-400">
                    {process.steps
                      .slice(0, 4)
                      .map((step, index) => `${faDigits(index + 1)}. ${step.name}`)
                      .join(' • ')}
                    {process.steps.length > 4 ? ' …' : ''}
                  </p>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-sm dark:border-slate-800">
                <Link href={`/admin/processes/${process.id}`} className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline dark:text-brand-300">
                  <Target aria-hidden className="h-4 w-4" /> {canManage ? 'مدیریت و ویرایش' : 'مشاهده جزئیات'}
                </Link>
                <span className="text-xs text-slate-400">نسخه {faDigits(process.version)}</span>
              </div>
            </Card>
          );
        })}
      </div>

      <Dialog open={deleteTarget !== null} onOpenChange={(open) => (!open ? setDeleteTarget(null) : undefined)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>حذف فرایند «{deleteTarget?.name ?? ''}»</DialogTitle>
            <DialogDescription>
              {deleteTarget && deleteTarget._count.cycles > 0
                ? 'این فرایند در دوره‌های ارزیابی استفاده شده است؛ حذف آن تاریخچه دوره‌ها را ناقص می‌کند. به‌جای حذف، آن را بایگانی کنید.'
                : 'همه مراحل و ابعاد این فرایند حذف می‌شود و این کار برگشت‌پذیر نیست.'}
            </DialogDescription>
          </DialogHeader>
          {deleteTarget && deleteTarget._count.cycles > 0 ? (
            <Alert variant="warning">
              {faDigits(deleteTarget._count.cycles)} دوره ارزیابی به این فرایند متصل است. بایگانی، فرایند را از فهرست فعال خارج می‌کند و دوره‌ها دست‌نخورده می‌مانند.
            </Alert>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setDeleteTarget(null)} disabled={busy}>
              انصراف
            </Button>
            {deleteTarget && deleteTarget._count.cycles > 0 ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() => {
                  const target = deleteTarget;
                  setDeleteTarget(null);
                  void act(() => apiClient('POST', `/processes/${target.id}/archive`), 'فرایند بایگانی شد.');
                }}
              >
                <Archive aria-hidden className="h-4 w-4" /> بایگانی به‌جای حذف
              </Button>
            ) : (
              <Button type="button" variant="danger" disabled={busy} onClick={() => (deleteTarget ? void remove(deleteTarget) : undefined)}>
                <Trash2 aria-hidden className="h-4 w-4" /> حذف فرایند
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
