'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AtSign, BadgeCheck, Check, Loader2, LockKeyhole, Mail, ShieldCheck, Smartphone } from 'lucide-react';
import { apiClient, ApiClientError } from '@/lib/client';
import { Button, Field, Input, Alert } from '@/components/ui';
import { PasswordInput } from '@/components/PasswordInput';
import { faDigits } from '@/lib/format';
import { normalizeMobile } from '@pe/validation';
import { cn } from '@pe/ui';

type Mode = 'password' | 'otp';
type FieldState = 'idle' | 'valid' | 'invalid';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_LENGTH = 6;

/** mm:ss with Persian digits, e.g. ۰۱:۰۰. */
function countdownLabel(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mm = String(Math.floor(safe / 60)).padStart(2, '0');
  const ss = String(safe % 60).padStart(2, '0');
  return faDigits(`${mm}:${ss}`);
}

/** ۰۹۱۲۱۲۳۴۵۶۷ → ۰۹۱۲•••۴۵۶۷ so the screen never prints a full number. */
function maskPhone(phone: string): string {
  const digits = normalizeMobile(phone);
  if (!/^09\d{9}$/.test(digits)) return faDigits(phone);
  return faDigits(`${digits.slice(0, 4)}•••${digits.slice(7)}`);
}

/**
 * Border/ring colour *is* the state: neutral while empty, emerald once the
 * value can be submitted, rose after the field has been left invalid. The form
 * therefore reads differently as the operator types instead of only after a
 * failed round-trip.
 */
function stateRing(state: FieldState): string {
  if (state === 'valid') return 'border-emerald-400 focus:border-emerald-500 focus:ring-emerald-500/15 dark:border-emerald-600';
  if (state === 'invalid') return 'border-rose-300 focus:border-rose-500 focus:ring-rose-500/15 dark:border-rose-700';
  return '';
}

function StateIcon({ state }: { state: FieldState }) {
  if (state === 'idle') return null;
  return state === 'valid' ? (
    <Check aria-hidden className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
  ) : (
    <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-rose-500" />
  );
}

export function LoginForm({ initialMode = 'password', onSwitchToRegister }: { initialMode?: Mode; onSwitchToRegister?: () => void }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [touched, setTouched] = useState(false);

  const boxRefs = useRef<(HTMLInputElement | null)[]>([]);
  const autoSubmitted = useRef(false);

  /**
   * The identifier field is dual-purpose: an email opens the password flow, a
   * mobile opens the SMS-code flow. Detection drives the icon, the hint and the
   * placeholder, so the operator never has to pick a "type" first.
   */
  const identifierKind = useMemo<'email' | 'phone' | 'unknown'>(() => {
    const value = identifier.trim();
    if (!value) return 'unknown';
    if (value.includes('@')) return EMAIL_RE.test(value) ? 'email' : 'unknown';
    return /^09\d{9}$/.test(normalizeMobile(value)) ? 'phone' : 'unknown';
  }, [identifier]);

  const identifierState: FieldState = !identifier.trim() ? 'idle' : identifierKind === 'unknown' ? (touched ? 'invalid' : 'idle') : 'valid';
  const passwordState: FieldState = password.length === 0 ? 'idle' : password.length >= 8 ? 'valid' : touched ? 'invalid' : 'idle';
  const phone = normalizeMobile(identifier);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (codeSent) boxRefs.current[0]?.focus();
  }, [codeSent]);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setInfo(null);
    setCode('');
    setCodeSent(false);
    setCooldown(0);
    setTouched(false);
  }

  async function requestCode(): Promise<void> {
    setError(null);
    setInfo(null);
    if (identifierKind !== 'phone') {
      setTouched(true);
      setError('برای ورود با کد یک‌بار مصرف، شماره همراه را وارد کنید (نمونه: ۰۹۱۲۱۲۳۴۵۶۷).');
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient<{ message: string; expiresIn: number }>('POST', '/auth/otp/request', { phone });
      setCodeSent(true);
      setCooldown(60);
      autoSubmitted.current = false;
      setCode('');
      setInfo(`${res.message} کد تا ${faDigits(Math.round(res.expiresIn / 60))} دقیقه معتبر است.`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'ارسال کد ورود ممکن نشد.');
    } finally {
      setLoading(false);
    }
  }

  const verifyCode = useCallback(
    async (value: string) => {
      setLoading(true);
      setError(null);
      try {
        await apiClient('POST', '/auth/otp/verify', { phone, code: value });
        router.push('/dashboard');
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : 'کد وارد‌شده معتبر نیست.');
        setCode('');
        autoSubmitted.current = false;
        boxRefs.current[0]?.focus();
      } finally {
        setLoading(false);
      }
    },
    [phone, router],
  );

  // A filled six-digit code submits itself: on a phone the operator copies the
  // SMS and never reaches for a button.
  useEffect(() => {
    if (code.length === OTP_LENGTH && !loading && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void verifyCode(code);
    }
  }, [code, loading, verifyCode]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setTouched(true);

    if (mode === 'password') {
      if (identifierKind === 'unknown') {
        setError('ایمیل یا شماره همراه معتبر وارد کنید.');
        return;
      }
      setLoading(true);
      try {
        await apiClient('POST', '/auth/login', { identifier: identifier.trim(), password });
        router.push('/dashboard');
        router.refresh();
      } catch (err) {
        setError(err instanceof ApiClientError ? err.message : 'خطا در ورود.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!codeSent) {
      await requestCode();
      return;
    }
    if (code.length !== OTP_LENGTH) return;
    await verifyCode(code);
  }

  function handleCodeInput(index: number, raw: string) {
    const digits = raw.replace(/\D/g, '');
    if (!digits) {
      setCode((prev) => prev.slice(0, index) + prev.slice(index + 1));
      return;
    }
    // Paste of the whole SMS code fills every box in one go.
    const next = (code.slice(0, index) + digits + code.slice(index + digits.length)).slice(0, OTP_LENGTH);
    setCode(next);
    const focusAt = Math.min(next.length, OTP_LENGTH - 1);
    boxRefs.current[focusAt]?.focus();
  }

  function handleCodeKey(event: React.KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key === 'Backspace' && !code[index] && index > 0) {
      boxRefs.current[index - 1]?.focus();
    }
    if (event.key === 'ArrowLeft' && index > 0) boxRefs.current[index - 1]?.focus();
    if (event.key === 'ArrowRight' && index < OTP_LENGTH - 1) boxRefs.current[index + 1]?.focus();
  }

  const tabClass = (active: boolean) =>
    cn(
      'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-all',
      active
        ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:text-brand-200 dark:ring-slate-700'
        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
    );

  const canSubmitPassword = identifierKind !== 'unknown' && password.length > 0 && !loading;
  const canRequestCode = identifierKind === 'phone' && !loading;

  return (
    <div className="space-y-5">
      <div
        role="tablist"
        aria-label="روش ورود"
        className="flex gap-1 rounded-xl border border-slate-200/80 bg-slate-100/70 p-1 dark:border-slate-700 dark:bg-slate-800/60"
      >
        <button type="button" role="tab" aria-selected={mode === 'password'} className={tabClass(mode === 'password')} onClick={() => switchMode('password')}>
          <LockKeyhole aria-hidden className="h-3.5 w-3.5" />
          رمز عبور
        </button>
        <button type="button" role="tab" aria-selected={mode === 'otp'} className={tabClass(mode === 'otp')} onClick={() => switchMode('otp')}>
          <Smartphone aria-hidden className="h-3.5 w-3.5" />
          کد یک‌بار مصرف
        </button>
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error ? <Alert variant="danger">{error}</Alert> : null}
        {info ? <Alert variant="info">{info}</Alert> : null}

        <Field
          label={identifierKind === 'phone' ? 'شماره همراه' : 'ایمیل یا شماره همراه'}
          htmlFor="login-identifier"
          required
          hint={
            mode === 'otp'
              ? 'کد یک‌بار مصرف به همین شماره پیامک می‌شود.'
              : identifierKind === 'phone'
                ? 'با شماره همراه هم می‌توانید وارد شوید.'
                : 'با ایمیل سازمانی یا شماره همراه ثبت‌شده وارد شوید.'
          }
          error={identifierState === 'invalid' ? 'قالب ایمیل یا شماره همراه درست نیست.' : undefined}
        >
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
              {identifierKind === 'phone' ? (
                <Smartphone aria-hidden className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              ) : identifierKind === 'email' ? (
                <AtSign aria-hidden className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <Mail aria-hidden className="h-4 w-4 text-slate-400" />
              )}
            </span>
            <Input
              id="login-identifier"
              dir="ltr"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              onBlur={() => setTouched(true)}
              autoComplete={identifierKind === 'phone' ? 'tel' : 'username'}
              inputMode={identifierKind === 'phone' ? 'tel' : 'text'}
              placeholder="name@company.com یا 09121234567"
              className={cn('ps-10 pe-8 text-left', stateRing(identifierState))}
              required
              disabled={mode === 'otp' && codeSent}
            />
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center">
              <StateIcon state={identifierState} />
            </span>
          </div>
        </Field>

        {mode === 'password' ? (
          <>
            <Field label="رمز عبور" htmlFor="password" required>
              <PasswordInput
                id="password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  setTouched(true);
                }}
                autoComplete="current-password"
                placeholder="••••••••"
                className={stateRing(passwordState)}
                required
              />
            </Field>
            <Button type="submit" size="lg" disabled={!canSubmitPassword} className="w-full">
              {loading ? (
                <>
                  <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> در حال ورود…
                </>
              ) : (
                <>
                  <ShieldCheck aria-hidden className="h-4 w-4" /> ورود به حساب
                </>
              )}
            </Button>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <a href="/forgot-password" className="font-semibold text-brand-700 hover:underline dark:text-brand-300">
                رمز عبور را فراموش کرده‌اید؟
              </a>
              <button type="button" className="hover:underline" onClick={() => switchMode('otp')}>
                ورود با کد پیامکی
              </button>
            </div>
          </>
        ) : codeSent ? (
          <>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-center dark:border-emerald-900 dark:bg-emerald-950/30">
              <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                <BadgeCheck aria-hidden className="h-4 w-4" /> کد به {maskPhone(phone)} پیامک شد
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="otp-0" className="block text-[13px] font-semibold text-slate-700 dark:text-slate-300">
                کد شش‌رقمی
              </label>
              <div dir="ltr" className="flex justify-center gap-2">
                {Array.from({ length: OTP_LENGTH }).map((_, index) => (
                  <input
                    key={index}
                    id={`otp-${index}`}
                    ref={(node) => {
                      boxRefs.current[index] = node;
                    }}
                    value={code[index] ?? ''}
                    onChange={(event) => handleCodeInput(index, event.target.value)}
                    onKeyDown={(event) => handleCodeKey(event, index)}
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    maxLength={OTP_LENGTH}
                    aria-label={`رقم ${faDigits(index + 1)} کد`}
                    disabled={loading}
                    className={cn(
                      'h-12 w-11 rounded-xl border bg-white text-center text-lg font-bold text-slate-900 shadow-sm outline-none transition',
                      'focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 dark:bg-slate-800 dark:text-slate-100',
                      code[index] ? 'border-brand-400 bg-brand-50/40 dark:border-brand-600' : 'border-slate-200 dark:border-slate-700',
                    )}
                  />
                ))}
              </div>
            </div>

            <Button type="submit" size="lg" disabled={loading || code.length !== OTP_LENGTH} className="w-full">
              {loading ? (
                <>
                  <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> در حال بررسی…
                </>
              ) : (
                'ورود با کد'
              )}
            </Button>

            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              {cooldown > 0 ? (
                <span className="tabular-nums" aria-live="polite">
                  ارسال دوباره در {countdownLabel(cooldown)}
                </span>
              ) : (
                <button type="button" className="font-semibold text-brand-700 hover:underline dark:text-brand-300" onClick={() => void requestCode()} disabled={loading}>
                  ارسال دوباره کد
                </button>
              )}
              <button
                type="button"
                className="hover:underline"
                onClick={() => {
                  setCodeSent(false);
                  setCode('');
                  setInfo(null);
                  setError(null);
                  autoSubmitted.current = false;
                }}
                disabled={loading}
              >
                تغییر شماره همراه
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-[11px] leading-6 text-slate-600 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300">
              کد یک‌بار مصرف به شماره همراهی که در پروفایل شما ثبت شده پیامک می‌شود. اگر شماره‌ای ثبت نکرده‌اید، با رمز عبور وارد شوید یا با مدیر سامانه تماس بگیرید.
            </p>
            <Button type="submit" size="lg" disabled={!canRequestCode} className="w-full">
              {loading ? (
                <>
                  <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> در حال ارسال…
                </>
              ) : (
                <>
                  <Smartphone aria-hidden className="h-4 w-4" /> ارسال کد به این شماره
                </>
              )}
            </Button>
            <p className="text-center text-xs text-slate-500">
              ورود با رمز عبور را ترجیح می‌دهید؟{' '}
              <button type="button" className="font-semibold text-brand-700 hover:underline dark:text-brand-300" onClick={() => switchMode('password')}>
                بازگشت
              </button>
            </p>
          </>
        )}
      </form>

      {onSwitchToRegister ? (
        <p className="border-t border-slate-100 pt-4 text-center text-xs text-slate-500 dark:border-slate-800">
          حساب کاربری ندارید؟{' '}
          <button type="button" className="font-bold text-brand-700 hover:underline dark:text-brand-300" onClick={onSwitchToRegister}>
            ثبت‌نام کنید
          </button>
        </p>
      ) : null}
    </div>
  );
}
