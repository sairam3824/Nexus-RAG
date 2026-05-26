import { LogoutButton } from '@/components/dashboard/logout-button';
import { ThemeToggle } from '@/components/dashboard/theme-toggle';
import type { User } from '@/lib/types';

export function Topbar({ user }: { user: User }) {
  return (
    <div className="shell-panel mb-8 flex flex-col gap-5 rounded-[30px] px-6 py-5 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="kicker">Workspace</p>
        <h2 className="mt-2 text-[2rem] font-semibold tracking-[-0.03em] text-[color:var(--text)]">
          Welcome back, {user.name}
        </h2>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="field-shell hidden h-11 min-w-[320px] items-center rounded-full px-4 text-sm text-[color:var(--muted)] lg:flex">
          Search documents, chats, or IDs
        </div>
        <ThemeToggle />
        <LogoutButton />
      </div>
    </div>
  );
}
