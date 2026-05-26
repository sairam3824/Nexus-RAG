'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@/lib/utils';

const navItems = [
  { href: '/dashboard', label: 'Overview' },
  { href: '/upload', label: 'Upload Center' },
  { href: '/documents', label: 'Documents' },
  { href: '/chat', label: 'Chat Workspace' },
  { href: '/conversations', label: 'Conversations' },
  { href: '/settings', label: 'Settings' },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="shell-panel sticky top-6 hidden h-[calc(100vh-3rem)] w-[292px] shrink-0 rounded-[34px] px-6 py-7 lg:block">
      <div className="mb-10 px-2">
        <p className="kicker">Knowledge OS</p>
        <div>
          <h1 className="mt-3 text-[1.9rem] font-semibold tracking-[-0.03em] text-[color:var(--text)]">Nexus RAG</h1>
          <p className="mt-2 max-w-[14rem] text-sm leading-6 text-[color:var(--muted)]">
            Create named knowledge bases, ingest documents, and chat against them with grounded retrieval.
          </p>
        </div>
      </div>
      <nav className="space-y-1.5">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-full px-4 py-3 text-sm transition-all duration-200',
                isActive
                  ? 'bg-[color:var(--panel-soft)] text-[color:var(--text)]'
                  : 'text-[color:var(--muted)] hover:bg-[color:var(--panel-soft)] hover:text-[color:var(--text)]',
              )}
            >
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full bg-[color:var(--line-strong)]',
                  isActive && 'bg-[color:var(--accent)]',
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-10 border-t soft-divider px-2 pt-6">
        <p className="kicker">Enterprise-ready</p>
        <p className="mt-3 text-sm leading-6 text-[color:var(--muted)]">
          Multimodal ingestion, grounded answers, and persistent workspace memory in one polished control plane.
        </p>
      </div>
    </aside>
  );
}
