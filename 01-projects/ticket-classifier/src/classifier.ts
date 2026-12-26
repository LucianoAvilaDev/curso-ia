import "dotenv/config";
import { z } from "zod";
import { ticketClassifierPrompt } from "./prompts/ticket_classifier_v1.0.0.js";

const OutputSchema = z.object({
  urgencia: z.enum(["critica", "alta", "media", "baixa", "indefinido"]),
  motivo: z.string().min(1),
});

export type Classification = z.infer<typeof OutputSchema>;

export async function classifyTicket(ticket: string): Promise<Classification> {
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
      temperature: ticketClassifierPrompt.temperature,
      messages: [
        { role: "system", content: ticketClassifierPrompt.system },
        {
          role: "user",
          content: ticketClassifierPrompt.buildUserPrompt(ticket),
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
