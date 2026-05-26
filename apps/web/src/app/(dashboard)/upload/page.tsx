import { UploadStudio } from '@/components/dashboard/upload-studio';
import { serverApiFetch } from '@/lib/server-api';
import type { DocumentListItem, KnowledgeBase } from '@/lib/types';

export default async function UploadPage() {
  const knowledgeBases = await serverApiFetch<KnowledgeBase[]>('/knowledge-bases');
  const selectedKnowledgeBaseId = knowledgeBases[0]?.id;
  const documents = selectedKnowledgeBaseId
    ? await serverApiFetch<DocumentListItem[]>(`/documents?knowledge_base_id=${selectedKnowledgeBaseId}`)
    : [];

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Upload center</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[color:var(--text)]">
          Create a named document set and upload into it
        </h2>
      </div>
      <UploadStudio initialDocuments={documents} initialKnowledgeBases={knowledgeBases} />
    </div>
  );
}
