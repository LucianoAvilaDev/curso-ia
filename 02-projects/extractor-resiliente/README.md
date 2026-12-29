# extractor-resiliente

Extrator de dados de texto livre com saída estruturada e validação.
Recebe uma mensagem qualquer, ex: um contato comercial, um pedido de
suporte ou uma reclamação, e devolve um objeto tipado e validado que
o sistema consegue consumir sem quebrar.

Projeto de fechamento da Fase 2 - Saída Estruturada e Validação.

## O que ele extrai

| Campo      | Tipo   | Regra                                              |
| ---------- | ------ | -------------------------------------------------- |
| `nome`     | string | Nome da pessoa, ou `null` se não estiver no texto  |
| `email`    | string | Email válido em minúsculas, ou `null`              |
| `telefone` | string | Só dígitos com DDD, 10 ou 11 números, ou `null`    |
| `empresa`  | string | Nome da empresa, ou `null`                         |
| `intencao` | enum   | `comprar`, `suporte`, `reclamacao`, `outro` ou `indefinido` |
| `motivo`   | string | Explicação curta da intenção, até 200 caracteres   |

Toda chave sempre vem presente na saída. Informação que não está
explícita no texto retorna `null`, nunca valor inventado ou deduzido.

## Requisitos

- Node.js 20 ou superior
- pnpm
- Chave de API de um provedor compatível com o formato da OpenAI,
  ex: Groq ou OpenAI

## Instalação

```bash
cd extractor-resiliente
pnpm install
cp .env.example .env
```

Depois abra o `.env` e preencha:

```env
LLM_API_KEY=sua_chave_aqui
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_MODEL=openai/gpt-oss-20b
```

| Variável       | Para que serve                                  |
| -------------- | ----------------------------------------------- |
| `LLM_API_KEY`  | Chave do provedor. Nunca vai para o Git         |
| `LLM_BASE_URL` | URL base da API, sem `/chat/completions` no fim |
| `LLM_MODEL`    | Nome exato do modelo no provedor                |

Trocar de provedor é trocar essas três linhas. Nenhum código muda,
porque a chamada usa o formato `chat/completions`, comum a Groq,
OpenAI e OpenRouter.

## Uso

Rodar o exemplo embutido no `src/index.ts`:

```bash
pnpm dev
```

Saída esperada, primeiro a linha de log da chamada, depois o resultado:

```text
{"promptName":"extractor","promptVersion":"v1.1.0","model":"openai/gpt-oss-20b","inputTokens":210,"outputTokens":64,"totalTokens":274,"latencyMs":1830,"attempt":1,"status":"ok","estimatedCostUsd":0,"createdAt":"2026-12-29T12:00:00.000Z"}

Resultado: {
  "data": {
    "nome": "Maria Silva",
    "email": "maria@techcorp.com.br",
    "telefone": "11987654321",
    "empresa": "TechCorp",
    "intencao": "comprar",
    "motivo": "Quer comprar o plano anual"
  },
  "ok": true,
  "attempts": 1
}
```

Repare que o texto de exemplo traz email em maiúsculas e telefone
formatado, `(11) 98765-4321`, e a saída vem normalizada. É o prompt
definindo o formato e o schema cobrando o mesmo formato.

Rodar os evals:

```bash
pnpm eval
```

O placar sai por caso e por campo, ex: `4/5 casos` e
`24/25 campos (96%)`, junto com a taxa de schema válido na
1ª tentativa e a latência p95.

Verificar os tipos sem gerar arquivo:

```bash
pnpm typecheck
```

## Estrutura

```text
extractor-resiliente/
  src/
    evals/
      cases.ts              casos de teste com entrada e saída esperada
      run-eval.ts           executa os casos e mostra o placar
    prompts/
      extractor_v1.0.0.ts   versão antiga, congelada
      extractor_v1.1.0.ts   versão em uso
    extractor.ts            schema, chamada, validação, repair, fallback e log
    index.ts                exemplo de uso
  .env                      suas chaves, fora do Git
  .env.example              modelo do .env, sem chave
  CHANGELOG.md              histórico de mudanças e resultado dos evals
  GUIDE.md                  como o projeto foi feito e por quê
  package.json
  tsconfig.json
```

Prompt nunca é editado no lugar. Mudança de prompt é arquivo novo
com versão nova, e a antiga fica para comparar nos evals.

## Como ele se comporta quando algo dá errado

O extrator nunca lança exceção para quem chamou e nunca devolve
dado inventado para parecer que funcionou.

| Situação                            | Comportamento                                 |
| ----------------------------------- | --------------------------------------------- |
| Saída fora do schema                | 1 repair: o erro volta para o modelo corrigir |
| Repair também falha                 | Fallback com campos `null` e `ok: false`      |
| Timeout, `429` ou erro `5xx`        | Retry com backoff exponencial e jitter, até 3x |
| Erro `400` ou `401`                 | Sem retry, porque repetir não corrige         |
| Reclamação sem email e sem telefone | Rejeitada pela regra de negócio               |

Quem chama sempre recebe `{ data, ok, attempts }`. Se `ok` for
`false`, `data` é o fallback seguro e o sistema decide o que fazer,
ex: mandar para fila humana.

## Problemas comuns

**`LLM_API_KEY ausente`**
O `.env` não existe, está na pasta errada ou a variável está com
outro nome. Ele fica na raiz do projeto, ao lado do `package.json`,
e os nomes são exatamente `LLM_API_KEY`, `LLM_BASE_URL` e `LLM_MODEL`.

**Erro `401`**
Chave inválida, revogada ou de outro provedor. Confira se a chave
combina com a `LLM_BASE_URL`: chave do Groq não funciona na OpenAI.

**Erro `400`**
Geralmente modelo inexistente no provedor ou nome digitado errado
em `LLM_MODEL`. Confira o nome exato na documentação do provedor.

**Erro `429`**
Limite de requisições do plano gratuito. O código já espera e tenta
de novo com backoff. Se persistir, aguarde alguns minutos ou reduza
o número de casos do eval.

**`attempt: 2` no log com frequência**
A primeira resposta está falhando na validação e o repair está
salvando. Funciona, mas custa o dobro de tokens e de latência.
Veja o `status` no log: `schema_invalido` frequente significa
prompt e schema desalinhados, ex: prompt pede telefone formatado
e schema exige só dígitos.

**Resultado sempre fallback**
Rode `pnpm dev` e leia o `status` da linha de log. Ele diz em qual
camada quebrou: `json_invalido`, `schema_invalido`, `regra_negocio`,
`timeout`, `rate_limit` ou `erro_api`.

**Demora muito para responder**
Modelos de raciocínio, como o `openai/gpt-oss-20b`, pensam antes de
responder e são mais lentos em tarefa simples de extração. Para
comparar, troque `LLM_MODEL` por um modelo rápido do mesmo provedor
e rode `pnpm eval` de novo, olhando a latência p95.

## Segurança

- `.env` está no `.gitignore` e nunca deve ser commitado.
- Chave que apareceu em chat, print ou commit é chave comprometida:
  revogue no provedor e gere outra.
- O log registra metadados da chamada, nunca o texto enviado pelo
  usuário, que pode conter dado pessoal.
