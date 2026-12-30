import { pipeline } from "@huggingface/transformers";
import { z } from "zod";
import type { SearchResult } from "./schemas.js";
import { searchConfig } from "./configs/index.js";

const rerankOutputSchema = z.array(
  z.object({
    label: z.string(),
    score: z.number().finite(),
  }),
);

type CrossEncoder = (
  text: string,
  options: { text_pair: string },
) => Promise<unknown>;

let classifier: CrossEncoder | null = null;

async function getClassifier(): Promise<CrossEncoder> {
  if (!classifier) {
    const model = searchConfig.search.rerank?.model;

    if (!model) {
      throw new Error("Modelo de reranking não definido na configuração.");
    }

    classifier = (await pipeline(
      "text-classification",
      model,
    )) as unknown as CrossEncoder;
  }

  return classifier;
}

export interface RerankedResult extends SearchResult {
  rerankScore: number;
}

export async function rerankResults(
  question: string,
  candidates: SearchResult[],
  limit: number,
): Promise<RerankedResult[]> {
  if (candidates.length === 0) {
    return [];
  }

  const model = await getClassifier();
  const scored: RerankedResult[] = [];

  for (const candidate of candidates) {
    const rawOutput = await model(question, {
      text_pair: candidate.content,
    });

    const result = rerankOutputSchema.safeParse(
      Array.isArray(rawOutput) ? rawOutput : [rawOutput],
    );

    if (!result.success) {
      throw new Error(
        `Saída inválida do modelo de reranking: ${JSON.stringify(rawOutput)}`,
      );
    }

    scored.push({
      ...candidate,
      rerankScore: result.data[0].score,
    });
  }

  return scored.sort((a, b) => b.rerankScore - a.rerankScore).slice(0, limit);
}
