'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import type { KnowledgeBase } from '@/lib/types';

export function KnowledgeBaseManager({ initialKnowledgeBases }: { initialKnowledgeBases: KnowledgeBase[] }) {
  const [knowledgeBases, setKnowledgeBases] = useState(initialKnowledgeBases);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  async function saveKnowledgeBase(id: string) {
    if (!draftName.trim()) {
      toast.error('Enter a knowledge base name');
      return;
    }
    setBusyId(id);
    try {
      const response = await fetch(`/api/proxy/knowledge-bases/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: draftName.trim() }),
      });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      const updated = (await response.json()) as KnowledgeBase;
      setKnowledgeBases((current) => current.map((item) => (item.id === id ? updated : item)));
      setEditingId(null);
      setDraftName('');
      toast.success('Knowledge base updated');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update knowledge base');
    } finally {
      setBusyId(null);
    }
  }

  async function deleteKnowledgeBase(id: string) {
    setBusyId(id);
    try {
      const response = await fetch(`/api/proxy/knowledge-bases/${id}`, { method: 'DELETE' });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      setKnowledgeBases((current) => current.filter((item) => item.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setDraftName('');
      }
      toast.success('Knowledge base deleted');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to delete knowledge base');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {knowledgeBases.length ? (
        knowledgeBases.map((knowledgeBase) => (
          <Card key={knowledgeBase.id} className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="kicker">Knowledge base</p>
                {editingId === knowledgeBase.id ? (
                  <Input value={draftName} onChange={(event) => setDraftName(event.target.value)} className="mt-2" />
                ) : (
                  <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">{knowledgeBase.name}</h3>
                )}
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  {knowledgeBase.completed_document_count} ready · {knowledgeBase.processing_document_count} processing ·{' '}
                  {knowledgeBase.conversation_count} conversations
                </p>
              </div>
              <span className="rounded-full bg-[color:var(--panel-soft)] px-3 py-1 text-xs text-[color:var(--muted)]">
                {knowledgeBase.ready ? 'Ready' : 'Indexing'}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="secondary" size="sm">
                <Link href={`/upload`}>Upload</Link>
              </Button>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/chat?knowledgeBase=${knowledgeBase.id}`}>Chat</Link>
              </Button>
              {editingId === knowledgeBase.id ? (
                <>
                  <Button size="sm" onClick={() => saveKnowledgeBase(knowledgeBase.id)} disabled={busyId === knowledgeBase.id}>
                    {busyId === knowledgeBase.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Save
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingId(null);
                      setDraftName('');
                    }}
                    disabled={busyId === knowledgeBase.id}
                  >
                    Cancel
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingId(knowledgeBase.id);
                      setDraftName(knowledgeBase.name);
                    }}
                  >
                    Rename
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => deleteKnowledgeBase(knowledgeBase.id)}
                    disabled={busyId === knowledgeBase.id}
                  >
                    {busyId === knowledgeBase.id ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Delete
                  </Button>
                </>
              )}
            </div>
          </Card>
        ))
      ) : (
        <Card className="text-sm text-[color:var(--muted)]">No knowledge bases yet. Create one from Upload Center.</Card>
      )}
    </div>
  );
}
