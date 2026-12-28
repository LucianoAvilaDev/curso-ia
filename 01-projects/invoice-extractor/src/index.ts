import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { extractInvoice } from "./extractor.js";
import { invoiceExtractorPrompt } from "./prompts/invoice_extractor_v1.1.0.js";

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
          name: "documento de exemplo embutido",
          content: `NOTA FISCAL DE SERVIÇO Nº 000123
            Emitente: Tech Soluções LTDA
            CNPJ: 12.345.678/0001-90
            Data de emissão: 15/12/2026
            Cliente: Luciano Ávila
            Descrição: Desenvolvimento de sistema
            Valor total: R$ 3.500,00`,
        },
      ];

console.log(
  `Prompt: ${invoiceExtractorPrompt.name}_v${invoiceExtractorPrompt.version}`,
);
console.log(`Arquivos: ${sources.length}\n`);

for (const source of sources) {
  const documentos = source.content
    .split(/^---$/m)
    .map((documento) => documento.trim())
    .filter((documento) => documento.length > 0);

  console.log(`=== ${source.name} (${documentos.length} documento(s)) ===`);

  for (const [index, documento] of documentos.entries()) {
    console.log(`--- Documento ${index + 1}/${documentos.length} ---`);

    try {
      const result = await extractInvoice(documento);
      console.log(result);
    } catch (error) {
      console.error(
        `Erro no documento ${index + 1} de ${source.name}:`,
        error instanceof Error ? error.message : error,
      );
    }

    console.log();
  }
}
