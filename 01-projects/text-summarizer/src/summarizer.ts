import "dotenv/config";
import { z } from "zod";
import { textSummarizerPrompt } from "./prompts/text_summarizer_v1.0.0.js";

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

const OutputSchema = z.object({
  titulo: z
    .string()
    .min(1)
    .refine((value) => countWords(value) <= 10, {
      message: "titulo deve ter no máximo 10 palavras",
    }),
  resumo: z
    .string()
    .min(1)
    .refine((value) => countWords(value) <= 60, {
      message: "resumo deve ter no máximo 60 palavras",
    }),
  pontos_chave: z
    .array(
      z
        .string()
        .min(1)
        .refine((value) => countWords(value) <= 15, {
          message: "cada ponto-chave deve ter no máximo 15 palavras",
        }),
    )
    .min(1)
    .max(5),
});

export type Summary = z.infer<typeof OutputSchema>;

export async function summarizeText(texto: string): Promise<Summary> {
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = process.env.LLM_BASE_URL;
  const model = process.env.LLM_MODEL;

  if (!apiKey || !baseUrl || !model) {
    throw new Error("Faltam LLM_API_KEY, LLM_BASE_URL ou LLM_MODEL no .env");
  }

  if (texto.trim().length === 0) {
    throw new Error("Texto vazio: nada para resumir");
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: textSummarizerPrompt.temperature,
      messages: [
        { role: "system", content: textSummarizerPrompt.system },
        { role: "user", content: textSummarizerPrompt.buildUserPrompt(texto) },
      ],
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Erro na API ${response.status}: ${text}`);
  }

  const data = (await response.json()) as any;
  const content: string = data.choices?.[0]?.message?.content ?? "";

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error(`LLM não retornou JSON válido. Recebido: ${content}`);
  }

  return OutputSchema.parse(parsed);
}
