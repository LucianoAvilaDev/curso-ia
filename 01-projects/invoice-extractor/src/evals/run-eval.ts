import { extractInvoice } from "../extractor.js";
import { cases } from "./cases.js";
import { invoiceExtractorPrompt } from "../prompts/invoice_extractor_v1.1.0.js";

let passedCases = 0;
let passedFields = 0;
let totalFields = 0;

console.log(
  `Eval: ${invoiceExtractorPrompt.name}_v${invoiceExtractorPrompt.version}\n`,
);

for (const testCase of cases) {
  const result = await extractInvoice(testCase.documento);
  const fields = Object.keys(
    testCase.expected,
  ) as (keyof typeof testCase.expected)[];
  const wrong = fields.filter(
    (field) => result[field] !== testCase.expected[field],
  );

  totalFields += fields.length;
  passedFields += fields.length - wrong.length;
  if (wrong.length === 0) passedCases++;

  console.log(`${wrong.length === 0 ? "PASS" : "FAIL"} | ${testCase.name}`);

  for (const field of wrong) {
    console.log(
      `     ${field}: esperado=${JSON.stringify(testCase.expected[field])} obtido=${JSON.stringify(result[field])}`,
    );
  }
}

console.log(`\nCasos: ${passedCases}/${cases.length}`);
console.log(
  `Campos: ${passedFields}/${totalFields} (${Math.round((passedFields / totalFields) * 100)}%)`,
);
