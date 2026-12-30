-- Resize embedding column from vector(1024) to vector(768) for Sarvam embeddinggemma-2
drop index if exists public.knowledge_chunks_embedding_idx;

alter table public.knowledge_chunks
  alter column embedding type vector(768);

create index if not exists knowledge_chunks_embedding_idx
  on public.knowledge_chunks using hnsw (embedding vector_l2_ops);
