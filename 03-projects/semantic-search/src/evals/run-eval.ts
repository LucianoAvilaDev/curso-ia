import { db, initDb } from "../db.js";
import { searchChunks } from "../search-service.js";
import { evalCases } from "./cases.js";
import { evalCasesSchema, formatZodError } from "../schemas.js";
import { searchConfig } from "../configs/index.js";

async function main(): Promise<void> {
  const casesResult = evalCasesSchema.safeParse(evalCases);

  if (!casesResult.success) {
    console.error(formatZodError(casesResult.error));
    process.exit(1);
  }

  await initDb();

  let positiveTotal = 0;
  let recallAt1 = 0;
  let recallAt5 = 0;
  let reciprocalRankSum = 0;

  let negativeTotal = 0;
  let negativePassed = 0;

  console.log(`Eval: ${searchConfig.version}`);
  console.log(`Modelo: ${searchConfig.embeddingModel}`);
  console.log(
    `Reranking: ${
      searchConfig.search.rerank?.enabled
        ? searchConfig.search.rerank.model
        : "desligado"
    }\n`,
  );

  for (const evalCase of casesResult.data) {
    const results = await searchChunks(evalCase.question, 5);
    const topSimilarity = results[0]?.similarity ?? 0;

    if (evalCase.expectedTitle === null) {
      negativeTotal++;

      const maxSimilarity = evalCase.maxSimilarity ?? 0;
      const passed = topSimilarity <= maxSimilarity;

      if (passed) negativePassed++;

      console.log(
        `${passed ? "PASS" : "FAIL"} | ${evalCase.name} | negativo | ` +
          `top1: ${topSimilarity.toFixed(4)} | teto: ${maxSimilarity.toFixed(4)}`,
      );

      if (!passed) {
        console.log(
          `     retornou como relevante: ${results[0]?.title ?? "nada"}`,
        );
      }

      continue;
    }

    positiveTotal++;

    const position = results.findIndex(
      (r) =>
        r.document_name === evalCase.expectedDocument &&
        r.title === evalCase.expectedTitle,
    );

    const rank = position === -1 ? null : position + 1;
    const expectedSimilarity =
      position === -1 ? 0 : results[position].similarity;

    if (rank === 1) recallAt1++;
    if (rank !== null && rank <= 5) recallAt5++;
    if (rank !== null) reciprocalRankSum += 1 / rank;

    const status = rank === 1 ? "PASS" : "FAIL";

    console.log(
      `${status} | ${evalCase.name} | rank: ${rank ?? "-"} | ` +
        `esperado: ${expectedSimilarity.toFixed(4)} | top1: ${topSimilarity.toFixed(4)}`,
    );

    if (rank !== 1) {
      console.log(
        `     esperado: ${evalCase.expectedTitle} | veio: ${results[0]?.title ?? "nada"}`,
      );
    }
  }

  console.log(
    `\nRecall@1: ${recallAt1}/${positiveTotal} = ${(recallAt1 / positiveTotal).toFixed(2)}`,
  );
  console.log(
    `Recall@5: ${recallAt5}/${positiveTotal} = ${(recallAt5 / positiveTotal).toFixed(2)}`,
  );
  console.log(`MRR: ${(reciprocalRankSum / positiveTotal).toFixed(4)}`);

  if (negativeTotal > 0) {
    console.log(
      `Negativos: ${negativePassed}/${negativeTotal} = ${(negativePassed / negativeTotal).toFixed(2)}`,
    );
  }

  await db.close();
}

main().catch(async (error) => {
  console.error(error);
  await db.close();
  process.exit(1);
});
