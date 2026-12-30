import type { SearchConfig } from "./types.js";

export const semanticSearchV110: SearchConfig = {
  version: "semantic_search_v1.1.0",
  description: "Busca híbrida vetor + palavra-chave com fusão RRF",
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
  },
};
