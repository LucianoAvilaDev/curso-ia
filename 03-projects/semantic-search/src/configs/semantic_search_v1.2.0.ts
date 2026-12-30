import type { SearchConfig } from "./types.js";

export const semanticSearchV120: SearchConfig = {
  version: "semantic_search_v1.2.0",
  description:
    "Busca híbrida com palavra-chave em OR e reranking por cross-encoder",
  embeddingModel: "Xenova/paraphrase-multilingual-MiniLM-L12-v2",
  embeddingDimensions: 384,
  chunk: {
    maxChars: 1800,
    overlapChars: 200,
  },
  search: {
    limit: 5,
    minSimilarity: 0,
    mode: "hybrid",
    candidateLimit: 20,
    rrfK: 60,
    rerank: {
      enabled: true,
      model: "Xenova/bge-reranker-base",
    },
  },
};
