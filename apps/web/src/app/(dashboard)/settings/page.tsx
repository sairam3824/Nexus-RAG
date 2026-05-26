import { KnowledgeBaseManager } from '@/components/dashboard/knowledge-base-manager';
import { Card } from '@/components/ui/card';
import { serverApiFetch } from '@/lib/server-api';
import type { AppSettings, KnowledgeBase } from '@/lib/types';

export default async function SettingsPage() {
  const settings = await serverApiFetch<AppSettings>('/settings/app');
  const knowledgeBases = await serverApiFetch<KnowledgeBase[]>('/knowledge-bases');

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Settings</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[color:var(--text)]">
          Server-managed model, security, and workspace configuration
        </h2>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {[
          ['Chat model', settings.chat_model],
          ['Embedding model', settings.embedding_model],
          ['Vision model', settings.vision_model],
          ['Default top-k', String(settings.default_top_k)],
          ['Max upload size', `${settings.max_upload_mb} MB`],
          ['Storage backend', settings.storage_backend],
        ].map(([label, value]) => (
          <Card key={label}>
            <p className="kicker">{label}</p>
            <p className="mt-2 text-xl font-semibold text-[color:var(--text)]">{value}</p>
          </Card>
        ))}
      </div>
      <div className="space-y-4">
        <div>
          <p className="kicker">Knowledge base management</p>
          <h3 className="mt-2 text-2xl font-semibold text-[color:var(--text)]">Rename, review, or retire knowledge bases</h3>
        </div>
        <KnowledgeBaseManager initialKnowledgeBases={knowledgeBases} />
      </div>
      <Card>
        <p className="kicker">Security posture</p>
        <h3 className="mt-2 text-xl font-semibold text-[color:var(--text)]">Secrets stay server-side</h3>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-[color:var(--muted)]">
          OpenAI credentials are never exposed to the browser. The web app uses a same-origin proxy layer, while the
          FastAPI service performs ingestion, retrieval, and grounded generation with server-managed tokens only.
        </p>
      </Card>
    </div>
  );
}
