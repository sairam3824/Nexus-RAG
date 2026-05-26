export type ProcessingStatus = 'queued' | 'processing' | 'completed' | 'failed' | 'deleted';

export interface User {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export interface DocumentListItem {
  id: string;
  knowledge_base_id: string;
  knowledge_base_name: string;
  file_name: string;
  mime_type: string;
  source_type: string;
  status: ProcessingStatus;
  page_count: number;
  chunk_count: number;
  created_at: string;
  updated_at: string;
  error_message?: string | null;
}

export interface DocumentChunk {
  id: string;
  chunk_index: number;
  page_number?: number | null;
  char_count: number;
  token_count: number;
  content: string;
}

export interface DocumentDetail extends DocumentListItem {
  checksum: string;
  size_bytes: number;
  extracted_text?: string | null;
  metadata_json?: Record<string, unknown> | null;
  chunks: DocumentChunk[];
}

export interface DashboardSummary {
  total_knowledge_bases: number;
  total_documents: number;
  total_chunks: number;
  processing_documents: number;
  total_conversations: number;
  recent_uploads: DocumentListItem[];
  status_breakdown: Array<{ status: string; count: number }>;
}

export interface Citation {
  id: string;
  document_id: string;
  chunk_id: string;
  document_name: string;
  snippet: string;
  score: string;
  page_number?: number | null;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  model?: string | null;
  created_at: string;
  citations: Citation[];
}

export interface ConversationListItem {
  id: string;
  knowledge_base_id: string;
  knowledge_base_name: string;
  title: string;
  created_at: string;
  last_message_at: string;
  message_count: number;
}

export interface ConversationDetail extends ConversationListItem {
  messages: Message[];
}

export interface ChatResponse {
  conversation_id: string;
  user_message: Message;
  assistant_message: Message;
  citations: Citation[];
}

export interface AppSettings {
  chat_model: string;
  embedding_model: string;
  vision_model: string;
  default_top_k: number;
  max_upload_mb: number;
  storage_backend: string;
}

export interface KnowledgeBase {
  id: string;
  name: string;
  description?: string | null;
  created_at: string;
  document_count: number;
  conversation_count: number;
  completed_document_count: number;
  processing_document_count: number;
  failed_document_count: number;
  ready: boolean;
}
