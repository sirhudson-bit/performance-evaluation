'use client';

import { useMemo, useState } from 'react';
import { AtSign, BadgeCheck, Check, Loader2, Smartphone, UserRound } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/client';
import { Button, Field, Input, Alert } from '@/components/ui';
import { PasswordInput } from '@/components/PasswordInput';
import { registerSchema, normalizeMobile } from '@pe/validation';
import { cn } from '@pe/ui';

type FieldKey = 'name' | 'email' | 'phone' | 'password';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** 0–4 score; the meter turns green only once the policy is satisfied. */
function passwordStrength(value: string): { score: number; label: string; bar: string; text: string } {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/\p{L}/u.test(value)) score += 1;
  if (/\p{Nd}/u.test(value)) score += 1;
  if (value.length >= 12 || /[^\p{L}\p{Nd}]/u.test(value)) score += 1;
  if (!value) return { score: 0, label: '—', bar: 'bg-slate-200 dark:bg-slate-700', text: 'text-slate-400' };
  if (score <= 1) return { score, label: 'ضعیف', bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400' };
  if (score === 2) return { score, label: 'متوسط', bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' };
  if (score === 3) return { score, label: 'خوب', bar: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400' };
  return { score, label: 'قوی', bar: 'bg-emerald-600', text: 'text-emerald-700 dark:text-emerald-300' };
}

export function RegisterForm({ onBackToLogin }: { onBackToLogin?: (message?: string) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [touched, setTouched] = useState<Record<FieldKey | 'confirm', boolean>>({ name: false, email: false, phone: false, password: false, confirm: false });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ message: string; email: string } | null>(null);

  const parsed = useMemo(() => registerSchema.safeParse({ name, email, phone, password }), [name, email, phone, password]);
  const strength = passwordStrength(password);
  const policyMet = parsed.success;
  const matches = password.length > 0 && password === confirm;
  const formValid = policyMet && matches && accepted;

  const nameValid = name.trim().length >= 3;
  const emailValid = EMAIL_RE.test(email.trim());
  const phoneValid = /^09\d{9}$/.test(normalizeMobile(phone));
  const passwordValid = password.length >= 8 && /\p{L}/u.test(password) && /\p{Nd}/u.test(password);

  function fieldError(key: FieldKey): string | undefined {
    if (!touched[key]) return undefined;
    if (key === 'name' && !nameValid) return 'نام باید حداقل ۳ نویسه باشد.';
    if (key === 'email' && !emailValid) return 'ایمیل معتبر نیست.';
    if (key === 'phone' && !phoneValid) return 'شماره همراه معتبر نیست؛ نمونه: ۰۹۱۲۱۲۳۴۵۶۷';
    if (key === 'password' && !passwordValid) return 'حداقل ۸ نویسه، شامل حرف و رقم.';
    return undefined;
  }

  const ring = (key: FieldKey, extraValid = true): string => {
    const invalid = Boolean(fieldError(key));
    if (invalid) return 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-700';
    if (touched[key] && extraValid) return 'border-emerald-400 focus:border-emerald-500 focus:ring-emerald-500/15 dark:border-emerald-600';
    return '';
  };

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setTouched({ name: true, email: true, phone: true, password: true, confirm: true });
    if (!formValid) return;
    setLoading(true);
    try {
      const res = await apiClient<{ message: string; status: string }>('POST', '/auth/register', { name, email, phone, password });
      setDone({ message: res.message, email });
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'ثبت‌نام ممکن نشد. کمی بعد دوباره تلاش کنید.');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-5 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-950/30">
          <BadgeCheck aria-hidden className="h-8 w-8" />
        </span>
        <div className="space-y-2">
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-slate-50">درخواست شما ثبت شد</h2>
          <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">{done.message}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-right text-xs leading-6 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
          <p>
            ایمیل ثبت‌شده: <span dir="ltr" className="font-semibold">{done.email}</span>
          </p>
          <p>پس از تأیید مدیر، با همان ایمیل یا شماره همراه و رمز عبوری که انتخاب کردید وارد شوید.</p>
        </div>
        <Button type="button" size="lg" variant="secondary" className="w-full" onClick={() => onBackToLogin?.('حساب شما در انتظار تأیید است. پس از تأیید می‌توانید وارد شوید.')}>
          بازگشت به صفحه ورود
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error ? <Alert variant="danger">{error}</Alert> : null}

      <Field
        label="نام و نام خانوادگی"
        htmlFor="reg-name"
        required
        error={fieldError('name')}
        hint="همان‌طور که در سازمان شناخته می‌شوید."
      >
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
            <UserRound aria-hidden className="h-4 w-4 text-slate-400" />
          </span>
          <Input
            id="reg-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onBlur={() => setTouched((t) => ({ ...t, name: true }))}
            autoComplete="name"
            placeholder="مثلاً سارا احمدی"
            className={cn('pe-9', ring('name', nameValid))}
            required
          />
          {touched.name && nameValid ? <Check aria-hidden className="absolute inset-y-0 left-3 my-auto h-4 w-4 text-emerald-600 dark:text-emerald-400" /> : null}
        </div>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="ایمیل سازمانی" htmlFor="reg-email" required error={fieldError('email')}>
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
              <AtSign aria-hidden className="h-4 w-4 text-slate-400" />
            </span>
            <Input
              id="reg-email"
              type="email"
              dir="ltr"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, email: true }))}
              autoComplete="email"
              placeholder="name@company.com"
              className={cn('pe-9 text-left', ring('email', emailValid))}
              required
            />
          </div>
        </Field>

        <Field label="شماره همراه" htmlFor="reg-phone" required error={fieldError('phone')} hint="کد ورود یک‌بار مصرف به همین شماره پیامک می‌شود.">
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
              <Smartphone aria-hidden className="h-4 w-4 text-slate-400" />
            </span>
            <Input
              id="reg-phone"
              type="tel"
              dir="ltr"
              inputMode="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onBlur={() => setTouched((t) => ({ ...t, phone: true }))}
              autoComplete="tel"
              placeholder="09121234567"
              className={cn('pe-9 text-left', ring('phone', phoneValid))}
              required
            />
          </div>
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="رمز عبور" htmlFor="reg-password" required error={fieldError('password')}>
          <PasswordInput
            id="reg-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setTouched((t) => ({ ...t, password: true }));
            }}
            autoComplete="new-password"
            placeholder="••••••••"
            className={ring('password', passwordValid)}
            required
          />
        </Field>
        <Field label="تکرار رمز عبور" htmlFor="reg-confirm" required error={touched.confirm && confirm.length > 0 && !matches ? 'رمزها یکسان نیستند.' : undefined}>
          <PasswordInput
            id="reg-confirm"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setTouched((t) => ({ ...t, confirm: true }));
            }}
            autoComplete="new-password"
            placeholder="••••••••"
            className={confirm.length > 0 ? (matches ? 'border-emerald-400 focus:border-emerald-500 dark:border-emerald-600' : 'border-rose-300 focus:border-rose-500 dark:border-rose-700') : ''}
            required
          />
        </Field>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400">قدرت رمز عبور</span>
          <span className={cn('font-bold', strength.text)}>{strength.label}</span>
        </div>
        <div className="flex gap-1" aria-hidden>
          {[1, 2, 3, 4].map((step) => (
            <span
              key={step}
              className={cn('h-1.5 flex-1 rounded-full transition-colors', strength.score >= step ? strength.bar : 'bg-slate-200 dark:bg-slate-700')}
            />
          ))}
        </div>
        <p className="text-[11px] leading-5 text-slate-500 dark:text-slate-400">حداقل ۸ نویسه، شامل حرف و رقم. نویسه ویژه یا طول بیشتر، رمز را قوی‌تر می‌کند.</p>
      </div>

      <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5 text-[11px] leading-6 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
        <input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1" required />
        <span>
          <a href="/terms" className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
            شرایط استفاده
          </a>{' '}
          و{' '}
          <a href="/privacy" className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
            سیاست حریم خصوصی
          </a>{' '}
          را می‌پذیرم.
        </span>
      </label>

      <Button type="submit" size="lg" disabled={loading || !formValid} className="w-full">
        {loading ? (
          <>
            <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> در حال ارسال…
          </>
        ) : (
          'ارسال درخواست ثبت‌نام'
        )}
      </Button>

      <p className="text-center text-[11px] leading-6 text-slate-500 dark:text-slate-400">
        حساب شما پس از تأیید مدیر سامانه فعال می‌شود؛ تا آن زمان امکان ورود وجود ندارد.
      </p>

      {onBackToLogin ? (
        <p className="border-t border-slate-100 pt-4 text-center text-xs text-slate-500 dark:border-slate-800">
          قبلاً ثبت‌نام کرده‌اید؟{' '}
          <button type="button" className="font-bold text-brand-700 hover:underline dark:text-brand-300" onClick={() => onBackToLogin()}>
            ورود به حساب
          </button>
        </p>
      ) : null}
    </form>
  );
}
