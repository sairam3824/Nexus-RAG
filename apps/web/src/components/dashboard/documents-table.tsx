'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { StatusBadge } from '@/components/ui/badge';
import type { DocumentListItem } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export function DocumentsTable({ initialDocuments }: { initialDocuments: DocumentListItem[] }) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      documents.filter((item) =>
        `${item.file_name} ${item.mime_type} ${item.source_type}`.toLowerCase().includes(query.toLowerCase()),
      ),
    [documents, query],
  );

  async function refreshDocuments() {
    const response = await fetch('/api/proxy/documents');
    if (!response.ok) return;
    const data = (await response.json()) as DocumentListItem[];
    setDocuments(data);
  }

  async function onReprocess(documentId: string) {
    setBusyId(documentId);
    try {
      const response = await fetch(`/api/proxy/documents/${documentId}/reprocess`, { method: 'POST' });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      toast.success('Reprocessing queued');
      await refreshDocuments();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to reprocess');
    } finally {
      setBusyId(null);
    }
  }

  async function onDelete(documentId: string) {
    setBusyId(documentId);
    try {
      const response = await fetch(`/api/proxy/documents/${documentId}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      setDocuments((current) => current.filter((item) => item.id !== documentId));
      toast.success('Document deleted');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete document');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="kicker">Upload history</p>
          <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">Document catalog</h3>
        </div>
        <div className="w-full md:max-w-sm">
          <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search documents" />
        </div>
      </div>
      <div className="overflow-hidden rounded-[26px] border border-[color:var(--line)]">
        <div className="grid grid-cols-[1.8fr_0.8fr_0.8fr_0.8fr_0.9fr_1fr] gap-4 border-b border-[color:var(--line)] bg-[color:var(--panel-soft)] px-5 py-4 text-xs uppercase tracking-[0.18em] text-[color:var(--subtle)]">
          <span>Name</span>
          <span>Type</span>
          <span>Status</span>
          <span>Chunks</span>
          <span>Created</span>
          <span className="text-right">Actions</span>
        </div>
        <div className="divide-y divide-[color:var(--line)]">
          {filtered.length ? (
            filtered.map((document) => (
              <div
                key={document.id}
                className="grid grid-cols-[1.8fr_0.8fr_0.8fr_0.8fr_0.9fr_1fr] gap-4 bg-[color:var(--panel-soft)]/30 px-5 py-4 text-sm text-[color:var(--muted)]"
              >
                <div className="min-w-0">
                  <Link href={`/documents/${document.id}`} className="truncate font-medium text-[color:var(--text)] hover:text-[color:var(--accent)]">
                    {document.file_name}
                  </Link>
                  <p className="mt-1 truncate text-xs text-[color:var(--subtle)]">
                    {document.knowledge_base_name} · {document.mime_type}
                  </p>
                </div>
                <span className="capitalize">{document.source_type}</span>
                <div>
                  <StatusBadge status={document.status} />
                </div>
                <span>{document.chunk_count}</span>
                <span className="text-[color:var(--muted)]">{formatDate(document.created_at)}</span>
                <div className="flex items-center justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => onReprocess(document.id)} disabled={busyId === document.id}>
                    Reprocess
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => onDelete(document.id)} disabled={busyId === document.id}>
                    Delete
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="px-5 py-10 text-sm text-[color:var(--muted)]">No documents matched your search.</div>
          )}
        </div>
      </div>
    </Card>
  );
}
