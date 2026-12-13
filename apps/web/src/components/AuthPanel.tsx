'use client';

import { Alert } from '@/components/ui';
import { LoginForm } from '@/components/LoginForm';

/**
 * Login card.
 *
 * Sign-up deliberately does not live here: the auth screen only does one job,
 * so the operator never has to read past a registration form to sign in.
 * Registration has its own page at /register.
 */
export function AuthPanel({ initialMessage }: { initialMessage?: string }) {
  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-2xl shadow-slate-900/10 backdrop-blur sm:p-8 dark:border-slate-800 dark:bg-slate-900/95">
      <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[10px] font-bold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300">
        ورود به حساب سازمانی
      </span>
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-slate-50">خوش آمدید</h1>
      <p className="mb-6 mt-1.5 text-xs leading-6 text-slate-500 dark:text-slate-400">
        با ایمیل سازمانی یا شماره همراه وارد شوید — با رمز عبور یا کد یک‌بار مصرف پیامکی.
      </p>

      {initialMessage ? (
        <div className="mb-4">
          <Alert variant="info">{initialMessage}</Alert>
        </div>
      ) : null}

      <LoginForm />

      <p className="mt-6 text-center text-[11px] leading-6 text-slate-400">
        ورود امن با نشست محافظت‌شده، محدودیت تلاش و کنترل دسترسی نقش‌محور
      </p>
    </div>
  );
}
