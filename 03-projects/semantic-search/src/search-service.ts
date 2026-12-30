import { db, toVectorLiteral, assertIngestionVersion } from "./db.js";
import { embed } from "./embed.js";
import { rerankResults } from "./rerank.js";
import {
  searchResultsSchema,
  formatZodError,
  type SearchResult,
} from "./schemas.js";
import { searchConfig } from "./configs/index.js";

const VECTOR_ONLY_SQL = `
  SELECT document_name, title, content,
         1 - (embedding <=> $1::vector) AS similarity
  FROM chunks
  WHERE 1 - (embedding <=> $1::vector) >= $3
  ORDER BY embedding <=> $1::vector
  LIMIT $2
`;

const HYBRID_SQL = `
  WITH vector_ranking AS (
    SELECT id,
           ROW_NUMBER() OVER (ORDER BY embedding <=> $1::vector) AS rank
    FROM chunks
    ORDER BY embedding <=> $1::vector
    LIMIT $3
  ),
  keyword_ranking AS (
    SELECT id,
           ROW_NUMBER() OVER (
             ORDER BY ts_rank_cd(search_vector, query) DESC
           ) AS rank
    FROM chunks, to_tsquery('portuguese', $4) AS query
    WHERE search_vector @@ query
    ORDER BY ts_rank_cd(search_vector, query) DESC
    LIMIT $3
  ),
  fused AS (
    SELECT id, SUM(1.0 / ($5 + rank)) AS rrf_score
    FROM (
      SELECT id, rank FROM vector_ranking
      UNION ALL
      SELECT id, rank FROM keyword_ranking
    ) AS rankings
    GROUP BY id
  )
  SELECT c.document_name, c.title, c.content,
         1 - (c.embedding <=> $1::vector) AS similarity
  FROM fused
  JOIN chunks c ON c.id = fused.id
  WHERE 1 - (c.embedding <=> $1::vector) >= $6
  ORDER BY fused.rrf_score DESC
  LIMIT $2
`;

function toOrTsQuery(question: string): string {
  return question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((term) => term.length > 2)
    .join(" | ");
}

export async function searchChunks(
  question: string,
  limit: number = searchConfig.search.limit,
): Promise<SearchResult[]> {
  await assertIngestionVersion();

  const questionEmbedding = await embed(question);
  const vectorLiteral = toVectorLiteral(questionEmbedding);
  const mode = searchConfig.search.mode ?? "vector";
  const candidateLimit = searchConfig.search.candidateLimit ?? 20;
  const rerankEnabled = searchConfig.search.rerank?.enabled ?? false;

  const fetchLimit = rerankEnabled ? candidateLimit : limit;
  const orQuery = toOrTsQuery(question);

  const useHybrid = mode === "hybrid" && orQuery.length > 0;

  const { rows } = useHybrid
    ? await db.query(HYBRID_SQL, [
        vectorLiteral,
        fetchLimit,
        candidateLimit,
        orQuery,
        searchConfig.search.rrfK ?? 60,
        searchConfig.search.minSimilarity,
      ])
    : await db.query(VECTOR_ONLY_SQL, [
        vectorLiteral,
        fetchLimit,
        searchConfig.search.minSimilarity,
      ]);

  const resultsResult = searchResultsSchema.safeParse(rows);

  if (!resultsResult.success) {
    throw new Error(
      `Retorno inválido do banco:\n${formatZodError(resultsResult.error)}`,
    );
  }

  const candidates = resultsResult.data;

  if (!rerankEnabled) {
    return candidates.slice(0, limit);
  }

  return rerankResults(question, candidates, limit);
}
