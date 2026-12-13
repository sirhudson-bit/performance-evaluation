import { redirect } from 'next/navigation';
import { getSession } from '@/lib/api';
import { AuthShell } from '@/components/AuthShell';
import { AuthPanel } from '@/components/AuthPanel';

export const metadata = { title: 'ورود | سامانه ارزیابی عملکرد' };

/** Auth entry point. `?view=register` deep-links the sign-up half of the same card. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const user = await getSession();
  if (user) redirect('/dashboard');

  const sp = await searchParams;
  return (
    <AuthShell>
      <AuthPanel initialView={sp.view === 'register' ? 'register' : 'login'} />
    </AuthShell>
  );
}
