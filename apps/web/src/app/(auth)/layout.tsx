export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(34,211,238,0.18),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(59,130,246,0.14),transparent_30%)]" />
      <div className="relative grid w-full max-w-6xl gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <div className="rounded-[36px] border border-white/10 bg-white/6 p-8 backdrop-blur-2xl">
          <p className="text-sm uppercase tracking-[0.24em] text-cyan-200/80">Nexus RAG</p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-white">
            A premium multimodal knowledge workspace for modern teams.
          </h1>
          <p className="mt-4 text-sm leading-7 text-slate-400">
            Upload documents and images, extract text and visual context, build embeddings into pgvector, and chat over
            your proprietary corpus with persistent conversations and source-grounded answers.
          </p>
          <div className="mt-10 grid gap-4">
            {[
              'Dark-first executive dashboard with upload history and chat memory',
              'FastAPI + Celery ingestion pipeline with pgvector retrieval',
              'OpenAI-powered OCR, semantic captions, embeddings, and grounded answers',
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-white/8 bg-white/4 px-4 py-4 text-sm text-slate-300">
                {item}
              </div>
            ))}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
