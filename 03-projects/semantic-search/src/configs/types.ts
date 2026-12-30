import { z } from "zod";

export const searchConfigSchema = z.object({
  version: z
    .string()
    .regex(
      /^semantic_search_v\d+\.\d+\.\d+$/,
      "Versão deve seguir o padrão semantic_search_vX.Y.Z",
    ),
  description: z.string().min(1),
  embeddingModel: z.string().min(1),
  embeddingDimensions: z.number().int().positive(),
  embedding: z
    .object({
      includeTitle: z.boolean(),
    })
    .optional(),
  chunk: z.object({
    maxChars: z.number().int().positive(),
    overlapChars: z.number().int().min(0),
  }),
  search: z.object({
    limit: z.number().int().min(1).max(20),
    minSimilarity: z.number().min(-1).max(1),
    mode: z.enum(["vector", "hybrid"]).optional(),
    candidateLimit: z.number().int().min(1).max(100).optional(),
    rrfK: z.number().int().positive().optional(),
    rerank: z
      .object({
        enabled: z.boolean(),
        model: z.string().min(1),
      })
      .optional(),
  }),
});

export type SearchConfig = z.infer<typeof searchConfigSchema>;
