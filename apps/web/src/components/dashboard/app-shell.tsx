import { Sidebar } from '@/components/dashboard/sidebar';
import { Topbar } from '@/components/dashboard/topbar';
import type { User } from '@/lib/types';

export function AppShell({ user, children }: { user: User; children: React.ReactNode }) {
  return (
    <div className="theme-transition mx-auto flex min-h-screen max-w-[1600px] gap-6 px-4 py-6 lg:px-6">
      <Sidebar />
      <main className="min-w-0 flex-1">
        <Topbar user={user} />
        {children}
      </main>
    </div>
  );
}
