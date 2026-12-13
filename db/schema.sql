-- bpy-compass Knowledge Base on Neon (Postgres + pgvector).
-- Applied by `yarn kb:ingest` (idempotent). kb/**/*.md is the source of truth; this table is a build artifact.

create extension if not exists vector;

create table if not exists docs (
  id        serial primary key,
  path      text unique not null,      -- "4.5/release-notes.md" or "5.0/release-notes.md#breaking-changes-gpu"
  version   text not null,             -- release the document describes ("2.80" … "5.0") or "stale"
  topic     text not null,
  title     text not null,
  content   text not null,
  tokens    int  not null,             -- estimate: characters / 4
  embedding vector(1024) not null      -- dimension of EMBEDDING_MODEL in lib/model.ts
);

create index if not exists docs_version_idx on docs (version);
create index if not exists docs_embedding_idx on docs using hnsw (embedding vector_cosine_ops);
