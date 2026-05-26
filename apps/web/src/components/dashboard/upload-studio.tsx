'use client';

import { useMemo, useRef, useState, type DragEvent } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { StatusBadge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { clientApiFetch } from '@/lib/api';
import type { DocumentListItem, KnowledgeBase } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export function UploadStudio({
  initialDocuments,
  initialKnowledgeBases,
}: {
  initialDocuments: DocumentListItem[];
  initialKnowledgeBases: KnowledgeBase[];
}) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [knowledgeBases, setKnowledgeBases] = useState(initialKnowledgeBases);
  const [selectedKnowledgeBaseId, setSelectedKnowledgeBaseId] = useState(initialKnowledgeBases[0]?.id ?? '');
  const [newKnowledgeBaseName, setNewKnowledgeBaseName] = useState('');
  const [creatingKnowledgeBase, setCreatingKnowledgeBase] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [lastUploadSummary, setLastUploadSummary] = useState<{
    uploaded: string[];
    failed: Array<{ fileName: string; reason: string }>;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const supportedTypes = useMemo(
    () => ['png', 'jpg', 'jpeg', 'webp', 'pdf', 'txt', 'md', 'docx', 'csv', 'json'],
    [],
  );
  const selectedKnowledgeBase = knowledgeBases.find((item) => item.id === selectedKnowledgeBaseId) ?? null;

  async function refreshDocuments(knowledgeBaseId: string) {
    const refreshed = await clientApiFetch<DocumentListItem[]>(
      `/api/proxy/documents?knowledge_base_id=${encodeURIComponent(knowledgeBaseId)}`,
    );
    setDocuments(refreshed);
  }

  async function createKnowledgeBase() {
    if (!newKnowledgeBaseName.trim()) {
      toast.error('Enter a knowledge base name first');
      return;
    }

    setCreatingKnowledgeBase(true);
    try {
      const response = await fetch('/api/proxy/knowledge-bases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newKnowledgeBaseName.trim() }),
      });
      if (!response.ok) {
        throw new Error(await readUploadError(response, newKnowledgeBaseName));
      }
      const knowledgeBase = (await response.json()) as KnowledgeBase;
      const nextKnowledgeBases = [knowledgeBase, ...knowledgeBases];
      setKnowledgeBases(nextKnowledgeBases);
      setSelectedKnowledgeBaseId(knowledgeBase.id);
      setDocuments([]);
      setNewKnowledgeBaseName('');
      toast.success(`Knowledge base "${knowledgeBase.name}" created`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create knowledge base');
    } finally {
      setCreatingKnowledgeBase(false);
    }
  }

  async function uploadFiles(fileList: FileList | File[] | null) {
    if (!fileList?.length) return;
    if (!selectedKnowledgeBaseId) {
      toast.error('Create or select a knowledge base before uploading');
      return;
    }
    setUploading(true);
    setLastUploadSummary(null);

    const files = Array.from(fileList);
    const uploaded: string[] = [];
    const failed: Array<{ fileName: string; reason: string }> = [];

    try {
      for (const file of files) {
        const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
        if (!supportedTypes.includes(extension)) {
          failed.push({ fileName: file.name, reason: `Unsupported file type .${extension || 'unknown'}` });
          continue;
        }

        const formData = new FormData();
        formData.append('file', file);
        formData.append('knowledge_base_id', selectedKnowledgeBaseId);
        const response = await fetch('/api/proxy/documents/upload', { method: 'POST', body: formData });
        if (!response.ok) {
          failed.push({ fileName: file.name, reason: await readUploadError(response, file.name) });
          continue;
        }
        const payload = (await response.json()) as { duplicate?: boolean; document: DocumentListItem };
        if (payload.duplicate) {
          failed.push({ fileName: file.name, reason: 'Already uploaded to this knowledge base' });
          continue;
        }
        uploaded.push(payload.document.file_name);
      }

      if (uploaded.length > 0) {
        await refreshDocuments(selectedKnowledgeBaseId);
      }

      setLastUploadSummary({ uploaded, failed });

      if (uploaded.length && failed.length) {
        toast.warning(`${uploaded.length} uploaded, ${failed.length} failed`);
      } else if (uploaded.length) {
        toast.success(`${uploaded.length} file${uploaded.length > 1 ? 's' : ''} uploaded and queued`);
      } else if (failed.length) {
        toast.error('No files were uploaded');
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Upload failed');
    } finally {
      setIsDragging(false);
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  }

  function onDragOver(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(true);
  }

  function onDragLeave(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function onDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    void uploadFiles(event.dataTransfer.files);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
      <Card className="relative overflow-hidden">
        <p className="kicker">Ingestion studio</p>
        <h3 className="mt-3 text-3xl font-semibold tracking-tight text-[color:var(--text)]">
          Create a named knowledge base, then add files
        </h3>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[color:var(--muted)]">
          Give the collection a real business name like &quot;Q2 Finance Review&quot; or
          &quot;Customer Support Policies&quot;. Every uploaded file is indexed under that name, and chat can then
          stay scoped to that knowledge base.
        </p>
        <div className="soft-panel mt-6 grid gap-4 rounded-[28px] p-5 lg:grid-cols-[1fr_1fr_auto]">
          <div className="lg:col-span-1">
            <p className="mb-2 text-xs uppercase tracking-[0.18em] text-[color:var(--subtle)]">Select knowledge base</p>
            <select
              value={selectedKnowledgeBaseId}
              onChange={async (event) => {
                const nextId = event.target.value;
                setSelectedKnowledgeBaseId(nextId);
                if (nextId) {
                  await refreshDocuments(nextId);
                } else {
                  setDocuments([]);
                }
              }}
              className="field-shell h-12 w-full rounded-[20px] px-4 text-sm outline-none focus:ring-2 focus:ring-cyan-400/20"
            >
              <option value="">Select one</option>
              {knowledgeBases.map((knowledgeBase) => (
                <option key={knowledgeBase.id} value={knowledgeBase.id}>
                  {knowledgeBase.name}
                </option>
            ))}
          </select>
          </div>
          <div className="lg:col-span-1">
            <p className="mb-2 text-xs uppercase tracking-[0.18em] text-[color:var(--subtle)]">Create new knowledge base</p>
            <Input
              value={newKnowledgeBaseName}
              onChange={(event) => setNewKnowledgeBaseName(event.target.value)}
              placeholder="Ex: Board Deck April 2026"
            />
          </div>
          <div className="flex items-end">
            <Button onClick={createKnowledgeBase} disabled={creatingKnowledgeBase} className="w-full lg:w-auto">
              {creatingKnowledgeBase ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Create
            </Button>
          </div>
        </div>
        {selectedKnowledgeBase ? (
          <div className="mt-5 flex flex-col gap-4 rounded-[28px] border border-[color:var(--line)] bg-[linear-gradient(90deg,var(--panel-soft),transparent)] p-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--accent)]">Active knowledge base</p>
              <h4 className="mt-2 text-xl font-semibold text-[color:var(--text)]">{selectedKnowledgeBase.name}</h4>
              <p className="mt-2 text-sm text-[color:var(--muted)]">
                Upload files here. Chat will unlock once at least one document finishes processing.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="secondary" size="sm">
                <Link href={`/documents`}>View documents</Link>
              </Button>
              <Button asChild size="sm">
                <Link href={`/chat?knowledgeBase=${selectedKnowledgeBase.id}`}>Chat with this knowledge base</Link>
              </Button>
            </div>
          </div>
        ) : null}
        <label
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={`mt-8 flex cursor-pointer flex-col items-center justify-center rounded-[30px] border border-dashed px-6 py-14 text-center transition ${
            isDragging
              ? 'border-[color:var(--accent)] bg-[color:var(--panel-soft)]'
              : 'border-[color:var(--line-strong)] bg-[color:var(--panel-soft)] hover:border-[color:var(--accent)]'
          } ${!selectedKnowledgeBaseId ? 'pointer-events-none opacity-50' : ''}`}
        >
          {uploading ? <Loader2 className="h-8 w-8 animate-spin text-[color:var(--accent)]" /> : null}
          <p className="mt-5 text-lg font-medium text-[color:var(--text)]">
            {uploading ? 'Processing your upload queue...' : 'Drag files here or click to upload'}
          </p>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            {selectedKnowledgeBaseId
              ? `Files will be indexed into ${
                  knowledgeBases.find((item) => item.id === selectedKnowledgeBaseId)?.name ?? 'the selected knowledge base'
                }`
              : 'Create or select a knowledge base first'}
          </p>
          <p className="mt-2 text-xs text-[color:var(--subtle)]">Supports {supportedTypes.join(', ')}</p>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            multiple
            accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.md,.docx,.csv,.json"
            onChange={(event) => uploadFiles(event.target.files)}
          />
        </label>
        {lastUploadSummary ? (
          <div className="mt-4 grid gap-3">
            {lastUploadSummary.uploaded.length ? (
              <div className="rounded-[22px] border border-emerald-400/18 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">
                <div className="mb-2 flex items-center gap-2 font-medium">
                  <CheckCircle2 className="h-4 w-4" />
                  Uploaded successfully
                </div>
                <p>{lastUploadSummary.uploaded.join(', ')}</p>
                {selectedKnowledgeBase ? (
                  <div className="mt-3">
                    <Button asChild size="sm" variant="secondary">
                      <Link href={`/chat?knowledgeBase=${selectedKnowledgeBase.id}`}>Start chatting with this knowledge base</Link>
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}
            {lastUploadSummary.failed.length ? (
              <div className="rounded-[22px] border border-rose-400/18 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">
                <div className="mb-2 flex items-center gap-2 font-medium">
                  <AlertCircle className="h-4 w-4" />
                  Upload issues
                </div>
                <div className="space-y-1 text-rose-100/90">
                  {lastUploadSummary.failed.map((item) => (
                    <p key={`${item.fileName}-${item.reason}`}>
                      {item.fileName}: {item.reason}
                    </p>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {[
            'Text extraction and normalization',
            'OCR + image semantic captions',
            'Chunking, embeddings, and metadata indexing',
          ].map((item) => (
            <div key={item} className="soft-panel rounded-[22px] px-4 py-4 text-sm leading-6 text-[color:var(--muted)]">
              {item}
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="kicker">Recent uploads</p>
            <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">
              {selectedKnowledgeBaseId
                ? `Files in ${knowledgeBases.find((item) => item.id === selectedKnowledgeBaseId)?.name ?? 'knowledge base'}`
                : 'Pipeline activity'}
            </h3>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/documents">View all</Link>
          </Button>
        </div>
        <div className="space-y-3">
          {documents.length ? (
            documents.slice(0, 6).map((document) => (
              <Link
                key={document.id}
                href={`/documents/${document.id}`}
                className="soft-panel flex items-center justify-between rounded-[22px] px-4 py-4 transition hover:border-[color:var(--line-strong)]"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[color:var(--text)]">{document.file_name}</p>
                  <p className="mt-1 text-xs text-[color:var(--muted)]">
                    {document.knowledge_base_name} · {document.source_type} · {document.chunk_count} chunks · {formatDate(document.created_at)}
                  </p>
                </div>
                <StatusBadge status={document.status} />
              </Link>
            ))
          ) : (
            <div className="soft-panel rounded-[24px] p-8 text-sm text-[color:var(--muted)]">
              {knowledgeBases.length
                ? 'No files uploaded into this knowledge base yet.'
                : 'Create your first knowledge base to start uploading documents.'}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

async function readUploadError(response: Response, fileName: string) {
  try {
    const payload = (await response.json()) as { detail?: string };
    return payload.detail || `Failed to upload ${fileName}`;
  } catch {
    const text = await response.text();
    return text || `Failed to upload ${fileName}`;
  }
}
