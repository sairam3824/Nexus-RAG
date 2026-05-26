'use client';

import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import type { ChatResponse, ConversationDetail, ConversationListItem, KnowledgeBase } from '@/lib/types';
import { formatDate } from '@/lib/utils';

interface ChatWorkspaceProps {
  initialKnowledgeBases: KnowledgeBase[];
  initialKnowledgeBaseId: string;
  initialConversations: ConversationListItem[];
  initialConversation: ConversationDetail | null;
}

export function ChatWorkspace({
  initialKnowledgeBases,
  initialKnowledgeBaseId,
  initialConversations,
  initialConversation,
}: ChatWorkspaceProps) {
  const [knowledgeBases, setKnowledgeBases] = useState(initialKnowledgeBases);
  const [selectedKnowledgeBaseId, setSelectedKnowledgeBaseId] = useState(initialKnowledgeBaseId);
  const [newKnowledgeBaseName, setNewKnowledgeBaseName] = useState('');
  const [creatingKnowledgeBase, setCreatingKnowledgeBase] = useState(false);
  const [conversations, setConversations] = useState(initialConversations);
  const [activeConversation, setActiveConversation] = useState<ConversationDetail | null>(initialConversation);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const activeId = activeConversation?.id ?? null;
  const activeKnowledgeBase = knowledgeBases.find((item) => item.id === selectedKnowledgeBaseId) ?? null;
  const starterPrompts = activeKnowledgeBase
    ? [
        `Summarize the most important themes in ${activeKnowledgeBase.name}.`,
        `What are the key facts and numbers I should know from ${activeKnowledgeBase.name}?`,
        `Give me a concise executive briefing from this knowledge base.`,
      ]
    : [];

  const emptyState = useMemo(
    () => !activeConversation?.messages.length,
    [activeConversation],
  );

  async function loadConversation(conversationId: string) {
    const response = await fetch(`/api/proxy/conversations/${conversationId}`);
    if (!response.ok) {
      toast.error('Failed to load conversation');
      return;
    }
    const detail = (await response.json()) as ConversationDetail;
    setActiveConversation(detail);
  }

  async function changeKnowledgeBase(nextId: string) {
    setSelectedKnowledgeBaseId(nextId);
    setActiveConversation(null);
    setMessage('');
    const url = new URL(window.location.href);
    if (nextId) {
      url.searchParams.set('knowledgeBase', nextId);
    } else {
      url.searchParams.delete('knowledgeBase');
    }
    url.searchParams.delete('conversation');
    window.history.replaceState({}, '', url);

    if (nextId) {
      await refreshConversations(nextId);
    } else {
      setConversations([]);
    }
  }

  async function refreshConversations(knowledgeBaseId: string, nextConversationId?: string) {
    const response = await fetch(`/api/proxy/conversations?knowledge_base_id=${encodeURIComponent(knowledgeBaseId)}`);
    if (!response.ok) return;
    const data = (await response.json()) as ConversationListItem[];
    setConversations(data);
    if (nextConversationId) {
      await loadConversation(nextConversationId);
    }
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
        throw new Error(await response.text());
      }
      const created = (await response.json()) as KnowledgeBase;
      setKnowledgeBases((current) => [created, ...current]);
      setSelectedKnowledgeBaseId(created.id);
      setActiveConversation(null);
      setConversations([]);
      setNewKnowledgeBaseName('');
      toast.success(`Knowledge base "${created.name}" created`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create knowledge base');
    } finally {
      setCreatingKnowledgeBase(false);
    }
  }

  async function sendMessage() {
    if (!message.trim()) return;
    if (!selectedKnowledgeBaseId) {
      toast.error('Create or select a knowledge base first');
      return;
    }
    if (!activeKnowledgeBase?.ready) {
      toast.error('Wait for at least one document to finish processing before starting chat');
      return;
    }
    setLoading(true);

    try {
      const response = await fetch('/api/proxy/conversations/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: activeConversation?.id ?? null,
          knowledge_base_id: selectedKnowledgeBaseId,
          message,
        }),
      });

      if (!response.ok) {
        throw new Error(await response.text());
      }

      const data = (await response.json()) as ChatResponse;
      const nextMessages = activeConversation?.messages
        ? [...activeConversation.messages, data.user_message, data.assistant_message]
        : [data.user_message, data.assistant_message];

      setActiveConversation((current) => ({
        id: data.conversation_id,
        knowledge_base_id: selectedKnowledgeBaseId,
        knowledge_base_name:
          knowledgeBases.find((item) => item.id === selectedKnowledgeBaseId)?.name ?? 'Selected knowledge base',
        title: current?.title ?? data.user_message.content.slice(0, 48),
        created_at: current?.created_at ?? data.user_message.created_at,
        last_message_at: data.assistant_message.created_at,
        message_count: nextMessages.length,
        messages: nextMessages,
      }));
      setMessage('');
      await refreshConversations(selectedKnowledgeBaseId, data.conversation_id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to send message');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[0.88fr_1.12fr]">
      <Card className="flex min-h-[720px] flex-col">
        <div className="mb-4 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="kicker">Knowledge bases</p>
              <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">Choose what you want to chat with</h3>
            </div>
            <Button asChild variant="secondary" size="sm">
              <Link href="/upload">Upload files</Link>
            </Button>
          </div>
          <select
            value={selectedKnowledgeBaseId}
            onChange={(event) => {
              void changeKnowledgeBase(event.target.value);
            }}
            className="field-shell h-12 w-full rounded-[20px] px-4 text-sm outline-none focus:ring-2 focus:ring-cyan-400/20"
          >
            <option value="">Select a knowledge base</option>
            {knowledgeBases.map((knowledgeBase) => (
              <option key={knowledgeBase.id} value={knowledgeBase.id}>
                {knowledgeBase.name}
              </option>
            ))}
          </select>
          <div className="grid gap-3 md:grid-cols-[1fr_auto]">
            <Input
              value={newKnowledgeBaseName}
              onChange={(event) => setNewKnowledgeBaseName(event.target.value)}
              placeholder="Create a new named knowledge base"
            />
            <Button onClick={createKnowledgeBase} disabled={creatingKnowledgeBase}>
              {creatingKnowledgeBase ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Create
            </Button>
          </div>
          <div className="pt-2">
            {activeKnowledgeBase ? (
              <div className="rounded-[24px] border border-[color:var(--line)] bg-[linear-gradient(90deg,var(--panel-soft),transparent)] px-4 py-4">
                <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--accent)]">Selected knowledge base</p>
                <p className="mt-2 text-lg font-semibold text-[color:var(--text)]">{activeKnowledgeBase.name}</p>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  Conversation history and retrieval stay scoped to this document set.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="rounded-full bg-[color:var(--panel-soft)] px-3 py-1 text-xs text-[color:var(--muted)]">
                    {activeKnowledgeBase.document_count} docs
                  </span>
                  <span className="rounded-full bg-[color:var(--panel-soft)] px-3 py-1 text-xs text-[color:var(--muted)]">
                    {activeKnowledgeBase.completed_document_count} ready
                  </span>
                  <span className="rounded-full bg-[color:var(--panel-soft)] px-3 py-1 text-xs text-[color:var(--muted)]">
                    {activeKnowledgeBase.processing_document_count} processing
                  </span>
                </div>
              </div>
            ) : (
              <div className="soft-panel rounded-[24px] px-4 py-4 text-sm text-[color:var(--muted)]">
                Create or select a knowledge base before starting chat.
              </div>
            )}
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="kicker">Sessions</p>
              <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">Conversation history</h3>
            </div>
            <Button asChild variant="secondary" size="sm">
              <Link href="/conversations">All sessions</Link>
            </Button>
          </div>
        </div>
        <div className="space-y-3 overflow-y-auto">
          {conversations.length ? (
            conversations.map((conversation) => (
              <button
                key={conversation.id}
                type="button"
                onClick={() => loadConversation(conversation.id)}
                className={`w-full rounded-[24px] border px-4 py-4 text-left transition ${
                  activeId === conversation.id
                    ? 'border-[color:var(--line-strong)] bg-[color:var(--panel-soft)]'
                    : 'border-[color:var(--line)] bg-[color:var(--panel-soft)]/70 hover:border-[color:var(--line-strong)]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[color:var(--text)]">{conversation.title}</p>
                    <p className="mt-1 text-xs text-[color:var(--muted)]">
                      {conversation.message_count} messages · {formatDate(conversation.last_message_at)}
                    </p>
                  </div>
                  <p className="text-xs uppercase tracking-[0.18em] text-[color:var(--subtle)]">Open</p>
                </div>
              </button>
            ))
          ) : (
            <div className="soft-panel rounded-[24px] p-6 text-sm text-[color:var(--muted)]">
              {selectedKnowledgeBaseId
                ? 'Ask a first question to create the first conversation in this knowledge base.'
                : 'Create or select a knowledge base first.'}
            </div>
          )}
        </div>
      </Card>

      <Card className="flex min-h-[720px] flex-col">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="kicker">Grounded chat</p>
            <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">
              {activeConversation?.title ??
                activeKnowledgeBase?.name ??
                'New conversation'}
            </h3>
          </div>
          <div className="rounded-full border border-[color:var(--line)] bg-[color:var(--panel-soft)] px-3 py-2 text-xs text-[color:var(--accent)]">
            Citations persist with every assistant message
          </div>
        </div>
        <div className="mb-5 grid gap-3 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div className="soft-panel rounded-[24px] px-4 py-3 text-sm text-[color:var(--muted)]">
            {activeKnowledgeBase
              ? activeKnowledgeBase.ready
                ? `Currently chatting with ${activeKnowledgeBase.name}`
                : `${activeKnowledgeBase.name} is still indexing. Chat unlocks when the first document completes processing.`
              : 'Select a knowledge base to scope retrieval before sending a message.'}
          </div>
          <select
            value={selectedKnowledgeBaseId}
            onChange={(event) => {
              void changeKnowledgeBase(event.target.value);
            }}
            className="field-shell h-12 w-full rounded-[20px] px-4 text-sm outline-none focus:ring-2 focus:ring-cyan-400/20"
          >
            <option value="">Select a knowledge base</option>
            {knowledgeBases.map((knowledgeBase) => (
              <option key={knowledgeBase.id} value={knowledgeBase.id}>
                {knowledgeBase.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto pr-1">
          {emptyState ? (
            <div className="flex h-full flex-col items-center justify-center rounded-[30px] border border-dashed border-[color:var(--line-strong)] bg-[color:var(--panel-soft)] px-6 text-center">
              <h4 className="text-xl font-semibold text-[color:var(--text)]">Ask across your indexed knowledge base</h4>
              <p className="mt-3 max-w-lg text-sm leading-6 text-[color:var(--muted)]">
                {selectedKnowledgeBaseId
                  ? activeKnowledgeBase?.ready
                    ? 'This chat will only retrieve content from the selected named knowledge base, so your answers stay scoped and relevant.'
                    : 'This knowledge base is still processing. When the first document finishes, you can ask grounded questions here.'
                  : 'Create or select a knowledge base before starting a conversation.'}
              </p>
              {activeKnowledgeBase?.ready && starterPrompts.length ? (
                <div className="mt-6 flex flex-wrap justify-center gap-2">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setMessage(prompt)}
                      className="rounded-full border border-[color:var(--line)] px-3 py-2 text-xs text-[color:var(--muted)] transition hover:border-[color:var(--line-strong)] hover:text-[color:var(--text)]"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : (
            activeConversation?.messages.map((item) => (
              <div
                key={item.id}
                className={`rounded-[28px] border px-5 py-4 ${
                  item.role === 'assistant'
                    ? 'border-[color:var(--line-strong)] bg-[color:var(--panel-soft)]'
                    : 'border-[color:var(--line)] bg-transparent'
                }`}
              >
                <div className="mb-3 text-xs uppercase tracking-[0.18em] text-[color:var(--subtle)]">
                  {item.role}
                </div>
                <p className="whitespace-pre-wrap text-sm leading-7 text-[color:var(--text)]">{item.content}</p>
                {item.citations.length ? (
                  <div className="mt-4 grid gap-3">
                    {item.citations.map((citation) => (
                      <div key={citation.id} className="soft-panel rounded-[22px] px-4 py-3">
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-medium text-[color:var(--text)]">{citation.document_name}</p>
                          <p className="text-xs text-[color:var(--accent)]">score {citation.score}</p>
                        </div>
                        <p className="mt-2 text-sm text-[color:var(--muted)]">{citation.snippet}</p>
                        <Link
                          href={`/documents/${citation.document_id}#chunk-${citation.chunk_id}`}
                          className="mt-2 inline-flex text-xs text-[color:var(--subtle)] hover:text-[color:var(--accent)]"
                        >
                          page {citation.page_number ?? 'n/a'} · open source excerpt
                        </Link>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>

        <div className="soft-panel mt-6 rounded-[28px] p-4">
          <Textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder={
              activeKnowledgeBase?.ready
                ? 'Ask questions about the selected knowledge base.'
                : 'Wait for processing to complete before sending a message.'
            }
            className="min-h-[120px] border-none bg-transparent px-0 py-0 focus:ring-0"
            disabled={!activeKnowledgeBase?.ready}
          />
          <div className="mt-4 flex items-center justify-between gap-4">
            <p className="text-xs text-[color:var(--subtle)]">
              Answers use top-k retrieval and save citations with the response.
            </p>
            <Button onClick={sendMessage} disabled={loading || !activeKnowledgeBase?.ready}>
              {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Send message
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
