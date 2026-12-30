import type { SearchConfig } from "./types.js";

export const semanticSearchV130: SearchConfig = {
  version: "semantic_search_v1.3.0",
  description:
    "Busca híbrida com reranking e título da seção incluído no embedding",
  embeddingModel: "Xenova/paraphrase-multilingual-MiniLM-L12-v2",
  embeddingDimensions: 384,
  embedding: {
    includeTitle: true,
  },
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
