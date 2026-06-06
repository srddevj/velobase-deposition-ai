-- Velobase Deposition AI: pgvector + depositions module migration
-- Run this AFTER enabling the pgvector extension on your PostgreSQL instance.
-- For Supabase/Neon: pgvector is pre-installed. For self-hosted: run `CREATE EXTENSION IF NOT EXISTS vector;`

-- Enable pgvector
CREATE EXTENSION IF NOT EXISTS vector;

-- Depositions table
CREATE TABLE IF NOT EXISTS "depositions" (
    "id"              TEXT NOT NULL,
    "user_id"         TEXT NOT NULL,
    "file_url"        TEXT NOT NULL,
    "case_name"       TEXT,
    "case_date"       TIMESTAMP(3),
    "retaining_side"  TEXT,
    "city"            TEXT,
    "state"           TEXT,
    "status"          TEXT NOT NULL DEFAULT 'processing',
    "created_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "depositions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "depositions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "depositions_user_id_idx" ON "depositions"("user_id");
CREATE INDEX IF NOT EXISTS "depositions_case_name_idx" ON "depositions"("case_name");

-- Attorneys table
CREATE TABLE IF NOT EXISTS "attorneys" (
    "id"             TEXT NOT NULL,
    "deposition_id"  TEXT NOT NULL,
    "name"           TEXT NOT NULL,
    "role"           TEXT NOT NULL,

    CONSTRAINT "attorneys_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "attorneys_deposition_id_fkey" FOREIGN KEY ("deposition_id") REFERENCES "depositions"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "attorneys_deposition_id_idx" ON "attorneys"("deposition_id");

-- DepositionChunks table with pgvector column
CREATE TABLE IF NOT EXISTS "deposition_chunks" (
    "id"             TEXT NOT NULL,
    "deposition_id"  TEXT NOT NULL,
    "user_id"        TEXT NOT NULL,
    "content"        TEXT NOT NULL,
    "page"           INTEGER,
    "line_start"     INTEGER,
    "line_end"       INTEGER,
    "embedding"      vector(1536),      -- OpenAI text-embedding-3-small output dimension
    "created_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "deposition_chunks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "deposition_chunks_deposition_id_fkey" FOREIGN KEY ("deposition_id") REFERENCES "depositions"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- IVFFlat index for fast approximate nearest-neighbour search (cosine distance)
-- Replace lists=100 with sqrt(number_of_rows) for large datasets
CREATE INDEX IF NOT EXISTS "deposition_chunks_embedding_idx"
    ON "deposition_chunks" USING ivfflat ("embedding" vector_cosine_ops)
    WITH (lists = 100);

CREATE INDEX IF NOT EXISTS "deposition_chunks_deposition_id_idx" ON "deposition_chunks"("deposition_id");
CREATE INDEX IF NOT EXISTS "deposition_chunks_user_id_idx" ON "deposition_chunks"("user_id");
