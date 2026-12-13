import { Plus } from 'lucide-react';
import { apiData, getSession, hasPermission } from '@/lib/api';
import { PageHeader, Card, EmptyState, Alert, LinkButton, KpiTile } from '@/components/ui';
import { ProcessList, type ProcessListItem } from '@/components/ProcessList';
import { faDigits } from '@/lib/format';

export default async function AdminProcessesPage() {
  const user = await getSession();
  const canManage = hasPermission(user, 'processes.manage');
  const data = await apiData<{ items: ProcessListItem[] }>('/processes');
  const items = data?.items ?? [];

  const active = items.filter((process) => process.status === 'active').length;
  const drafts = items.filter((process) => process.status === 'draft').length;
  const cycles = items.reduce((total, process) => total + process._count.cycles, 0);

  return (
    <>
      <PageHeader
        title="فرایندهای مدیریت عملکرد"
        description="هر فرایند از چند مرحله با مسئول و مهلت، و چند بعد امتیازدهی ساخته می‌شود. ویرایش، بایگانی و حذف از همین فهرست در دسترس است."
        actions={
          canManage ? (
            <LinkButton href="/admin/processes/new">
              <Plus aria-hidden className="h-4 w-4" /> فرایند جدید
            </LinkButton>
          ) : undefined
        }
      />

      {!canManage ? (
        <div className="mb-6">
          <Alert variant="info">برای ایجاد، ویرایش یا حذف فرایند به دسترسی مدیریتی نیاز دارید؛ نسخه فعلی فقط قابل مشاهده است.</Alert>
        </div>
      ) : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiTile label="کل فرایندها" value={faDigits(items.length)} />
        <KpiTile label="فعال" value={faDigits(active)} tone="success" />
        <KpiTile label="پیش‌نویس" value={faDigits(drafts)} tone="warning" />
        <KpiTile label="دوره‌های متصل" value={faDigits(cycles)} tone="info" />
      </div>

      {items.length === 0 ? (
        <Card>
          <EmptyState
            title="فرایندی ثبت نشده است"
            description="با «فرایند جدید» یک الگوی آماده انتخاب کنید یا از صفر مراحل و ابعاد را بسازید."
            action={canManage ? <LinkButton href="/admin/processes/new"><Plus aria-hidden className="h-4 w-4" /> ساخت اولین فرایند</LinkButton> : undefined}
          />
        </Card>
      ) : (
        <ProcessList items={items} canManage={canManage} />
      )}
    </>
  );
}
