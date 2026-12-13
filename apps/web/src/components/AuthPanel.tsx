'use client';

import { useState } from 'react';
import { Alert, Button } from '@/components/ui';
import { LoginForm } from '@/components/LoginForm';
import { RegisterForm } from '@/components/RegisterForm';
import { cn } from '@pe/ui';

type View = 'login' | 'register';

const COPY: Record<View, { badge: string; title: string; body: string }> = {
  login: {
    badge: 'ورود به حساب سازمانی',
    title: 'خوش آمدید',
    body: 'با ایمیل سازمانی یا شماره همراه وارد شوید — با رمز عبور یا کد یک‌بار مصرف پیامکی.',
  },
  register: {
    badge: 'درخواست حساب جدید',
    title: 'ثبت‌نام در سامانه',
    body: 'اطلاعات سازمانی خود را ثبت کنید؛ حساب پس از تأیید مدیر سامانه فعال می‌شود.',
  },
};

/**
 * The auth card: one segmented switch for ورود/ثبت‌نام and a header whose copy
 * changes with the selected view, so the panel always describes the form that
 * is actually on screen.
 */
export function AuthPanel({ initialView = 'login', initialMessage }: { initialView?: View; initialMessage?: string }) {
  const [view, setView] = useState<View>(initialView);
  const [notice, setNotice] = useState<string | null>(initialMessage ?? null);

  const copy = COPY[view];

  function switchView(next: View) {
    setView(next);
    if (next === 'login') return;
    setNotice(null);
  }

  return (
    <div className="rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-2xl shadow-slate-900/10 backdrop-blur sm:p-8 dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-slate-200/80 bg-slate-100/70 p-1 dark:border-slate-700 dark:bg-slate-800/60">
        <button
          type="button"
          onClick={() => switchView('login')}
          aria-pressed={view === 'login'}
          className={cn(
            'rounded-lg px-3 py-2 text-xs font-bold transition-all',
            view === 'login'
              ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-brand-200 dark:ring-slate-700'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
          )}
        >
          ورود
        </button>
        <button
          type="button"
          onClick={() => switchView('register')}
          aria-pressed={view === 'register'}
          className={cn(
            'rounded-lg px-3 py-2 text-xs font-bold transition-all',
            view === 'register'
              ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-brand-200 dark:ring-slate-700'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
          )}
        >
          ثبت‌نام
        </button>
      </div>

      <span className="inline-flex rounded-full bg-brand-50 px-3 py-1 text-[10px] font-bold text-brand-700 dark:bg-brand-950/50 dark:text-brand-300">
        {copy.badge}
      </span>
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-slate-950 dark:text-slate-50">{copy.title}</h1>
      <p className="mb-6 mt-1.5 text-xs leading-6 text-slate-500 dark:text-slate-400">{copy.body}</p>

      {notice ? (
        <div className="mb-4">
          <Alert variant="info">{notice}</Alert>
        </div>
      ) : null}

      {view === 'login' ? (
        <LoginForm onSwitchToRegister={() => switchView('register')} />
      ) : (
        <RegisterForm
          onBackToLogin={(message) => {
            switchView('login');
            if (message) setNotice(message);
          }}
        />
      )}

      {view === 'login' ? (
        <p className="mt-6 text-center text-[11px] leading-6 text-slate-400">
          ورود امن با نشست محافظت‌شده، محدودیت تلاش و کنترل دسترسی نقش‌محور
        </p>
      ) : (
        <div className="mt-6">
          <Button type="button" variant="ghost" size="sm" className="w-full text-xs" onClick={() => switchView('login')}>
            بازگشت به صفحه ورود
          </Button>
        </div>
      )}
    </div>
  );
}
