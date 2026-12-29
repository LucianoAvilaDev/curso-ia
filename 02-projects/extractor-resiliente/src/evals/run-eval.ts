import "dotenv/config";
import { extract } from "../extractor.js";
import { cases } from "./cases.js";

let passedCases = 0;
let passedFields = 0;
let totalFields = 0;
let firstAttemptOk = 0;
const latencies: number[] = [];

for (const c of cases) {
  const start = Date.now();
  const { data, ok, attempts } = await extract(c.input);
  latencies.push(Date.now() - start);
  if (ok && attempts === 1) firstAttemptOk++;

  const entries = Object.entries(c.expect);
  totalFields += entries.length;
  const failures = entries.filter(
    ([k, v]) => (data as Record<string, unknown>)[k] !== v,
  );
  passedFields += ok ? entries.length - failures.length : 0;

  const passed = ok && failures.length === 0;
  if (passed) passedCases++;
  console.log(
    `${passed ? "PASS" : "FAIL"} | ${c.name} | tentativas: ${attempts}`,
  );
  for (const [k, v] of failures) {
    console.log(
      `  ${k}: esperado ${JSON.stringify(v)}, obtido ${JSON.stringify((data as Record<string, unknown>)[k])}`,
    );
  }
}

const sorted = [...latencies].sort((a, b) => a - b);
const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1];
const pct = totalFields ? Math.round((passedFields / totalFields) * 100) : 0;

console.log(`\nCasos: ${passedCases}/${cases.length}`);
console.log(`Campos: ${passedFields}/${totalFields} (${pct}%)`);
console.log(`Schema válido na 1ª tentativa: ${firstAttemptOk}/${cases.length}`);
console.log(`Latência p95: ${p95}ms`);
