import type { SearchConfig } from "./types.js";

export const semanticSearchV100: SearchConfig = {
  version: "semantic_search_v1.0.0",
  description:
    "Baseline somente vetor, modelo multilíngue, chunking por título e parágrafo",
  embeddingModel: "Xenova/paraphrase-multilingual-MiniLM-L12-v2",
  embeddingDimensions: 384,
  chunk: {
    maxChars: 1800,
    overlapChars: 200,
  },
  search: {
    limit: 5,
    minSimilarity: 0,
  },
};
