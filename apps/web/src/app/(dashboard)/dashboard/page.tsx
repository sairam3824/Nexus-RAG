import Link from 'next/link';

import { MetricCard } from '@/components/dashboard/metric-card';
import { StatusChart } from '@/components/dashboard/status-chart';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { serverApiFetch } from '@/lib/server-api';
import type { DashboardSummary } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export default async function DashboardPage() {
  const summary = await serverApiFetch<DashboardSummary>('/dashboard/summary');

  return (
    <div className="space-y-6">
      <section className="grid gap-4 xl:grid-cols-4">
        <MetricCard label="Knowledge Bases" value={summary.total_knowledge_bases} note="Named retrieval spaces" />
        <MetricCard label="Documents" value={summary.total_documents} note="Indexed knowledge assets" />
        <MetricCard label="Chunks" value={summary.total_chunks} note="Searchable retrieval units" />
        <MetricCard label="Conversations" value={summary.total_conversations} note="Persistent chat threads" />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <StatusChart data={summary.status_breakdown} />
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="kicker">Latest uploads</p>
              <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">Recently ingested assets</h3>
            </div>
            <Button asChild variant="secondary" size="sm">
              <Link href="/upload">Upload more</Link>
            </Button>
          </div>
          <div className="space-y-3">
            {summary.recent_uploads.length ? (
              summary.recent_uploads.map((item) => (
                <Link
                  key={item.id}
                  href={`/documents/${item.id}`}
                  className="soft-panel flex items-center justify-between rounded-[22px] px-4 py-4 transition hover:border-[color:var(--line-strong)]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[color:var(--text)]">{item.file_name}</p>
                    <p className="mt-1 text-xs text-[color:var(--muted)]">
                      {item.source_type} · {item.chunk_count} chunks · {formatDate(item.created_at)}
                    </p>
                  </div>
                  <StatusBadge status={item.status} />
                </Link>
              ))
            ) : (
              <div className="soft-panel rounded-[24px] p-6 text-sm text-[color:var(--muted)]">
                No uploads yet. Use the upload center to create your first indexed corpus.
              </div>
            )}
          </div>
        </Card>
      </section>
    </div>
  );
}
