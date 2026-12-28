import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { summarizeText } from "./summarizer.js";
import { textSummarizerPrompt } from "./prompts/text_summarizer_v1.0.0.js";

async function resolveFiles(paths: string[]): Promise<string[]> {
  const files: string[] = [];

  for (const path of paths) {
    const info = await stat(path);

    if (info.isDirectory()) {
      const entries = await readdir(path);
      const txtFiles = entries
        .filter((entry) => entry.toLowerCase().endsWith(".txt"))
        .sort()
        .map((entry) => join(path, entry));

      files.push(...txtFiles);
    } else {
      files.push(path);
    }
  }

  return files;
}

const paths = process.argv.slice(2);
const files = paths.length > 0 ? await resolveFiles(paths) : [];

const sources =
  files.length > 0
    ? await Promise.all(
        files.map(async (file) => ({
          name: file,
          content: await readFile(file, "utf-8"),
        })),
      )
    : [
        {
          name: "texto de exemplo embutido",
          content: `A prefeitura de Bocaiúva anunciou nesta segunda-feira o início das obras de
revitalização da praça central. O projeto, orçado em R$ 1,2 milhão, prevê nova
iluminação, reforma do coreto e plantio de 80 árvores. Segundo a secretaria de
obras, o prazo de conclusão é de seis meses e o comércio ao redor da praça
continuará funcionando durante a intervenção. Moradores ouvidos pela reportagem
apoiaram a reforma, mas cobraram fiscalização do cronograma.`,
        },
      ];

console.log(
  `Prompt: ${textSummarizerPrompt.name}_v${textSummarizerPrompt.version}`,
);
console.log(`Arquivos: ${sources.length}\n`);

for (const source of sources) {
  const textos = source.content
    .split(/^---$/m)
    .map((texto) => texto.trim())
    .filter((texto) => texto.length > 0);

  console.log(`=== ${source.name} (${textos.length} texto(s)) ===`);

  for (const [index, texto] of textos.entries()) {
    console.log(`--- Texto ${index + 1}/${textos.length} ---`);

    try {
      const result = await summarizeText(texto);

      console.log(`Título: ${result.titulo}`);
      console.log(`Resumo: ${result.resumo}`);
      console.log("Pontos-chave:");
      for (const ponto of result.pontos_chave) {
        console.log(`  - ${ponto}`);
      }
    } catch (error) {
      console.error(
        `Erro no texto ${index + 1} de ${source.name}:`,
        error instanceof Error ? error.message : error,
      );
    }

    console.log();
  }
}
