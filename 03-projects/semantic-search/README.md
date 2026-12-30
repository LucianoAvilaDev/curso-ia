# Busca Semântica em Documentos Próprios

Busca por significado em documentos Markdown, com busca híbrida
(vetor + palavra-chave) e fusão por Reciprocal Rank Fusion.
Roda 100% local, sem API externa e sem custo por consulta.

Stack: TypeScript, pnpm, Zod, Transformers.js, PostgreSQL embutido
via PGlite com pgvector.

Para entender como o projeto funciona por dentro, veja o
[`GUIDE.md`](./GUIDE.md). Para o histórico de versões e resultados
de avaliação, veja o [`CHANGELOG.md`](./CHANGELOG.md).

## Pré-requisitos

- Node.js 20 ou superior
- pnpm

Verifique:

```bash
node --version
pnpm --version
```

## Instalação

```bash
pnpm install
```

Na primeira ingestão o modelo de embedding é baixado e fica em cache
local. Essa primeira execução demora mais que as seguintes.

## Configuração

Crie um arquivo `.env` na raiz do projeto:

```env
DATA_DIR=./data/pglite
```

`DATA_DIR` é a pasta onde o banco embutido guarda os dados. Ela é
criada automaticamente se não existir.

## Documentos

Coloque os arquivos Markdown que você quer pesquisar na pasta
`docs/`:

    docs/
    ├── fase-0.md
    ├── fase-1.md
    └── fase-2.md

Use títulos de nível 1 a 3 para separar os assuntos. Cada seção vira
um chunk pesquisável, e o título entra no conteúdo indexado. Documento
sem título vira um chunk único e a busca perde precisão.

## Como rodar

### 1. Ingerir os documentos

```bash
pnpm ingest
```

Lê os arquivos de `docs/`, divide em chunks, gera os embeddings e
grava no banco. Apaga os chunks anteriores antes de inserir.

Saída esperada:

    fase-2.md: 3 chunks
    Ingestão concluída: 3 chunks salvos, 0 ignorados.
    Versão registrada: semantic_search_v1.1.0

Rode a ingestão sempre que:

- adicionar, remover ou alterar documento em `docs/`
- trocar a versão ativa da configuração
- trocar o modelo de embedding ou o tamanho de chunk

### 2. Buscar

```bash
pnpm query "o que fazer quando o JSON vem quebrado?"
pnpm query "por que não usar parse direto?"
pnpm query "safeParse"
```

Saída esperada:

    Config: semantic_search_v1.1.0
    Pergunta: o que fazer quando o JSON vem quebrado?

    --- #1 | similarity: 0.6041
    Documento: fase-2.md | Título: Retry e Fallback
    ...

A similarity vai de -1 a 1. Quanto maior, mais parecido o trecho é
com a pergunta. Não existe valor universal de corte: ele depende do
modelo e dos documentos, e deve ser calibrado com avaliação.

> Não use `pnpm search`. Esse é um comando do próprio pnpm, que
> pesquisa pacotes no npm, e não executa o script deste projeto.
> Se quiser usar esse nome, rode `pnpm run search "pergunta"`.

### 3. Avaliar

```bash
pnpm eval
```

Executa os casos definidos em `src/evals/cases.ts` e imprime o
resultado de cada um mais as métricas agregadas:

    Eval: semantic_search_v1.1.0
    Modelo: Xenova/paraphrase-multilingual-MiniLM-L12-v2

    PASS | json quebrado sem palavra igual | rank: 1 | esperado: 0.6041 | top1: 0.6041
    PASS | parse direto termo exato | rank: 1 | esperado: 0.2983 | top1: 0.2983

    Recall@1: 6/6 = 1.00
    Recall@5: 6/6 = 1.00
    MRR: 1.0000

Como ler:

- **rank**: posição em que o chunk esperado apareceu. `1` é o ideal,
  `-` significa que não apareceu entre os resultados.
- **esperado**: similarity do chunk que deveria vir.
- **top1**: similarity do chunk que veio em primeiro. Se `esperado`
  for menor que `top1` e o caso falhou, outro trecho foi considerado
  mais parecido.
- **Recall@1**: fração de casos com o chunk certo em primeiro lugar.
- **Recall@5**: fração de casos com o chunk certo entre os cinco
  primeiros.
- **MRR**: média de `1 / rank`. Penaliza o chunk certo estar longe.

Métrica perfeita com poucos documentos não significa busca boa,
significa avaliação fácil. Para o número ter valor, é preciso ter
dezenas de chunks competindo e casos difíceis.

### 4. Verificar tipos

```bash
pnpm typecheck
```

## Scripts disponíveis

| Comando | O que faz |
|---|---|
| `pnpm ingest` | Lê `docs/`, gera chunks e embeddings, grava no banco |
| `pnpm query "pergunta"` | Busca os trechos mais relevantes |
| `pnpm eval` | Roda os casos de avaliação e imprime as métricas |
| `pnpm typecheck` | Verifica os tipos sem gerar arquivos |

## Versões de configuração

Cada versão da configuração de busca é um arquivo imutável em
`src/configs/`:

    src/configs/
    ├── types.ts
    ├── semantic_search_v1.0.0.ts   somente vetor
    ├── semantic_search_v1.1.0.ts   híbrida com RRF
    └── index.ts                    registro e versão ativa

Para trocar de versão, altere `ACTIVE_VERSION` em
`src/configs/index.ts`, reingira e rode o eval:

```bash
pnpm ingest
pnpm eval
```

Para criar uma versão nova:

1. Copie o arquivo da versão atual para um nome novo
2. Altere `version`, `description` e os parâmetros desejados
3. Registre e ative em `src/configs/index.ts`
4. Rode `pnpm typecheck`, `pnpm ingest` e `pnpm eval`
5. Registre configuração, motivo e resultado no `CHANGELOG.md`

Nunca edite um arquivo de versão já criado. Correção gera versão
nova. Faça uma mudança por versão, para saber o que causou a
diferença no resultado.

## Adicionando casos de avaliação

Edite `src/evals/cases.ts`:

```ts
{
  name: "identificador exato safeParse",
  question: "safeParse",
  expectedDocument: "fase-2.md",
  expectedTitle: "Validação com Zod",
},
```

O `expectedTitle` precisa ser exatamente o título da seção no
Markdown, sem os `#`.

Inclua casos de tipos diferentes:

- pergunta sem palavra em comum com o documento
- termo técnico exato ou identificador de código
- pergunta indireta, sem vocabulário técnico
- pergunta que mistura vocabulário de duas seções

## Estrutura do projeto

    docs/                    documentos pesquisáveis
    src/configs/             versões da configuração de busca
    src/evals/               casos e execução da avaliação
    src/schemas.ts           validações com Zod
    src/chunk.ts             divisão dos documentos em chunks
    src/embed.ts             geração de embeddings
    src/db.ts                banco, índices e controle de versão
    src/ingest.ts            script de ingestão
    src/search-service.ts    lógica de busca
    src/search.ts            script de busca no terminal

## Problemas comuns

### A busca retorna lista de pacotes do npm

Você rodou `pnpm search`, que é comando do pnpm. Use
`pnpm query "pergunta"`.

### Configuração divergente da ingestão

A versão ativa em `src/configs/index.ts` é diferente da versão com
que os documentos foram ingeridos. A mensagem mostra o que divergiu.
Rode `pnpm ingest`.

### Banco sem ingestão registrada

Você ainda não ingeriu, ou apagou a pasta de dados. Rode
`pnpm ingest`.

### Nenhum chunk encontrado

A pasta `docs/` está vazia, sem arquivos `.md`, ou a ingestão não
foi executada depois de adicionar os documentos.

### Erro ao abrir a pasta de dados

O banco embutido aceita um processo por vez. Feche outros terminais
rodando ingestão, busca ou eval ao mesmo tempo. Se o problema
persistir, apague a pasta definida em `DATA_DIR` e rode
`pnpm ingest` novamente. Isso apaga os vetores, não os documentos.

### A primeira execução demora muito

O modelo de embedding está sendo baixado. Nas execuções seguintes
ele é lido do cache local.

### Cannot find module '@electric-sql/pglite/vector'

O pacote correto da extensão é `@electric-sql/pglite-pgvector`.
Confira as dependências e rode `pnpm install`.

## Limitações

- Ingestão recria todos os chunks a cada execução
- Um processo por vez acessando o banco
- Sem reranking
- Sem casos negativos na avaliação, limiar não calibrado
- Busca por palavra-chave combina termos com AND
