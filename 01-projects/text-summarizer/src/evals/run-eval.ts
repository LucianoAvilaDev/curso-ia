import { summarizeText } from "../summarizer.js";
import { cases } from "./cases.js";
import { textSummarizerPrompt } from "../prompts/text_summarizer_v1.0.0.js";

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

let passedCases = 0;
let passedChecks = 0;
let totalChecks = 0;

console.log(
  `Eval: ${textSummarizerPrompt.name}_v${textSummarizerPrompt.version}\n`,
);

for (const testCase of cases) {
  const failures: string[] = [];

  try {
    const result = await summarizeText(testCase.texto);
    const fullText = [result.titulo, result.resumo, ...result.pontos_chave]
      .join(" ")
      .toLowerCase();

    for (const term of testCase.mustContain) {
      totalChecks++;
      if (fullText.includes(term.toLowerCase())) {
        passedChecks++;
      } else {
        failures.push(`faltou o fato obrigatório: "${term}"`);
      }
    }

    for (const term of testCase.mustNotContain) {
      totalChecks++;
      if (!fullText.includes(term.toLowerCase())) {
        passedChecks++;
      } else {
        failures.push(`apareceu termo proibido: "${term}"`);
      }
    }

    totalChecks++;
    if (countWords(result.resumo) <= 60) {
      passedChecks++;
    } else {
      failures.push(
        `resumo com ${countWords(result.resumo)} palavras, limite é 60`,
      );
    }

    totalChecks++;
    if (result.pontos_chave.length >= 1 && result.pontos_chave.length <= 5) {
      passedChecks++;
    } else {
      failures.push(`pontos_chave com ${result.pontos_chave.length} itens`);
    }
  } catch (error) {
    totalChecks++;
    failures.push(error instanceof Error ? error.message : String(error));
  }

  if (failures.length === 0) passedCases++;

  console.log(`${failures.length === 0 ? "PASS" : "FAIL"} | ${testCase.name}`);
  for (const failure of failures) {
    console.log(`     ${failure}`);
  }
}

console.log(`\nCasos: ${passedCases}/${cases.length}`);
console.log(
  `Verificações: ${passedChecks}/${totalChecks} (${Math.round((passedChecks / totalChecks) * 100)}%)`,
);
