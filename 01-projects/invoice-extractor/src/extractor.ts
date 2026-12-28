import "dotenv/config";
import { z } from "zod";
import { invoiceExtractorPrompt } from "./prompts/invoice_extractor_v1.1.0.js";

const OutputSchema = z.object({
  cnpj_emitente: z
    .string()
    .regex(/^\d{14}$/)
    .nullable(),
  numero_nota: z.string().min(1).nullable(),
  data_emissao: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  valor_total: z.number().nonnegative().nullable(),
  cliente_nome: z.string().min(1).nullable(),
});

export type Invoice = z.infer<typeof OutputSchema>;

export async function extractInvoice(documento: string): Promise<Invoice> {
  const apiKey = process.env.LLM_API_KEY;
  const baseUrl = process.env.LLM_BASE_URL;
  const model = process.env.LLM_MODEL;

  if (!apiKey || !baseUrl || !model) {
    throw new Error("Faltam LLM_API_KEY, LLM_BASE_URL ou LLM_MODEL no .env");
  }

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: invoiceExtractorPrompt.temperature,
      messages: [
        { role: "system", content: invoiceExtractorPrompt.system },
        {
          role: "user",
          content: invoiceExtractorPrompt.buildUserPrompt(documento),
        },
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
