import Link from 'next/link';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { serverApiFetch } from '@/lib/server-api';
import type { ConversationListItem } from '@/lib/types';
import { formatDate } from '@/lib/utils';

export default async function ConversationsPage() {
  const conversations = await serverApiFetch<ConversationListItem[]>('/conversations');

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="kicker">Conversation archive</p>
          <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[color:var(--text)]">Reopen any prior RAG session</h2>
        </div>
        <Button asChild variant="secondary">
          <Link href="/chat">Open workspace</Link>
        </Button>
      </div>
      <div className="grid gap-4">
        {conversations.length ? (
          conversations.map((conversation) => (
            <Card key={conversation.id} className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-lg font-medium text-[color:var(--text)]">{conversation.title}</p>
                <p className="mt-2 text-sm text-[color:var(--muted)]">
                  {conversation.knowledge_base_name} · {conversation.message_count} messages · last updated {formatDate(conversation.last_message_at)}
                </p>
              </div>
              <Button asChild>
                <Link href={`/chat?conversation=${conversation.id}&knowledgeBase=${conversation.knowledge_base_id}`}>Continue conversation</Link>
              </Button>
            </Card>
          ))
        ) : (
          <Card className="text-sm text-[color:var(--muted)]">No conversations yet. The first chat response will create one automatically.</Card>
        )}
      </div>
    </div>
  );
}
