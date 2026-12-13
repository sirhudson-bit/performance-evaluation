import { redirect } from 'next/navigation';
import { getSession } from '@/lib/api';
import { AuthShell } from '@/components/AuthShell';
import { AuthPanel } from '@/components/AuthPanel';

export const metadata = { title: 'ورود | سامانه ارزیابی عملکرد' };

export default async function LoginPage() {
  const user = await getSession();
  if (user) redirect('/dashboard');

  return (
    <AuthShell>
      <AuthPanel />
    </AuthShell>
  );
}
