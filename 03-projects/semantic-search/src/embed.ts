import {
  pipeline,
  type FeatureExtractionPipeline,
} from "@huggingface/transformers";
import { embeddingSchema, formatZodError } from "./schemas.js";
import { searchConfig } from "./configs/index.js";

let extractor: FeatureExtractionPipeline | null = null;

async function getExtractor(): Promise<FeatureExtractionPipeline> {
  if (!extractor) {
    extractor = (await pipeline(
      "feature-extraction",
      searchConfig.embeddingModel,
    )) as FeatureExtractionPipeline;
  }
  return extractor;
}

export async function embed(text: string): Promise<number[]> {
  const model = await getExtractor();

  const output = await model(text, {
    pooling: "mean",
    normalize: true,
  });

  const rawEmbedding = Array.from(output.data as Float32Array);
  const result = embeddingSchema.safeParse(rawEmbedding);

  if (!result.success) {
    throw new Error(`Embedding inválido:\n${formatZodError(result.error)}`);
  }

  return result.data;
}
