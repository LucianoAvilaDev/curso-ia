import { z } from "zod";
import { searchConfig } from "./configs/index.js";

export const EMBEDDING_DIMENSIONS = searchConfig.embeddingDimensions;

export const envSchema = z.object({
  DATA_DIR: z
    .string()
    .trim()
    .min(1, "DATA_DIR não definida no .env")
    .default("./data/pglite"),
});

export const searchInputSchema = z.object({
  question: z
    .string()
    .trim()
    .min(3, "Pergunta muito curta")
    .max(1000, "Pergunta muito longa, máximo 1000 caracteres"),
  limit: z.number().int().min(1).max(20).default(5),
});

export const chunkSchema = z.object({
  title: z.string().trim().min(1).nullable(),
  chunkIndex: z.number().int().min(0),
  content: z.string().trim().min(1, "Chunk vazio não pode ser salvo"),
});

export const embeddingSchema = z
  .array(z.number().finite("Embedding contém NaN ou Infinity"))
  .length(
    EMBEDDING_DIMENSIONS,
    `Embedding deve ter exatamente ${EMBEDDING_DIMENSIONS} dimensões`,
  );

export const searchResultSchema = z.object({
  document_name: z.string().min(1),
  title: z.string().nullable(),
  content: z.string().min(1),
  similarity: z.coerce.number().min(-1).max(1),
});

export const searchResultsSchema = z.array(searchResultSchema);

export type Env = z.infer<typeof envSchema>;
export type SearchInput = z.infer<typeof searchInputSchema>;
export type Chunk = z.infer<typeof chunkSchema>;
export type SearchResult = z.infer<typeof searchResultSchema>;

export function formatZodError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `- ${issue.path.join(".") || "valor"}: ${issue.message}`)
    .join("\n");
}

export const evalCaseSchema = z
  .object({
    name: z.string().min(1),
    question: z.string().trim().min(3),
    expectedDocument: z.string().min(1).nullable(),
    expectedTitle: z.string().min(1).nullable(),
    maxSimilarity: z.number().min(-1).max(1).optional(),
  })
  .refine(
    (evalCase) =>
      (evalCase.expectedDocument === null) ===
      (evalCase.expectedTitle === null),
    {
      message:
        "expectedDocument e expectedTitle devem ser nulos juntos em caso negativo",
    },
  )
  .refine(
    (evalCase) =>
      evalCase.expectedTitle !== null || evalCase.maxSimilarity !== undefined,
    {
      message: "Caso negativo exige maxSimilarity",
    },
  );

export const evalCasesSchema = z.array(evalCaseSchema).min(1);

export type EvalCase = z.infer<typeof evalCaseSchema>;

export const ingestionInfoSchema = z.object({
  config_version: z.string().min(1),
  embedding_model: z.string().min(1),
  embedding_dimensions: z.coerce.number().int().positive(),
  chunk_max_chars: z.coerce.number().int().positive(),
  chunk_overlap_chars: z.coerce.number().int().min(0),
  total_chunks: z.coerce.number().int().min(0),
});

export type IngestionInfo = z.infer<typeof ingestionInfoSchema>;
