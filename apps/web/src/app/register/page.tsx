import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/api';
import { AuthShell } from '@/components/AuthShell';
import { RegisterForm } from '@/components/RegisterForm';

export const metadata = { title: 'ثبت‌نام | سامانه ارزیابی عملکرد' };

/** Standalone sign-up page. It is not linked from the login screen. */
export default async function RegisterPage() {
  const user = await getSession();
  if (user) redirect('/dashboard');

  return (
    <AuthShell>
      <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-2xl shadow-slate-900/10 backdrop-blur sm:p-8 dark:border-slate-800 dark:bg-slate-900/95">
        <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[10px] font-bold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300">
          درخواست حساب جدید
        </span>
        <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-slate-50">ثبت‌نام در سامانه</h1>
        <p className="mb-6 mt-1.5 text-xs leading-6 text-slate-500 dark:text-slate-400">
          اطلاعات خود را ثبت کنید؛ حساب پس از تأیید مدیر سامانه فعال می‌شود.
        </p>

        <RegisterForm />

        <p className="mt-6 border-t border-slate-100 pt-4 text-center text-xs text-slate-500 dark:border-slate-800">
          حساب دارید؟{' '}
          <Link href="/login" className="font-bold text-brand-700 hover:underline dark:text-brand-300">
            ورود به سامانه
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}
