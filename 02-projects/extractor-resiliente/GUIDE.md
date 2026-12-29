# Guia do projeto

Como o `extractor-resiliente` foi feito, arquivo por arquivo, e o
porquê de cada decisão. Este é o projeto de fechamento da
**Fase 2 - Saída Estruturada e Validação**.

Objetivo da fase: **IA que seu sistema consegue consumir.**
Não é IA que responde bonito, é IA que vira função confiável dentro
do código: entra texto, sai objeto tipado, ou sai erro tratado.

## A ideia central

Prompt bonito não é garantia. LLM gera o próximo token mais
provável, ele não gera JSON por obrigação. Pedir "responda só JSON"
aumenta a chance de vir JSON, não elimina a chance de vir errado.

Por isso a saída passa por camadas, e cada camada pega um tipo
diferente de erro:

```text
texto
  -> prompt versionado
  -> modelo em JSON Mode, com timeout de 15s
  -> JSON.parse            camada 1: sintaxe
  -> Zod strict            camada 2: schema
  -> regra de negócio      camada 3: regra
  -> objeto tipado
  -> falhou: 1 repair com o erro, depois fallback
  -> sempre: log de tokens, custo, latência e status
```

Guarde a separação: **parse não é schema, schema não é regra de
negócio, e nenhum dos três é acerto.** Um JSON pode parsear, passar
no schema, passar na regra e ainda assim estar semanticamente
errado. Quem mede acerto é o eval, não a validação.

## Os 5 blocos da fase, e onde cada um está no código

### 1. JSON Mode, Structured Outputs e Function Calling

São três mecanismos diferentes:

- **JSON Mode**, usado aqui via
  `response_format: { type: "json_object" }`: garante JSON
  parseável. Não garante chave, tipo nem valor permitido.
  No Groq, a palavra JSON precisa aparecer no prompt.
- **Structured Outputs**: você envia o schema junto e o provedor
  restringe a geração para caber nele. Garante a forma, não o
  acerto. Nem todo modelo suporta, e o schema aceito tem restrições,
  ex: tudo obrigatório e `additionalProperties: false`.
- **Function Calling**: o modelo escolhe uma função e devolve os
  argumentos. Serve quando a saída é uma ação ou uma escolha entre
  ações, ex: `buscar_pedido`, `criar_agendamento`. Para extração,
  onde a saída é sempre o mesmo objeto, é exagero.

Decisão deste projeto: JSON Mode mais validação com Zod, porque
funciona em qualquer modelo compatível e a regra fica no nosso
código, não no provedor. Mesmo com Structured Outputs, a validação
com Zod continuaria existindo.

### 2. Schema com Zod

O schema em `src/extractor.ts` é o contrato e a fonte da verdade.
Dele nasce o tipo TypeScript com `z.infer`, então tipo e validação
nunca dessincronizam.

Decisões dentro dele:

- **Campo ausente é `nullable`, não `optional`.** Com `optional` a
  chave pode nem vir, e você não sabe se o modelo procurou e não
  achou ou se ele esqueceu. Com `nullable` a chave sempre vem, e
  `null` significa "procurei, não tinha". É também a válvula que
  impede invenção: sem saída para ausência, o modelo inventa um
  telefone para preencher a chave obrigatória.
- **`intencao` é enum fechado, nunca string livre.** String livre
  devolve `Comprar`, `compra`, `vendas`, e seu `switch` quebra em
  silêncio.
- **`.strict()`** rejeita chave que não está no contrato. Sem ele, o
  Zod ignora chave extra calado, e campo inventado passa despercebido.
- **Formato no prompt é igual ao formato no schema.** Telefone só
  dígitos nos dois lugares. Quando divergem, a validação rejeita
  resposta certa e você paga repair à toa. Foi exatamente o defeito
  da v1.0.0 do prompt.
- **Limite de tamanho** em `nome`, `empresa` e `motivo` impede texto
  gigante entrando no banco e estourando custo.

O que o schema não expressa vai para a camada seguinte. Reclamação
sem nenhum contato é estruturalmente válida e operacionalmente
inútil, então `checkBusinessRule` rejeita como
`reclamacao_sem_contato`.

### 3. Validação, retry e fallback

`parseAndValidate` usa `safeParse`, nunca `parse` solto, porque
`parse` lança exceção e exceção vazando quebra quem chamou.
`safeParse` devolve sucesso ou erro como valor, e o código decide.

Quando a validação falha, existem dois tipos de nova tentativa:

- **Retry cego**: chamar de novo igual, torcendo. Serve para falha
  aleatória, desperdiça token em falha sistemática.
- **Repair**, usado aqui: devolver a resposta anterior junto com o
  erro exato do Zod, ex: `telefone: Invalid`, e pedir a correção.
  O modelo corrige o que errou em vez de sortear outra resposta.

Política: 1 tentativa normal, 1 repair, depois fallback. Nunca loop
infinito, porque cada volta custa token e latência, e retry sem
limite é fatura surpresa.

Fallback é comportamento de produto definido antes do erro, não
improviso: campos `null`, `intencao: "indefinido"`,
`motivo: "falha_validacao"` e `ok: false` para quem chamou saber
que aquilo não é extração de verdade.

### 4. Tratamento de erro

Erro de rede e erro de modelo são coisas diferentes e pedem
reações diferentes:

| Erro            | Origem         | Retry? | Como                   |
| --------------- | -------------- | ------ | ---------------------- |
| Timeout         | Provedor lento | Sim    | Backoff, até 3 tentativas |
| `429` rate limit | Cota estourada | Sim   | Backoff maior          |
| `500` / `503`   | Provedor fora  | Sim    | Backoff exponencial    |
| `400` bad request | Nosso erro   | Não    | Corrigir código ou modelo |
| `401` / `403`   | Chave inválida | Não    | Trocar a chave         |
| Schema inválido | Modelo         | Repair | 1 tentativa com o erro |

Timeout é sempre explícito, 15s com `AbortController`. Chamada sem
timeout pode travar o sistema para sempre.

O backoff é exponencial com jitter:

```ts
const delay = Math.min(1000 * 2 ** attempt, 8000) + Math.random() * 500;
```

O jitter, a parte aleatória, evita que vários clientes tentem de
novo no mesmo segundo e derrubem o provedor outra vez.

### 5. Log de tokens, custo e latência

Toda chamada gera uma linha de log em JSON com prompt e versão,
modelo, tokens de entrada e saída, latência, número da tentativa,
status e custo estimado.

Sem isso você não sabe se o prompt novo ficou melhor, mais caro ou
mais lento. Você só tem opinião.

Três métricas para olhar:

1. **Taxa de schema válido na 1ª tentativa.** Abaixo de 98%, o
   problema é prompt ou schema. Repair é remendo, não solução.
2. **Latência p95**, não a média. A média esconde o usuário azarado,
   o p95 mostra o que ele vive.
3. **Custo por chamada bem-sucedida**, incluindo repair. Chamada
   barata que falha e repete é chamada cara.

O preço por milhão de tokens fica na constante `PRICE`, num lugar
só. Hoje é zero porque o plano é gratuito, mas o log já nasce
pronto para quando virar pago ou trocar de modelo.

O log nunca inclui o texto do usuário. Texto pode conter nome,
email e telefone, e log com dado pessoal é problema de privacidade
e de LGPD esperando acontecer.

## Arquivo por arquivo

### `src/prompts/extractor_v1.0.0.ts`

Primeira versão do prompt, congelada. Define os 6 campos e a regra
de `null`, mas não define formato de telefone, caixa do email nem
limite do motivo. Fica no projeto para o eval provar a diferença
entre versões com número, não com impressão.

### `src/prompts/extractor_v1.1.0.ts`

Versão em uso. Mesmos campos, formato explícito: telefone só
dígitos com DDD, email em minúsculas, intenção sem acento, motivo
até 200 caracteres. Mudança de formato sem mudança de campo é
versão minor, por isso `v1.1.0` e não `v2.0.0`.

Prompt é código: nunca se edita no lugar. Mudou, cria arquivo novo
com versão nova e registra no `CHANGELOG.md` o que mudou, por quê
e o resultado dos evals antes e depois.

### `src/extractor.ts`

O coração do projeto, nesta ordem:

1. `config` lê `LLM_API_KEY`, `LLM_BASE_URL` e `LLM_MODEL` uma única
   vez. Antes cada função lia o `process.env` separado, e é assim
   que variável antiga fica esquecida num canto do código.
2. `ExtractorSchema` e o tipo `ExtractorOutput` inferido dele.
3. `FALLBACK` e `checkBusinessRule`.
4. `logCall`, com a constante `PRICE`.
5. `LlmError`, que carrega status e se o erro aceita retry.
6. `callOnce`, uma chamada com timeout e classificação do erro.
7. `callLlm`, que aplica backoff sobre a `callOnce`.
8. `parseAndValidate`, as três camadas de validação.
9. `extract`, que orquestra tentativa, repair, fallback e log, e é
   a única função que o resto do sistema precisa conhecer.

### `src/index.ts`

Exemplo mínimo de uso, com texto propositalmente sujo: email em
maiúsculas e telefone formatado. Serve como teste rápido de que a
normalização está funcionando.

### `src/evals/cases.ts`

Casos de teste separados do executor, cada um com nome, entrada e
campos esperados. Os casos cobrem compra completa, reclamação com
telefone formatado, suporte sem dado pessoal, texto vago que não
pode gerar invenção e empresa sem nome de pessoa.

Cada caso declara os 5 campos verificáveis, incluindo os que devem
vir `null`, para o placar por campo ser honesto: campo ausente
inventado pelo modelo conta como erro, não passa despercebido.
O `motivo` fica fora do placar porque é texto livre de auditoria,
não tem valor exato esperado.

Caso novo entra aqui, não no runner. Principalmente: todo erro que
aparecer em uso real vira caso de eval antes de virar correção de
prompt, senão a correção de hoje regride amanhã sem ninguém ver.

### `src/evals/run-eval.ts`

Executa os casos e imprime o placar por caso e por campo, ex:
`4/5 casos` e `24/25 campos (96%)`, nomeando cada campo que falhou
com esperado e obtido. Junto vão a taxa de schema válido na
1ª tentativa e a latência p95. São métricas diferentes e misturar
as três esconde onde está o problema.

## Como evoluir este projeto

**Adicionar um campo novo**, ex: `cidade`:

1. Adicione o campo no schema, `nullable`.
2. Crie `extractor_v1.2.0.ts` com o campo e o formato dele.
3. Aponte o import do `extractor.ts` para a versão nova.
4. Adicione ou ajuste casos em `cases.ts` cobrindo o campo presente
   e ausente.
5. Rode `pnpm eval` e registre o placar no `CHANGELOG.md`.

Campo novo é mudança de contrato: quem consome a saída precisa
saber. Se remover ou renomear campo, é versão major do prompt.

**Trocar de modelo ou provedor:** mude o `.env` e rode o eval.
Compare acerto, taxa de primeira tentativa e p95 antes de decidir.
Modelo maior nem sempre ganha em extração, e modelo de raciocínio
costuma ser lento demais para tarefa simples.

**Usar Structured Outputs:** quando o modelo escolhido suportar,
envie o schema em `response_format` no lugar do JSON Mode. A
validação com Zod continua, porque regra de negócio e formato fino
continuam sendo responsabilidade nossa.

## Regras que não se quebram

- Prompt nunca se edita: versão nova, arquivo novo, changelog.
- Toda chave sempre presente, ausência é `null`.
- Enum fechado para categoria, nunca string livre.
- Formato no prompt igual ao formato no schema.
- `safeParse`, nunca exceção vazando para quem chamou.
- Retry tem limite, repair tem limite, fallback é seguro e visível.
- `400` e `401` não fazem retry.
- Log é metadado, nunca texto do usuário.
- `.env` fora do Git, chave vazada é chave revogada.
