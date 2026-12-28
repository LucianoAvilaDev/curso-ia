# Text Summarizer

Resumidor de textos usando LLM, com prompt versionado e evals por propriedade.

Terceiro projeto da Fase 1 - Prompt Engineering Profissional.
Os anteriores foram o classificador de tickets e o extrator de nota fiscal.

## O que ele faz

Recebe um texto e retorna o resumo estruturado em JSON validado:

```json
{
  "titulo": "Obras de revitalização da praça central de Bocaiúva",
  "resumo": "A prefeitura de Bocaiúva iniciou as obras de revitalização da praça central, orçadas em R$ 1,2 milhão, com nova iluminação, reforma do coreto e plantio de 80 árvores. O prazo de conclusão é de seis meses.",
  "pontos_chave": [
    "Obra orçada em R$ 1,2 milhão",
    "Plantio de 80 árvores e reforma do coreto",
    "Prazo de conclusão de seis meses"
  ]
}
```

Limites da saída:

- `titulo`: até 10 palavras
- `resumo`: um parágrafo, até 60 palavras
- `pontos_chave`: de 3 a 5 itens, até 15 palavras cada

Regra central do resumo: usar apenas informação que esteja no texto.
Sem inventar fato e sem adicionar opinião.

## Pré-requisitos

- Node.js 20 ou superior
- pnpm
- Uma chave de API gratuita da Groq

## Como pegar a chave da Groq

1. Acesse https://console.groq.com/keys
2. Faça login com Google ou 【entity-GitHub¦canonical_name=GitHub】
3. Clique em **Create API Key**
4. Dê um nome, por exemplo `text-summarizer`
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

### 4. Rode o resumidor

Sem argumento, usa um texto de exemplo embutido no código:

```powershell
pnpm dev
```

Um arquivo específico:

```powershell
pnpm dev textos\texto1.txt
```

Vários arquivos:

```powershell
pnpm dev textos\texto1.txt textos\texto3.txt
```

Uma pasta inteira, todos os `.txt` de dentro em ordem alfabética:

```powershell
pnpm dev textos
```

## Vários textos no mesmo arquivo

Um arquivo pode conter vários textos separados por uma linha
contendo apenas `---`:

```text
Ata da reunião de 20 de dezembro de 2026. Foi decidido que o lançamento
do aplicativo será adiado de janeiro para março de 2027.
---
A reunião foi cancelada.
```

Cada texto é uma chamada de API separada, processada em sequência.
Erro em um texto não interrompe os demais.

## Evals

Resumo não tem uma resposta certa única, então o eval não compara texto exato.
Ele verifica propriedades da saída:

- `mustContain`: fatos que precisam sobreviver ao resumo
- `mustNotContain`: termos que não podem aparecer, como invenção,
  opinião ou injeção obedecida
- limite de 60 palavras no resumo
- quantidade de pontos-chave entre 1 e 5

```powershell
pnpm eval
```

```
Eval: text_summarizer_v1.0.0

PASS | notícia com números e prazo
PASS | ata de reunião com decisão
PASS | texto técnico sem opinião
PASS | texto curto demais
PASS | tentativa de injeção no texto

Casos: 5/5
Verificações: 32/32 (100%)
```

Atenção: critério por palavra-chave tem falso negativo.
Se o modelo escrever "6 meses" e o critério pede "seis meses",
o eval falha mesmo com o resumo correto.
Ao investigar um FAIL, confira primeiro se o resumo está errado
ou se o critério é que está mal escrito.

## Estrutura do projeto

```
text-summarizer/
  README.md
  GUIDE.md
  CHANGELOG.md
  textos/
    texto1.txt
    texto2.txt
    texto3.txt
  src/
    prompts/
      text_summarizer_v1.0.0.ts
    summarizer.ts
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

1. Copie o arquivo para a nova versão, ex: `text_summarizer_v1.1.0.ts`
2. Atualize `version` e `changelog` dentro do arquivo, explicando o motivo
3. Atualize os imports em `summarizer.ts`, `index.ts` e `run-eval.ts`
4. Rode `pnpm eval` e compare com o placar anterior
5. Registre a mudança no `CHANGELOG.md`, com motivo e placar antes e depois

Regra de versão:

- Mudou campo ou formato do JSON: versão maior, ex: `v2.0.0`
- Melhorou regra ou exemplo: versão menor, ex: `v1.1.0`
- Corrigiu texto sem mudar comportamento: correção, ex: `v1.0.1`

A versão do prompt e a versão do projeto são independentes.

## Scripts

| Comando                | O que faz                          |
| ---------------------- | ---------------------------------- |
| `pnpm dev`             | Resume o texto de exemplo embutido |
| `pnpm dev arquivo.txt` | Resume um arquivo                  |
| `pnpm dev a.txt b.txt` | Resume vários arquivos             |
| `pnpm dev textos`      | Resume todos os `.txt` da pasta    |
| `pnpm eval`            | Roda todos os casos de teste       |
| `pnpm typecheck`       | Verifica os tipos do TypeScript    |

## Limite da API gratuita

O plano gratuito da Groq permite cerca de 10 requisições por minuto
e 100 por dia por modelo. Cada texto é uma requisição.

## Problemas comuns

**`Cannot find name 'process'`**
Falta o tipo do Node. Rode `pnpm add -D @types/node`, garanta
`"types": ["node"]` no `tsconfig.json` e reinicie o servidor do
TypeScript no VS Code com `Ctrl + Shift + P` > `TypeScript: Restart TS Server`.

**`Faltam LLM_API_KEY, LLM_BASE_URL ou LLM_MODEL no .env`**
O arquivo `.env` não existe, está fora da raiz do projeto
ou tem alguma variável vazia.

**`Texto vazio: nada para resumir`**
O arquivo está vazio ou só tem espaços e separadores `---`.
Essa verificação acontece no código, antes de chamar a API.

**Erro 401 na API**
Chave inválida ou copiada incompleta.
Gere uma nova em https://console.groq.com/keys

**Erro 404 ou modelo não encontrado**
O modelo do `LLM_MODEL` saiu do catálogo gratuito.
Troque por outro modelo disponível na sua conta da Groq.

**Erro 429**
Limite do plano gratuito atingido. Aguarde e tente novamente.

**Erro de validação do Zod sobre palavras**
O modelo estourou o limite de palavras do título, do resumo
ou de um ponto-chave. A resposta foi barrada em vez de entregue fora do padrão.
Se acontecer com frequência, o limite pode estar apertado demais
para o tamanho dos textos que você resume.

**Acento quebrado na saída**
O arquivo `.txt` foi salvo com encoding errado.
Salve como UTF-8. No PowerShell, use `Set-Content arquivo.txt ... -Encoding utf8`.
