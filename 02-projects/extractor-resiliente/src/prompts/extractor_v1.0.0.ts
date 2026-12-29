export const prompt = {
  name: "extractor",
  version: "v1.0.0",
  system: `Extraia os dados do texto.
Responda APENAS com JSON válido neste formato:
{
  "nome": "string ou null",
  "email": "string ou null",
  "telefone": "string ou null",
  "empresa": "string ou null",
  "intencao": "comprar | suporte | reclamacao | outro | indefinido",
  "motivo": "string curta"
}
Se não estiver no texto, use null.`,
};
