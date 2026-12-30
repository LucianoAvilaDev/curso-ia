import { searchConfig } from "./configs/index.js";
import { db, initDb } from "./db.js";
import { searchInputSchema, formatZodError } from "./schemas.js";
import { searchChunks } from "./search-service.js";

async function main(): Promise<void> {
  const rawQuestion = process.argv.slice(2).join(" ");

  const inputResult = searchInputSchema.safeParse({
    question: rawQuestion,
    limit: searchConfig.search.limit,
  });

  if (!inputResult.success) {
    console.error(formatZodError(inputResult.error));
    console.error('Uso: pnpm query "sua pergunta aqui"');
    process.exit(1);
  }

  const { question, limit } = inputResult.data;

  await initDb();
  const results = await searchChunks(question, limit);

  console.log(`\nConfig: ${searchConfig.version}`);
  console.log(`Pergunta: ${question}\n`);

  if (results.length === 0) {
    console.log("Nenhum chunk encontrado. Você rodou pnpm ingest?");
  }

  results.forEach((row, index) => {
    console.log(`--- #${index + 1} | similarity: ${row.similarity.toFixed(4)}`);
    console.log(
      `Documento: ${row.document_name} | Título: ${row.title ?? "-"}`,
    );
    console.log(row.content.slice(0, 600));
    console.log();
  });

  await db.close();
}

main().catch(async (error) => {
  console.error(error);
  await db.close();
  process.exit(1);
});
