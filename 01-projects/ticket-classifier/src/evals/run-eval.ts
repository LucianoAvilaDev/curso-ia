import { classifyTicket } from "../classifier.js";
import { cases } from "./cases.js";
import { ticketClassifierPrompt } from "../prompts/ticket_classifier_v1.0.0.js";

let passed = 0;

console.log(
  `Eval: ${ticketClassifierPrompt.name}_v${ticketClassifierPrompt.version}\n`,
);

for (const testCase of cases) {
  const result = await classifyTicket(testCase.ticket);
  const ok = result.urgencia === testCase.expected;
  if (ok) passed++;

  console.log(
    `${ok ? "PASS" : "FAIL"} | esperado=${testCase.expected} obtido=${result.urgencia} | ${testCase.ticket}`,
  );
  if (!ok) console.log(`     motivo do modelo: ${result.motivo}`);
}

console.log(
  `\nResultado: ${passed}/${cases.length} (${Math.round((passed / cases.length) * 100)}%)`,
);
