import "dotenv/config";
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { vector } from "@electric-sql/pglite-pgvector";
import {
  envSchema,
  formatZodError,
  EMBEDDING_DIMENSIONS,
  ingestionInfoSchema,
} from "./schemas.js";
import { searchConfig } from "./configs/index.js";

const envResult = envSchema.safeParse(process.env);

if (!envResult.success) {
  console.error("Erro de configuração:");
  console.error(formatZodError(envResult.error));
  process.exit(1);
}

mkdirSync(envResult.data.DATA_DIR, { recursive: true });

export const db = new PGlite(envResult.data.DATA_DIR, {
  extensions: { vector },
});

export async function initDb(): Promise<void> {
  await db.exec(`CREATE EXTENSION IF NOT EXISTS vector;`);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS chunks (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      document_name TEXT NOT NULL,
      title TEXT,
      chunk_index INT NOT NULL,
      content TEXT NOT NULL,
      embedding vector(${EMBEDDING_DIMENSIONS}) NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);

  await db.exec(`
    ALTER TABLE chunks
    ADD COLUMN IF NOT EXISTS search_vector tsvector
    GENERATED ALWAYS AS (
      to_tsvector(
        'portuguese',
        coalesce(title, '') || ' ' || content
      )
    ) STORED;
  `);

  await db.exec(`
    CREATE INDEX IF NOT EXISTS chunks_embedding_hnsw_idx
    ON chunks USING hnsw (embedding vector_cosine_ops);
  `);

  await db.exec(`
    CREATE INDEX IF NOT EXISTS chunks_search_vector_idx
    ON chunks USING GIN (search_vector);
  `);

  await db.exec(`
    CREATE TABLE IF NOT EXISTS ingestion_info (
      id INT PRIMARY KEY CHECK (id = 1),
      config_version TEXT NOT NULL,
      embedding_model TEXT NOT NULL,
      embedding_dimensions INT NOT NULL,
      chunk_max_chars INT NOT NULL,
      chunk_overlap_chars INT NOT NULL,
      total_chunks INT NOT NULL,
      ingested_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `);
}

export function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

export async function saveIngestionInfo(totalChunks: number): Promise<void> {
  await db.query(
    `INSERT INTO ingestion_info (
       id,
       config_version,
       embedding_model,
       embedding_dimensions,
       chunk_max_chars,
       chunk_overlap_chars,
       total_chunks,
       ingested_at
     ) VALUES (1, $1, $2, $3, $4, $5, $6, now())
     ON CONFLICT (id) DO UPDATE SET
       config_version = EXCLUDED.config_version,
       embedding_model = EXCLUDED.embedding_model,
       embedding_dimensions = EXCLUDED.embedding_dimensions,
       chunk_max_chars = EXCLUDED.chunk_max_chars,
       chunk_overlap_chars = EXCLUDED.chunk_overlap_chars,
       total_chunks = EXCLUDED.total_chunks,
       ingested_at = now()`,
    [
      searchConfig.version,
      searchConfig.embeddingModel,
      searchConfig.embeddingDimensions,
      searchConfig.chunk.maxChars,
      searchConfig.chunk.overlapChars,
      totalChunks,
    ],
  );
}

export async function assertIngestionVersion(): Promise<void> {
  const { rows } = await db.query(
    `SELECT
       config_version,
       embedding_model,
       embedding_dimensions,
       chunk_max_chars,
       chunk_overlap_chars,
       total_chunks
     FROM ingestion_info
     WHERE id = 1`,
  );

  if (rows.length === 0) {
    throw new Error(
      "Banco sem ingestão registrada. Rode pnpm ingest antes de buscar.",
    );
  }

  const result = ingestionInfoSchema.safeParse(rows[0]);

  if (!result.success) {
    throw new Error(
      `Metadado de ingestão inválido:\n${formatZodError(result.error)}`,
    );
  }

  const info = result.data;
  const mismatches: string[] = [];

  if (info.config_version !== searchConfig.version) {
    mismatches.push(
      `versão: banco=${info.config_version} config=${searchConfig.version}`,
    );
  }

  if (info.embedding_model !== searchConfig.embeddingModel) {
    mismatches.push(
      `modelo: banco=${info.embedding_model} config=${searchConfig.embeddingModel}`,
    );
  }

  if (info.embedding_dimensions !== searchConfig.embeddingDimensions) {
    mismatches.push(
      `dimensões: banco=${info.embedding_dimensions} config=${searchConfig.embeddingDimensions}`,
    );
  }

  if (info.chunk_max_chars !== searchConfig.chunk.maxChars) {
    mismatches.push(
      `chunk: banco=${info.chunk_max_chars} config=${searchConfig.chunk.maxChars}`,
    );
  }

  if (info.chunk_overlap_chars !== searchConfig.chunk.overlapChars) {
    mismatches.push(
      `overlap: banco=${info.chunk_overlap_chars} config=${searchConfig.chunk.overlapChars}`,
    );
  }

  if (mismatches.length > 0) {
    throw new Error(
      "Configuração divergente da ingestão:\n" +
        mismatches.map((mismatch) => `- ${mismatch}`).join("\n") +
        "\nRode pnpm ingest para reingerir com a configuração atual.",
    );
  }
}
