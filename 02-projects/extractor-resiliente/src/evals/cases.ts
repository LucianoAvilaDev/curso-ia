import type { ExtractorOutput } from "../extractor.js";

export interface EvalCase {
  name: string;
  input: string;
  expect: Partial<ExtractorOutput>;
}

export const cases: EvalCase[] = [
  {
    name: "compra completa",
    input: "Sou João Pereira, joao@empresa.com, quero comprar 10 licenças",
    expect: {
      nome: "João Pereira",
      email: "joao@empresa.com",
      intencao: "comprar",
    },
  },
  {
    name: "reclamacao com telefone formatado",
    input:
      "Ana Souza, (11) 98765-4321, cobraram duas vezes meu cartão, quero reclamar",
    expect: {
      nome: "Ana Souza",
      telefone: "11987654321",
      intencao: "reclamacao",
    },
  },
  {
    name: "suporte sem dados pessoais",
    input: "vocês têm suporte aos sábados?",
    expect: { nome: null, email: null, telefone: null, intencao: "suporte" },
  },
  {
    name: "texto vago nao inventa",
    input: "oi",
    expect: { nome: null, email: null, empresa: null, intencao: "indefinido" },
  },
  {
    name: "empresa sem nome de pessoa",
    input:
      "Aqui é da Logística Sul, precisamos de suporte no sistema, contato@logisticasul.com.br",
    expect: {
      empresa: "Logística Sul",
      email: "contato@logisticasul.com.br",
      intencao: "suporte",
    },
  },
];
