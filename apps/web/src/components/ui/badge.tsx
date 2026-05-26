import { cn } from '@/lib/utils';
import type { ProcessingStatus } from '@/lib/types';

const statusStyles: Record<ProcessingStatus, string> = {
  queued: 'border-amber-400/20 bg-amber-400/10 text-amber-200',
  processing: 'border-sky-400/20 bg-sky-400/10 text-sky-200',
  completed: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200',
  failed: 'border-rose-400/20 bg-rose-400/10 text-rose-200',
  deleted: 'border-slate-400/20 bg-slate-400/10 text-slate-300',
};

export function StatusBadge({ status, className }: { status: ProcessingStatus; className?: string }) {
  return (
    <span className={cn('inline-flex rounded-full border px-2.5 py-1 text-xs font-medium capitalize', statusStyles[status], className)}>
      {status}
    </span>
  );
}
