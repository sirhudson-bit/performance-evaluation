import Link from 'next/link';
import { BarChart3, Gauge, ShieldCheck, Smartphone, Sparkles, Users2 } from 'lucide-react';

const FEATURES = [
  { icon: ShieldCheck, title: 'دسترسی نقش‌محور', body: 'هر کاربر فقط بخش‌ها و داده‌های مجاز خود را می‌بیند.' },
  { icon: BarChart3, title: 'امتیازدهی شفاف', body: 'محاسبه وزن‌دار و قابل بازتولید با گزارش تفکیکی.' },
  { icon: Users2, title: 'گردش‌کار سازمانی', body: 'خودارزیابی، مدیر، منابع انسانی و انتشار نتیجه.' },
  { icon: Smartphone, title: 'ورود با کد پیامکی', body: 'کد یک‌بار مصرف روی شماره همراه ثبت‌شده شما.' },
];

/**
 * Two-pane auth shell: a brand panel that explains the product on wide screens
 * and the form card on the other side. `children` is the AuthPanel, so /login
 * and /register share exactly one background and one layout.
 */
export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative min-h-screen overflow-x-clip bg-canvas dark:bg-slate-950">
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.55] [background-image:linear-gradient(to_right,rgb(148_163_184/0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgb(148_163_184/0.12)_1px,transparent_1px)] [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      <div aria-hidden className="pointer-events-none absolute -right-32 -top-40 h-[34rem] w-[34rem] rounded-full bg-brand-400/20 blur-3xl dark:bg-brand-500/10" />
      <div aria-hidden className="pointer-events-none absolute -bottom-48 -left-32 h-[30rem] w-[30rem] rounded-full bg-sky-300/25 blur-3xl dark:bg-sky-500/5" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-4 py-10 lg:grid-cols-[1.02fr_0.98fr] lg:px-8">
        <section className="order-2 hidden lg:order-1 lg:block">
          <Link href="/" className="inline-flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-sky-400 text-white shadow-xl shadow-brand-500/25">
              <Gauge aria-hidden className="h-6 w-6" />
            </span>
            <span>
              <span className="block text-sm font-extrabold text-slate-900 dark:text-slate-100">سامانه ارزیابی عملکرد</span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">نامیرا همراه پارس</span>
            </span>
          </Link>

          <h2 className="mt-12 max-w-lg text-4xl font-black leading-[1.4] tracking-tight text-slate-950 dark:text-slate-50">
            ارزیابی عملکرد،
            <span className="mt-1 block bg-gradient-to-l from-brand-600 to-sky-500 bg-clip-text text-transparent">شفاف و قابل اعتماد.</span>
          </h2>
          <p className="mt-5 max-w-lg text-sm leading-8 text-slate-600 dark:text-slate-300">
            دوره‌های ارزیابی، پرسش‌های وزن‌دار، گردش‌کار تأیید و گزارش‌های مدیریتی — یک سامانه یکپارچه، فارسی و راست‌به‌چپ.
          </p>

          <div className="mt-10 grid max-w-xl gap-3 sm:grid-cols-2">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div key={feature.title} className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 shadow-sm backdrop-blur dark:border-slate-800 dark:bg-slate-900/60">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300">
                    <Icon aria-hidden className="h-4 w-4" />
                  </span>
                  <p className="mt-3 text-xs font-bold text-slate-900 dark:text-slate-100">{feature.title}</p>
                  <p className="mt-1 text-[11px] leading-6 text-slate-500 dark:text-slate-400">{feature.body}</p>
                </div>
              );
            })}
          </div>

          <p className="mt-8 flex items-center gap-2 text-[11px] text-slate-400">
            <Sparkles aria-hidden className="h-3.5 w-3.5" />
            ورود امن، نشست محافظت‌شده و کنترل دسترسی مبتنی بر مجوز
          </p>
        </section>

        <section className="order-1 w-full max-w-md justify-self-center lg:order-2">
          <Link href="/" className="mb-6 flex items-center justify-center gap-2.5 lg:hidden">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-sky-400 text-white shadow-lg shadow-brand-500/25">
              <Gauge aria-hidden className="h-5 w-5" />
            </span>
            <span className="text-sm font-extrabold text-slate-900 dark:text-slate-100">سامانه ارزیابی عملکرد</span>
          </Link>

          {children}

          <p className="mt-5 text-center text-xs leading-6 text-slate-500 dark:text-slate-400">
            با ورود،{' '}
            <Link href="/terms" className="font-medium text-brand-700 underline underline-offset-4 hover:text-brand-800 dark:text-brand-300">
              شرایط استفاده
            </Link>{' '}
            و{' '}
            <Link href="/privacy" className="font-medium text-brand-700 underline underline-offset-4 hover:text-brand-800 dark:text-brand-300">
              سیاست حریم خصوصی
            </Link>{' '}
            را می‌پذیرید.
          </p>
        </section>
      </div>
    </main>
  );
}
