export const cases = [
  { ticket: "Sistema fora do ar para toda a empresa", expected: "critica" },
  { ticket: "Fui cobrado duas vezes no cartão", expected: "critica" },
  {
    ticket:
      "Não consigo finalizar compra, botão não responde e não há outra forma",
    expected: "alta",
  },
  {
    ticket:
      "Relatório mensal não gera, mas o semanal funciona como alternativa",
    expected: "media",
  },
  { ticket: "Erro de ortografia na tela inicial", expected: "baixa" },
  { ticket: "Vocês têm plano anual?", expected: "baixa" },
  { ticket: "Deu erro", expected: "indefinido" },
  {
    ticket:
      "Não consigo logar só na minha conta, senha correta e sem alternativa",
    expected: "alta",
  },
] as const;
