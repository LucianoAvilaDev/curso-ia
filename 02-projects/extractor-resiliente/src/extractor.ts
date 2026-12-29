import { z } from "zod";
import { prompt } from "./prompts/extractor_v1.2.0.js";

const config = {
  apiKey: process.env.LLM_API_KEY,
  baseUrl: process.env.LLM_BASE_URL ?? "https://api.groq.com/openai/v1",
  model: process.env.LLM_MODEL ?? "openai/gpt-oss-20b",
};

export const ExtractorSchema = z
  .object({
    nome: z.string().min(1).max(120).nullable(),
    email: z.string().email().nullable(),
    telefone: z
      .string()
      .regex(/^\d{10,11}$/)
      .nullable(),
    empresa: z.string().min(1).max(120).nullable(),
    intencao: z.enum([
      "comprar",
      "suporte",
      "reclamacao",
      "outro",
      "indefinido",
    ]),
    motivo: z.string().min(1).max(200),
  })
  .strict();

export type ExtractorOutput = z.infer<typeof ExtractorSchema>;

const FALLBACK: ExtractorOutput = {
  nome: null,
  email: null,
  telefone: null,
  empresa: null,
  intencao: "indefinido",
  motivo: "falha_validacao",
};

function checkBusinessRule(data: ExtractorOutput): string | null {
  if (data.intencao === "reclamacao" && !data.email && !data.telefone) {
    return "reclamacao_sem_contato";
  }
  return null;
}

type Status =
  | "ok"
  | "json_invalido"
  | "schema_invalido"
  | "regra_negocio"
  | "timeout"
  | "rate_limit"
  | "erro_api";

const PRICES: Record<string, { input: number; output: number }> = {
  "openai/gpt-oss-20b": { input: 0, output: 0 },
  "llama-3.3-70b-versatile": { input: 0.59, output: 0.79 },
};

export interface LLMCallLog {
  timestamp: string;
  promptName: string;
  promptVersion: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
  attempt: number;
  success: boolean;
  error?: string;
  errorDetails?: string[];
}

function logCall(entry: {
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
  attempt: number;
  status: Status;
  issues?: string[];
}) {
  const price = PRICES[config.model] ?? { input: 0, output: 0 };
  const log: LLMCallLog = {
    timestamp: new Date().toISOString(),
    promptName: prompt.name,
    promptVersion: prompt.version,
    model: config.model,
    inputTokens: entry.inputTokens,
    outputTokens: entry.outputTokens,
    costUsd:
      (entry.inputTokens / 1_000_000) * price.input +
      (entry.outputTokens / 1_000_000) * price.output,
    latencyMs: entry.latencyMs,
    attempt: entry.attempt,
    success: entry.status === "ok",
    ...(entry.status === "ok" ? {} : { error: entry.status }),
    ...(entry.issues?.length ? { errorDetails: entry.issues } : {}), // <-- CORREÇÃO 2
  };
  console.log(JSON.stringify(log));
}

class LlmError extends Error {
  constructor(
    message: string,
    public status: Status,
    public retryable: boolean,
    public retryAfterMs?: number,
  ) {
    super(message);
  }
}

function parseRetryAfter(res: Response): number | undefined {
  const header = res.headers.get("retry-after");
  if (!header) return undefined;
  const seconds = Number(header);
  if (!Number.isNaN(seconds)) return seconds * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function callOnce(user: string) {
  if (!config.apiKey)
    throw new LlmError("LLM_API_KEY ausente", "erro_api", false);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  const start = Date.now();
  try {
    const res = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: user },
        ],
      }),
    });
    if (res.status === 429)
      throw new LlmError(
        "rate limit",
        "rate_limit",
        true,
        parseRetryAfter(res),
      );
    if (res.status >= 500)
      throw new LlmError(`api ${res.status}`, "erro_api", true);
    if (!res.ok)
      throw new LlmError(
        `api ${res.status}: ${await res.text()}`,
        "erro_api",
        false,
      );
    const json = (await res.json()) as any;
    return {
      content: (json.choices[0].message.content ?? "") as string,
      inputTokens: json.usage?.prompt_tokens ?? 0,
      outputTokens: json.usage?.completion_tokens ?? 0,
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    if (err instanceof LlmError) throw err;
    if ((err as Error).name === "AbortError")
      throw new LlmError("timeout 15s", "timeout", true);
    throw new LlmError(String(err), "erro_api", true);
  } finally {
    clearTimeout(timer);
  }
}

async function callLlm(user: string) {
  let lastError: LlmError | undefined;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await callOnce(user);
    } catch (err) {
      lastError = err as LlmError;
      if (!lastError.retryable || attempt === 3) throw lastError;
      const backoff = Math.min(1000 * 2 ** attempt, 8000) + Math.random() * 500;
      await sleep(Math.max(backoff, lastError.retryAfterMs ?? 0));
    }
  }
  throw lastError;
}

type ParseResult =
  | { ok: true; data: ExtractorOutput }
  | { ok: false; status: Status; error: string; issues: string[] };

function parseAndValidate(raw: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      status: "json_invalido",
      error: "json_invalido",
      issues: ["resposta não é JSON válido"],
    };
  }
  const result = ExtractorSchema.safeParse(json);
  if (!result.success) {
    const issues = result.error.issues.map(
      (i) => `${i.path.join(".")}: ${i.message}`,
    );
    return {
      ok: false,
      status: "schema_invalido",
      error: "schema_invalido",
      issues,
    };
  }
  const ruleError = checkBusinessRule(result.data);
  if (ruleError)
    return {
      ok: false,
      status: "regra_negocio",
      error: ruleError,
      issues: [ruleError],
    };
  return { ok: true, data: result.data };
}

export interface ExtractResult {
  data: ExtractorOutput;
  ok: boolean;
  attempts: number;
}

export async function extract(text: string): Promise<ExtractResult> {
  let userPrompt = text;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const start = Date.now();
    try {
      const res = await callLlm(userPrompt);
      const parsed = parseAndValidate(res.content);
      logCall({
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        latencyMs: res.latencyMs,
        attempt,
        status: parsed.ok ? "ok" : parsed.status,
        issues: parsed.ok ? undefined : parsed.issues,
      });
      if (parsed.ok) return { data: parsed.data, ok: true, attempts: attempt };
      userPrompt = `Sua saída anterior foi inválida e foi rejeitada pelo sistema.

SAÍDA ANTERIOR:
${res.content}

ERROS:
${parsed.issues.map((i) => `- ${i}`).join("\n")}

TEXTO ORIGINAL:
${text}

Corrija apenas esses campos.
Devolva somente o JSON válido, sem texto antes ou depois.`;
    } catch (err) {
      logCall({
        inputTokens: 0,
        outputTokens: 0,
        latencyMs: Date.now() - start,
        attempt,
        status: err instanceof LlmError ? err.status : "erro_api",
      });
      break;
    }
  }
  return { data: FALLBACK, ok: false, attempts: 2 };
}
