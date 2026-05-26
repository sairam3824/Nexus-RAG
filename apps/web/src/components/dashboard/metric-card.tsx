import { Card } from '@/components/ui/card';
import { formatRelativeNumber } from '@/lib/utils';

export function MetricCard({ label, value, note }: { label: string; value: number; note: string }) {
  return (
    <Card className="relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-20 bg-[linear-gradient(90deg,transparent,rgba(117,213,232,0.08),transparent)]" />
      <p className="kicker">{label}</p>
      <div className="mt-4 flex items-end justify-between gap-4">
        <div>
          <p className="text-4xl font-semibold tracking-tight text-[color:var(--text)]">{formatRelativeNumber(value)}</p>
          <p className="mt-2 text-sm text-[color:var(--muted)]">{note}</p>
        </div>
        <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--accent)]">Live</p>
      </div>
    </Card>
  );
}
