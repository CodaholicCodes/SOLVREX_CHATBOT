-- Enable pgvector extension (allowlisted on Amplify Gen 3 managed Postgres)
create extension if not exists "vector" with schema extensions cascade;

create table if not exists public.knowledge_chunks (
  id         bigint generated always as identity primary key,
  content    text not null,
  source     text not null default 'solvrex-website',
  embedding  vector(1024) not null,
  created_at timestamptz not null default now()
);

create index if not exists knowledge_chunks_embedding_idx
  on public.knowledge_chunks using hnsw (embedding vector_l2_ops);

-- Server code reads/writes via @aws-amplifygen3/db-js (amplify_admin role); keep Data API locked down.
alter table public.knowledge_chunks enable row level security;
