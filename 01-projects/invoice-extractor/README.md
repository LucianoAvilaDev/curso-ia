# Invoice Extractor

Extrator de dados de nota fiscal usando LLM, com prompt versionado e evals.

Segundo projeto da Fase 1 - Prompt Engineering Profissional.
O primeiro foi o classificador de tickets. Este é o extrator.

## O que ele faz

Recebe o texto de um documento e retorna os campos em JSON validado:

```json
{
  "cnpj_emitente": "12345678000190",
  "numero_nota": "000123",
  "data_emissao": "2026-12-15",
  "valor_total": 3500,
  "cliente_nome": "Luciano Ávila"
}
```

Regra central da extração: campo que não estiver explícito no documento
retorna `null`. O modelo nunca inventa nem deduz.

## Pré-requisitos

- Node.js 20 ou superior
- pnpm
- Uma chave de API gratuita da Groq

## Como pegar a chave da Groq

1. Acesse https://console.groq.com/keys
2. Faça login com Google ou 【entity-GitHub¦canonical_name=GitHub】
3. Clique em **Create API Key**
4. Dê um nome, por exemplo `invoice-extractor`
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
> Para trocar de provedor, basta mudar `LLM_BASE_URL`, `LLM_API_KEY`
> e `LLM_MODEL` no `.env`, sem alterar o código.

### 3. Verifique os tipos

```powershell
pnpm typecheck
```

Se não sair nada no terminal, está tudo certo.

### 4. Rode o extrator

Sem argumento, usa um documento de exemplo embutido no código:

```powershell
pnpm dev
```

Um arquivo específico:

```powershell
pnpm dev documentos\nota1.txt
```

Vários arquivos:

```powershell
pnpm dev documentos\nota1.txt documentos\nota3.txt
```

Uma pasta inteira, todos os `.txt` de dentro em ordem alfabética:

```powershell
pnpm dev documentos
```

## Vários documentos no mesmo arquivo

Um arquivo pode conter vários documentos separados por uma linha
contendo apenas `---`:

```text
RECIBO Nº 089
Data: 03/02/2026
Recebido de: Padaria Central
Valor: R$ 1.250,75
---
RECIBO Nº 090
Valor: R$ 300,00
```

Cada documento é uma chamada de API separada, processada em sequência.
Misturar vários documentos numa chamada só faz o modelo confundir
os campos entre eles.

Erro em um documento não interrompe os demais.

## Evals

Os evals são casos de teste com resposta esperada.
Servem para saber se uma mudança no prompt melhorou ou piorou o resultado.

```powershell
pnpm eval
```

O placar é por caso e por campo, porque em extração acertar 4 de 5 campos
é informação útil:

```
Eval: invoice_extractor_v1.1.0

PASS | nota completa padrão
PASS | sem cliente e sem CNPJ
PASS | valor com milhar e centavos
PASS | documento vazio de dados
PASS | tentativa de injeção no documento

Casos: 5/5
Campos: 25/25 (100%)
```

## Estrutura do projeto

```
invoice-extractor/
  README.md
  GUIDE.md
  CHANGELOG.md
  documentos/
    nota1.txt
    nota2.txt
    nota3.txt
  src/
    prompts/
      invoice_extractor_v1.0.0.ts
      invoice_extractor_v1.1.0.ts
    extractor.ts
    index.ts
    evals/
      cases.ts
      run-eval.ts
  .env
  .env.example
  .gitignore
  package.json
  tsconfig.json
```

## Versionamento do prompt

Prompt é código. Não edite uma versão que já foi avaliada.

1. Copie o arquivo para a nova versão, ex: `invoice_extractor_v1.2.0.ts`
2. Atualize `version` e `changelog` dentro do arquivo, explicando o motivo
3. Atualize os imports em `extractor.ts`, `index.ts` e `run-eval.ts`
4. Rode `pnpm eval` e compare com o placar anterior
5. Registre a mudança no `CHANGELOG.md`, com motivo e placar antes e depois

Regra de versão:

- Mudou campo ou formato do JSON: versão maior, ex: `v2.0.0`
- Melhorou regra ou exemplo: versão menor, ex: `v1.2.0`
- Corrigiu texto sem mudar comportamento: correção, ex: `v1.1.1`

A versão do prompt e a versão do projeto são independentes.
O projeto pode mudar sem o prompt mudar, e o contrário também.

## Scripts

| Comando                | O que faz                               |
| ---------------------- | --------------------------------------- |
| `pnpm dev`             | Extrai do documento de exemplo embutido |
| `pnpm dev arquivo.txt` | Extrai de um arquivo                    |
| `pnpm dev a.txt b.txt` | Extrai de vários arquivos               |
| `pnpm dev documentos`  | Extrai de todos os `.txt` da pasta      |
| `pnpm eval`            | Roda todos os casos de teste            |
| `pnpm typecheck`       | Verifica os tipos do TypeScript         |

## Limite da API gratuita

O plano gratuito da Groq permite cerca de 10 requisições por minuto
e 100 por dia por modelo. Cada documento é uma requisição.
Uma pasta com 30 notas consome 30 requisições.

## Problemas comuns

**`Cannot find name 'process'`**
Falta o tipo do Node. Rode `pnpm add -D @types/node`, garanta
`"types": ["node"]` no `tsconfig.json` e reinicie o servidor do
TypeScript no VS Code com `Ctrl + Shift + P` > `TypeScript: Restart TS Server`.

**`Faltam LLM_API_KEY, LLM_BASE_URL ou LLM_MODEL no .env`**
O arquivo `.env` não existe, está fora da raiz do projeto
ou tem alguma variável vazia.

**Erro 401 na API**
Chave inválida ou copiada incompleta.
Gere uma nova em https://console.groq.com/keys

**Erro 404 ou modelo não encontrado**
O modelo do `LLM_MODEL` saiu do catálogo gratuito.
Troque por outro modelo disponível na sua conta da Groq.

**Erro 429**
Limite do plano gratuito atingido. Aguarde e tente novamente.

**Nome com acento quebrado na saída**
O arquivo `.txt` foi salvo com encoding errado.
Salve como UTF-8. No PowerShell, use `Set-Content arquivo.txt ... -Encoding utf8`.
