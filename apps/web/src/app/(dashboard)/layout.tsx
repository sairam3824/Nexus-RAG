import { redirect } from 'next/navigation';

import { AppShell } from '@/components/dashboard/app-shell';
import { serverApiOptional } from '@/lib/server-api';
import type { User } from '@/lib/types';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await serverApiOptional<User>('/auth/me');
  if (!user) {
    redirect('/login');
  }

  return <AppShell user={user}>{children}</AppShell>;
}
