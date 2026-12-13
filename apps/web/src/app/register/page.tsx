import { redirect } from 'next/navigation';
import { getSession } from '@/lib/api';
import { AuthShell } from '@/components/AuthShell';
import { AuthPanel } from '@/components/AuthPanel';

export const metadata = { title: 'ثبت‌نام | سامانه ارزیابی عملکرد' };

/** Public sign-up. Creates a pending account; an administrator approves it. */
export default async function RegisterPage() {
  const user = await getSession();
  if (user) redirect('/dashboard');

  return (
    <AuthShell>
      <AuthPanel initialView="register" />
    </AuthShell>
  );
}
