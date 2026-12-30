import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { db, initDb, toVectorLiteral, saveIngestionInfo } from "./db.js";
import { chunkMarkdown } from "./chunk.js";
import { embed } from "./embed.js";
import { chunkSchema, formatZodError } from "./schemas.js";
import { searchConfig } from "./configs/index.js";

function buildEmbeddingText(title: string, content: string): string {
  const includeTitle = searchConfig.embedding?.includeTitle ?? false;

  if (!includeTitle) {
    return content;
  }

  if (content.trimStart().startsWith(title)) {
    return content;
  }

  return `${title}\n\n${content}`;
}

async function main(): Promise<void> {
  await initDb();

  const docsDir = path.resolve("docs");
  const files = (await readdir(docsDir)).filter((f) => f.endsWith(".md"));

  if (files.length === 0) {
    throw new Error("Nenhum arquivo .md encontrado em docs/");
  }

  await db.exec(`TRUNCATE TABLE chunks;`);

  let total = 0;
  let ignored = 0;

  for (const file of files) {
    const markdown = await readFile(path.join(docsDir, file), "utf-8");
    const chunks = chunkMarkdown(markdown);

    console.log(`${file}: ${chunks.length} chunks`);

    for (const chunk of chunks) {
      const chunkResult = chunkSchema.safeParse(chunk);

      if (!chunkResult.success) {
        console.warn(
          `Chunk ignorado em ${file} #${chunk.chunkIndex}:\n${formatZodError(chunkResult.error)}`,
        );
        ignored++;
        continue;
      }

      const validChunk = chunkResult.data;
      const embeddingText = buildEmbeddingText(
        validChunk.title ?? "",
        validChunk.content,
      );
      const embedding = await embed(embeddingText);

      await db.query(
        `INSERT INTO chunks (document_name, title, chunk_index, content, embedding)
         VALUES ($1, $2, $3, $4, $5::vector)`,
        [
          file,
          validChunk.title,
          validChunk.chunkIndex,
          validChunk.content,
          toVectorLiteral(embedding),
        ],
      );

      total++;
    }
  }

  await saveIngestionInfo(total);

  console.log(
    `Ingestão concluída: ${total} chunks salvos, ${ignored} ignorados.`,
  );
  console.log(`Versão registrada: ${searchConfig.version}`);
  await db.close();
}

main().catch(async (error) => {
  console.error(error);
  await db.close();
  process.exit(1);
});
