# Ticket Classifier

Classificador de urgência de tickets de suporte usando LLM, com prompt versionado e evals.

Projeto da Fase 1 - Prompt Engineering Profissional: parar de fazer prompt na tentativa e erro.

## O que ele faz

Recebe o texto de um ticket e retorna a urgência em JSON validado:

```json
{ "urgencia": "critica", "motivo": "sistema indisponível para todos" }
```

Classes possíveis: `critica`, `alta`, `media`, `baixa`, `indefinido`.

## Pré-requisitos

- Node.js 20 ou superior
- pnpm
- Uma chave de API gratuita da Groq

## Como pegar a chave da Groq

1. Acesse https://console.groq.com/keys
2. Faça login com Google ou GitHub.
3. Clique em **Create API Key**
4. Dê um nome, por exemplo `ticket-classifier`
5. Copie a chave gerada, ela começa com `gsk_` e só aparece uma vez

## Como iniciar

### 1. Instale as dependências

```powershell
pnpm install
```

### 2. Configure o ambiente

Crie um arquivo `.env` na raiz do projeto:

```env
LLM_API_KEY=gsk_sua_chave_aqui
LLM_BASE_URL=https://api.groq.com/openai/v1
LLM_MODEL=openai/gpt-oss-20b
```

Sem aspas e sem espaços ao redor do `=`.

> O código usa o formato `chat/completions`, compatível com OpenAI.
> Para trocar de provedor, basta mudar `LLM_BASE_URL`, `LLM_API_KEY` e `LLM_MODEL` no `.env`, sem alterar o código.

### 3. Verifique os tipos

```powershell
pnpm typecheck
```

Se não sair nada no terminal, está tudo certo.

### 4. Rode o classificador

```powershell
pnpm dev "O sistema caiu e ninguém consegue acessar"
```

Outros exemplos:

```powershell
pnpm dev "Como altero minha foto de perfil?"
pnpm dev "Deu erro aqui"
pnpm dev "Não consigo emitir nota, mas consigo lançar manual e emitir depois"
```

## Evals

Os evals são os casos de teste com resposta esperada. Eles servem para saber se uma mudança no prompt melhorou ou piorou o resultado.

```powershell
pnpm eval
```

Saída esperada:

```
Eval: ticket_classifier_v1.0.0

PASS | esperado=critica obtido=critica | Sistema fora do ar para toda a empresa
PASS | esperado=baixa obtido=baixa | Erro de ortografia na tela inicial

Resultado: 8/8 (100%)
```

## Estrutura do projeto

```
ticket-classifier/
  src/
    prompts/
      ticket_classifier_v1.0.0.ts   # prompt versionado
    classifier.ts                    # chama a API e valida a saída com Zod
    index.ts                         # entrada para teste manual pelo terminal
    evals/
      cases.ts                       # casos de teste com resposta esperada
      run-eval.ts                    # roda os evals e mostra o placar
  .env                               # chave de API, nunca commitar
  .env.example                       # modelo do .env
  package.json
  tsconfig.json
```

## Versionamento do prompt

Prompt é código. Não edite uma versão que já foi avaliada.

1. Copie o arquivo para a nova versão, ex: `ticket_classifier_v1.1.0.ts`
2. Atualize `version` e `changelog` dentro do arquivo, explicando o motivo da mudança
3. Atualize os imports em `classifier.ts`, `index.ts` e `run-eval.ts`
4. Rode `pnpm eval` e compare com o resultado anterior

Regra de versão:

- Mudou classe ou formato do JSON: versão maior, ex: `v2.0.0`
- Melhorou instrução ou exemplo: versão menor, ex: `v1.1.0`
- Corrigiu texto sem mudar comportamento: correção, ex: `v1.0.1`

## Scripts

| Comando                      | O que faz                       |
| ---------------------------- | ------------------------------- |
| `pnpm dev "texto do ticket"` | Classifica um ticket            |
| `pnpm eval`                  | Roda todos os casos de teste    |
| `pnpm typecheck`             | Verifica os tipos do TypeScript |

## Problemas comuns

**`Cannot find name 'process'`**
Falta o tipo do Node. Rode `pnpm add -D @types/node`, garanta `"types": ["node"]` no `tsconfig.json` e reinicie o servidor do TypeScript no VS Code com `Ctrl + Shift + P` > `TypeScript: Restart TS Server`.

**`Faltam LLM_API_KEY, LLM_BASE_URL ou LLM_MODEL no .env`**
O arquivo `.env` não existe, está fora da raiz do projeto ou tem alguma variável vazia.

**Erro 401 na API**
Chave inválida ou copiada incompleta. Gere uma nova em https://console.groq.com/keys

**Erro 404 ou modelo não encontrado**
O modelo do `LLM_MODEL` saiu do catálogo gratuito. Troque por outro modelo disponível na sua conta da Groq.

**Erro 429**
Limite do plano gratuito atingido. Aguarde e tente novamente.
