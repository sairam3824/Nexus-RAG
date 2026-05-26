import { DocumentsTable } from '@/components/dashboard/documents-table';
import { serverApiFetch } from '@/lib/server-api';
import type { DocumentListItem } from '@/lib/types';

export default async function DocumentsPage() {
  const documents = await serverApiFetch<DocumentListItem[]>('/documents');

  return (
    <div className="space-y-6">
      <div>
        <p className="kicker">Document management</p>
        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-[color:var(--text)]">
          Upload history, status, and reprocessing controls
        </h2>
      </div>
      <DocumentsTable initialDocuments={documents} />
    </div>
  );
}
