# Saída estruturada e validação

- **Objetivo**: IA que seu sistema consegue consumir sem quebrar.

## JSON Mode vs Structured Outputs vs Function Calling

- **JSON Mode**:
  - Você manda na api **response_format: { type: "json_object" }**.
  - Garante que será um JSON sintaticamente válido.
  - Não garante que chaves, tipos e enums no retorno existem.
  - Você precisa escrever a palavra _JSON_ no prompt e especificar o valor esperado.
  - Use quando o modelo não suporta Structured Outputs ou se você for validar com Zod de qualquer jeito.
- **Structured Outputs**:
  - Você manda o schema junto:

  ```js
    response_format: {
        type: "json_schema",
        json_schema: {
            name: "classificacao",
            strict: true,
            schema: {
                type: "object",
                properties: {
                    classe: { type: "string", enum: ["financeiro", "tecnico", "comercial", "indefinido"] },
                    motivo: { type: "string" }
                },
                required: ["classe", "motivo"],
                additionalProperties: false
            }
        }
    }
  ```

  - Garantia maior de retorno correto.
  - Não garante que a semântica do retorno estará correta.
  - Nem todo modelo suporta, logo é necessário checar antes de usar.
  - Complexidade de restrições no modo _strict_.
  - Structured Objects garante forma, Zod garante regra e Eval garante acerto.

- **Function calling** ou **Tool Calling**:
  - Não pede resposta, você dá ao modelo uma função que ele pode usar.
  - É definido no campo **tools[]**

  ```ts
  tools: [
    {
      type: "function",
      function: {
        name: "classificar_ticket",
        description: "Classifica um ticket de suporte",
        parameters: {
          /* mesmo JSON Schema de cima */
        },
      },
    },
  ];
  ```

  - O modelo devolve função com argumentos, então vc devolve os argumentos e ela responde.

  ```text
    ENTRADA 1: sua pergunta + ensinando como pedir ajuda
    SAÍDA 1:   ela pede ajuda

    ENTRADA 2: você entrega o resultado
    SAÍDA 2:   ela responde a pergunta
  ```

## Schema com Zod ou JSON Schema

- **Zod** é a fonte da verdade. Dele nasce o tipo TypeScript, a validação em runtime e, se precisar, o JSON Schema.
- As 3 confusões que geram bug:
  ```ts
  telefone: z.string(); // obrigatório, nunca null. Modelo inventa se não tiver.
  telefone: z.string().nullable(); // chave obrigatória, valor pode ser null. CORRETO para extração.
  telefone: z.string().optional(); // chave pode nem vir. Ruim: você não sabe se ele procurou e não achou, ou esqueceu.
  ```
- **Regra de extração**: toda chave sempre presente, ausência vira _null_.
- Schema profissional do extrator:

  ```ts
  import { z } from "zod";

  export const ExtractorSchema = z
    .object({
      nome: z.string().min(1).max(120).nullable(),
      email: z.string().email().nullable(),
      telefone: z.string().min(8).max(20).nullable(),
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
    .strict(); // rejeita chave inventada

  export type ExtractorOutput = z.infer<typeof ExtractorSchema>;
  ```

  - **.strict()**: sem isso, Zod ignora chave extra silenciosamente. Com isso, { nome, email, cpf_inventado } falha. Você quer falhar.
  - **enum fechado**: nunca z.string() para categoria. String livre é convite para "Financeiro", "finanças", "cobrança".
  - **min/max**: impede motivo vazio e texto gigante que estoura seu banco e seu custo.
  - **.email()**: validação de formato é regra sua, provedor não garante.
  - **motivo obrigatório**: é sua auditabilidade da Fase 1, agora dentro do contrato.

- **Validação cruzada**:
  - Não é schema, é regra de negócio. Camada separada.
  - Vai depois, com superRefine ou regra de negócio.

## Validação, Retry e Fallback

- **Pipeline em camadas**: como uma linha de montagem, vai executando comandos até refinar a saída.

  ```ts
  function parseAndValidate(raw: string) {
    let json: unknown;
    try {
      json = JSON.parse(raw); // camada 1: sintaxe
    } catch {
      return { ok: false as const, error: "json_invalido" };
    }

    const result = ExtractorSchema.safeParse(json); // camada 2: schema
    if (!result.success) {
      return {
        ok: false as const,
        error: "schema_invalido",
        issues: result.error.issues,
      };
    }

    return { ok: true as const, data: result.data }; // camada 3: regra de negócio depois
  }
  ```

  - Nunca use _Schema.parse()_ sem try em produção, ele lança exceção.
  - O _safeParse_ te dá controle.

- **Retry**:
  - **Retry cego**: chama a mesma função de novo torcendo para dar certo.
    - Funciona para falha aleatória.
    - Desperdiça token.
  - **Repair**: devolver o erro para o modelo corrigir. Muito mais eficaz:

  ```text
    Sua saída anterior foi inválida e foi rejeitada pelo sistema.

    SAÍDA ANTERIOR:
    {"nome": "Luciano", "idade": "trinta", "email": "luciano"}

    ERROS:
    - idade: Expected number, received string
    - email: Invalid email

    Corrija apenas esses campos.
    Devolva somente o JSON válido, sem texto antes ou depois.
  ```

- **Política profissional**
  - Tentativa 1: chamada normal, temperature baixa (0 a 0.2 para extração)
  - Falhou schema: 1 repair com o erro do Zod
  - Falhou de novo: fallback
  - Nunca: loop infinito
  - Máximo 2, no máximo 3 tentativas. Cada retry custa token e latência.

- **Fallback**:
  - É o que acontece quando atinge o limite de quantidade dos _retry_.
  - Não é retornar qualquer coisa, é comportamento predefinido.
  - Fallback bom é seguro e visível. Nunca com dado inventado.

## Tratamento de Erro

- Separa por origem, porque a reação é diferente:
  - Timeout (504): rede ou provedor lento, use retry com _backoff_ - intervalo de tempo entre tentativas - e limite de tentativas.
  - Rate Limit (429): estourou a cota, requer uma espera maior ou um try-after.
  - Servidor fora do ar (300/503): faz retry com backoff exponencial.
  - Bad request (400): prompt ou schema errado. Não faz retry. Corrija o código.
  - Não autenticado, não autorizado (401/403): chave inválida ou sem permissão. Não faz retry e alerta o usuário
- Backoff exponencial com jitter:
  - Cada cliente aguardará um tempo diferente gerado aleatoriamente para fazer retry.
  - Fórmula: **Math.min(1000 \* 2 ** attempt, 8000) + Math.random() \* 500\*\*.
  - Serve para evitar derrubar o servidor com muitos retries simultâneos
- Timeout deve ser sempre explícito: O tempo é definido pelo produto.
  - Chat interativo: 10 a 20 segundos.
  - Job em background: 60 segundos.
  - Necessário valor fixo por produto para produzir SLA concreto.

## Log de Tokens, Custo e Latência

- É o retorno que mostra o desempenho da chamada.
- Sem log você não sabe avaliar se o modelo está melhorando ou piorando.
- Os tokens vem no campo _usage_ da resposta.

- **Custo:**
  - Saída e entrada possuem custos diferentes.
  - Custo geralmente é por milhões de tokens.
  - Fórmula: **(inputTokens / 1*000_000) * priceInputPerMillion + (outputTokens / 1*000_000) * priceOutputPerMillion**;
- **Latência**: é o tempo de espera entre enviar a chamada e receber a resposta.
  - É medida no código e não na API.

  ```ts
  const start = Date.now();
  const response = await callLLM(texto);
  const latencyMs = Date.now() - start; // ex: 1840
  ```

  - Usuário não quer esperar 8 segundos por uma resposta, ele quer "instantânea".
  - Quando a altência sobe, você p´recisa saber antes do cliente reclamar.
  - A média não é confiável. Use o **p95** - percentil 95%. É posição na fila.
    - Faz-se uma amostragem de análise de latências de uma quantidade x de chamadas.
    - Ordene-as de mais rápida a mais demorada.
    - Pegue a latência que está na posição que equivale a 95% da amostragem. Ex: em 100 amostras a posição seria a 95ª.
    - Fórmula: **ceil(0,95 x quantidade)** onde _ceil_ é o arredondamento da posição para cima.

    ```
    Posição 1:   0,8s   <- mais rápida
    Posição 2:   0,9s
    Posição 3:   0,9s
    ...
    Posição 50:  1,8s   <- meio da fila, isso é a mediana (p50)
    ...
    Posição 95:  4,2s   <- aqui o p95
    Posição 96:  5,1s
    Posição 97:  6,0s
    Posição 98:  8,3s
    Posição 99:  12,0s
    Posição 100: 20,0s  <- mais lenta
    ```

    - Leitura correta: "95% dos usuários esperaram até 4,2s. Os 5% mais azarados esperaram mais que isso.".
    - Valores que vai se deparar:
      ```text
      p50 = mediana. Metade foi mais rápido, metade mais lento. Usuário típico.
      p95 = padrão de mercado pra SLA e monitoramento.
      p99 = cauda longa. Os 1% piores. Importa em sistema grande, porque 1% de 1 milhão é 10 mil pessoas.
      ```

- **Log profissional**: o log profissional tem esse formato.

  ```ts
  interface LLMCallLog {
    timestamp: string;
    promptName: string; // "ticket_classifier"
    promptVersion: string; // "v1.2.0"
    model: string; // "llama-3.3-70b-versatile"
    inputTokens: number;
    outputTokens: number;
    costUsd: number;
    latencyMs: number;
    attempt: number; // 1 = primeira, 2 = retry
    success: boolean; // passou na validação?
    error?: string; // "schema_invalido", "rate_limit"
  }
  ```

  - Exemplo real de retorno:

  ```json
  {
    "timestamp": "2026-12-29T08:45:00-03:00",
    "promptName": "ticket_classifier",
    "promptVersion": "v1.2.0",
    "model": "llama-3.3-70b-versatile",
    "inputTokens": 342,
    "outputTokens": 28,
    "costUsd": 0.000223,
    "latencyMs": 1840,
    "attempt": 1,
    "success": true
  }
  ```

  - Em código, dentro do pipeline:

  ```ts
  const PRICES: Record<string, { input: number; output: number }> = {
    "llama-3.3-70b-versatile": { input: 0.59, output: 0.79 }, // por 1M tokens
  };

  async function callLLMLogged(texto: string, attempt = 1) {
    const start = Date.now();
    const model = "llama-3.3-70b-versatile";

    try {
      const response = await groq.chat.completions.create({
        model,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: texto },
        ],
        temperature: 0.2,
      });

      const latencyMs = Date.now() - start;
      const inputTokens = response.usage?.prompt_tokens ?? 0;
      const outputTokens = response.usage?.completion_tokens ?? 0;
      const price = PRICES[model];
      const costUsd =
        (inputTokens / 1_000_000) * price.input +
        (outputTokens / 1_000_000) * price.output;

      console.log(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          promptName: "ticket_classifier",
          promptVersion: "v1.2.0",
          model,
          inputTokens,
          outputTokens,
          costUsd,
          latencyMs,
          attempt,
          success: true,
        }),
      );

      return response.choices[0].message.content ?? "";
    } catch (err: any) {
      console.log(
        JSON.stringify({
          timestamp: new Date().toISOString(),
          promptName: "ticket_classifier",
          promptVersion: "v1.2.0",
          model,
          latencyMs: Date.now() - start,
          attempt,
          success: false,
          error: err.status === 429 ? "rate_limit" : "api_error",
        }),
      );
      throw err;
    }
  }
  ```

  - **Tokens** = quanto texto entrou e saiu, é a unidade de cobrança
  - **Custo** = tokens x preço, separado entrada e saída, soma retry junto
  - **Latência** = quanto demorou, olha p95 e não só média
  - **Log** = 1 registro estruturado por chamada, com versão do prompt

## Entregas da fase 2

- **Entrega**: API que recebe texto e devolve JSON validado sempre, mesmo quando o modelo erra.
