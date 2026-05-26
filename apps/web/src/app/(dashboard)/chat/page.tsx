import { ChatWorkspace } from '@/components/dashboard/chat-workspace';
import { serverApiFetch, serverApiOptional } from '@/lib/server-api';
import type { ConversationDetail, ConversationListItem, KnowledgeBase } from '@/lib/types';

export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ conversation?: string; knowledgeBase?: string }>;
}) {
  const params = await searchParams;
  const knowledgeBases = await serverApiFetch<KnowledgeBase[]>('/knowledge-bases');
  const selectedKnowledgeBaseId =
    knowledgeBases.find((item) => item.id === params.knowledgeBase)?.id ?? knowledgeBases[0]?.id ?? '';
  const conversations = selectedKnowledgeBaseId
    ? await serverApiFetch<ConversationListItem[]>(`/conversations?knowledge_base_id=${selectedKnowledgeBaseId}`)
    : [];
  const selectedId = params.conversation ?? conversations[0]?.id ?? null;
  const conversation = selectedId
    ? await serverApiOptional<ConversationDetail>(`/conversations/${selectedId}`)
    : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Chat workspace</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[color:var(--text)]">
          Chat against a named knowledge base
        </h2>
      </div>
      <ChatWorkspace
        initialKnowledgeBases={knowledgeBases}
        initialKnowledgeBaseId={selectedKnowledgeBaseId}
        initialConversations={conversations}
        initialConversation={conversation}
      />
    </div>
  );
}
