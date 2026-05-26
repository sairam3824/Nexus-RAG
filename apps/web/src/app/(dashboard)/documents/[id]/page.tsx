import { notFound } from 'next/navigation';

import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { serverApiOptional } from '@/lib/server-api';
import type { DocumentDetail } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export default async function DocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const document = await serverApiOptional<DocumentDetail>(`/documents/${id}`);

  if (!document) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div>
            <p className="kicker">Document detail</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[color:var(--text)]">{document.file_name}</h2>
            <p className="mt-3 text-sm text-[color:var(--muted)]">
              {document.knowledge_base_name} · {document.mime_type} · {document.chunk_count} chunks · uploaded {formatDate(document.created_at)}
            </p>
          </div>
          <StatusBadge status={document.status} />
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-4">
          {[
            ['Checksum', document.checksum.slice(0, 14)],
            ['Pages', String(document.page_count)],
            ['Chunks', String(document.chunk_count)],
            ['Size', `${Math.max(1, Math.round(document.size_bytes / 1024))} KB`],
          ].map(([label, value]) => (
            <div key={label} className="soft-panel rounded-[22px] px-4 py-4">
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--subtle)]">{label}</p>
              <p className="mt-2 text-sm text-[color:var(--text)]">{value}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
        <Card>
          <p className="kicker">Normalized extraction</p>
          <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">Document text</h3>
          <pre className="soft-panel mt-5 max-h-[640px] overflow-auto whitespace-pre-wrap rounded-[24px] p-5 text-sm leading-7 text-[color:var(--muted)]">
            {document.extracted_text || 'No extracted text was persisted for this document.'}
          </pre>
          {document.metadata_json ? (
            <div className="soft-panel mt-5 rounded-[24px] p-5">
              <p className="kicker">Metadata</p>
              <pre className="mt-3 whitespace-pre-wrap text-xs leading-6 text-[color:var(--muted)]">
                {JSON.stringify(document.metadata_json, null, 2)}
              </pre>
            </div>
          ) : null}
        </Card>
        <Card>
          <p className="kicker">Chunk inspection</p>
          <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">Embedded sections</h3>
          <div className="mt-5 space-y-3">
            {document.chunks.length ? (
              document.chunks.map((chunk) => (
                <div id={`chunk-${chunk.id}`} key={chunk.id} className="soft-panel rounded-[24px] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-[color:var(--text)]">Chunk {chunk.chunk_index}</p>
                    <p className="text-xs text-[color:var(--subtle)]">
                      page {chunk.page_number ?? 'n/a'} · {chunk.token_count} tokens
                    </p>
                  </div>
                  <p className="mt-3 text-sm leading-7 text-[color:var(--muted)]">{chunk.content}</p>
                </div>
              ))
            ) : (
              <div className="soft-panel rounded-[24px] p-6 text-sm text-[color:var(--muted)]">
                No chunks available yet. If the document is still processing, refresh shortly.
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
