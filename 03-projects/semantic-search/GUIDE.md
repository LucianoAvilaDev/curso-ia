# Guia do Projeto: Busca Semântica

Este documento explica o que o projeto faz, por que cada decisão foi
tomada e o que cada arquivo é responsável por fazer.

Para instruções de instalação e execução, veja o `README.md`.
Para o histórico de versões e resultados de avaliação, veja o
`CHANGELOG.md`.

## 1. O que este projeto é

Um sistema de busca semântica sobre documentos próprios em Markdown,
rodando inteiramente na máquina local, sem API externa e sem custo
por consulta.

Ele é a entrega prática da Fase 3 dos estudos de IA: embeddings e
busca semântica. É a base de um sistema RAG, sem a etapa final de
geração de resposta por LLM.

O projeto responde a pergunta: dado um conjunto de documentos e uma
pergunta em linguagem natural, quais trechos dos documentos são mais
relevantes para responder essa pergunta?

## 2. Conceitos envolvidos

### Embedding

Embedding é a conversão de um texto em uma lista de números decimais,
chamada de vetor. Textos com significado parecido geram vetores
parecidos, mesmo sem compartilhar palavras.

Neste projeto cada vetor tem 384 números, gerados pelo modelo
`Xenova/paraphrase-multilingual-MiniLM-L12-v2`, executado localmente.

### Similaridade de cosseno

É a medida usada para comparar dois vetores. Ela mede o ângulo entre
eles, ignorando o tamanho.

- Perto de 1: significados muito parecidos
- Perto de 0: sem relação
- Negativo: significados opostos

No banco, o operador `<=>` do pgvector calcula a distância de
cosseno. A similarity é obtida com `1 - distância`.

### Chunking

Documento inteiro não vira um vetor só, porque o significado fica
diluído e a busca não sabe qual parte do documento responde a
pergunta.

O documento é dividido em pedaços chamados chunks. Cada chunk vira
um vetor. A regra aqui é: um chunk por seção de título, e se a seção
for grande demais, ela é quebrada por parágrafo com sobreposição
entre pedaços vizinhos.

O título da seção é incluído no conteúdo do chunk antes de gerar o
embedding. Sem isso, o trecho perde o assunto ao ser separado do
documento.

### Banco vetorial

Os vetores ficam no PostgreSQL com a extensão pgvector, executado de
forma embutida pela biblioteca PGlite. Isso mantém o mesmo SQL de um
PostgreSQL real, sem depender de container ou servidor externo.

O índice HNSW acelera a busca por vizinhos mais próximos. Sem índice,
o banco compara a pergunta com todos os chunks. Com índice, ele
navega por um grafo e encontra os mais parecidos muito mais rápido,
ao custo de ser uma busca aproximada.

### Busca híbrida

Busca somente por vetor é boa em significado e ruim em termo exato.
Identificador de código, nome próprio e código de erro são diluídos
no significado geral do trecho.

Busca por palavra-chave é o contrário: exata no termo, cega para
sinônimo.

A busca híbrida executa as duas em paralelo e combina os resultados.
Como as notas das duas buscas estão em escalas incompatíveis, a
combinação é feita pela posição no ranking, não pela nota.

### Reciprocal Rank Fusion

É a fórmula de fusão usada:

    score = 1 / (60 + posição_no_ranking)

Um chunk que aparece bem nos dois rankings soma duas vezes e sobe.
Um chunk que aparece em um ranking só soma uma vez. A constante 60
amortece a diferença entre as primeiras posições, para o primeiro
lugar de uma busca não dominar o resultado inteiro.

### Avaliação

Qualidade de busca não se mede por impressão. O projeto tem um
conjunto de casos de teste com pergunta e chunk esperado, e três
métricas:

- **Recall@1**: o chunk certo veio em primeiro lugar?
- **Recall@5**: o chunk certo está entre os cinco primeiros?
- **MRR**: média de `1 / posição`. Primeiro lugar vale 1, segundo
  vale 0.5, terceiro vale 0.33.

Recall@5 é a métrica mais próxima do uso real em RAG, porque
normalmente vários trechos são enviados ao LLM. Recall@1 importa
quando só o primeiro trecho é usado.

## 3. Fluxo do sistema

### Ingestão

    docs/*.md
       |
       v
    leitura dos arquivos
       |
       v
    chunking por título e parágrafo
       |
       v
    validação de cada chunk com Zod
       |
       v
    geração de embedding de cada chunk
       |
       v
    gravação na tabela chunks
       |
       v
    registro da versão em ingestion_info

A ingestão apaga todos os chunks anteriores antes de inserir. É uma
decisão consciente para estudo: simples e previsível. Não serve para
volume grande nem para atualização incremental.

### Busca

    pergunta do usuário
       |
       v
    validação da entrada com Zod
       |
       v
    verificação de versão contra ingestion_info
       |
       v
    geração do embedding da pergunta
       |
       +-------------------+-------------------+
       v                                       v
    ranking por vetor                   ranking por palavra-chave
       |                                       |
       +-------------------+-------------------+
                           v
                    fusão por RRF
                           v
                    validação do retorno com Zod
                           v
                    resultados ordenados

A verificação de versão existe para impedir um erro silencioso:
buscar com um modelo de embedding diferente daquele usado na
ingestão. Os vetores teriam a mesma quantidade de dimensões, não
haveria erro, e o resultado seria lixo sem aviso.

## 4. Estrutura de arquivos

    semantic-search/
    ├── docs/                          documentos em Markdown
    ├── data/                          banco PGlite (não versionado)
    ├── src/
    │   ├── configs/
    │   │   ├── types.ts               contrato da configuração
    │   │   ├── semantic_search_v1.0.0.ts
    │   │   ├── semantic_search_v1.1.0.ts
    │   │   └── index.ts               registro e versão ativa
    │   ├── evals/
    │   │   ├── cases.ts               casos de avaliação
    │   │   └── run-eval.ts            execução e métricas
    │   ├── schemas.ts                 validações com Zod
    │   ├── chunk.ts                   divisão em chunks
    │   ├── embed.ts                   geração de embedding
    │   ├── db.ts                      banco e versionamento
    │   ├── ingest.ts                  script de ingestão
    │   ├── search-service.ts          lógica de busca
    │   └── search.ts                  script de busca no terminal
    ├── .env                           variáveis de ambiente
    ├── CHANGELOG.md                   histórico de versões e evals
    ├── GUIDE.md                       este documento
    ├── README.md                      instruções de uso
    ├── package.json
    └── tsconfig.json

## 5. Arquivo por arquivo

### `src/configs/types.ts`

Define o contrato que toda versão de configuração precisa cumprir,
usando Zod. Se uma versão nova esquecer um campo ou colocar valor
fora do intervalo, o projeto quebra ao carregar, e não no meio da
ingestão.

Os parâmetros de busca híbrida são opcionais de propósito. A versão
1.0.0 foi criada antes deles existirem e o arquivo dela é imutável.
Campo novo em schema de configuração entra como opcional para não
invalidar versão antiga.

### `src/configs/semantic_search_vX.Y.Z.ts`

Um arquivo por versão. Cada arquivo contém todos os parâmetros que
afetam a qualidade da busca: modelo, dimensões, tamanho de chunk,
overlap, modo de busca, candidatos, constante do RRF, limite e
limiar.

**Arquivo de versão criado nunca é editado.** Se houver erro, cria-se
uma versão nova. O motivo é que o resultado de eval registrado no
changelog se refere àquela configuração exata. Editar o arquivo faz
o número passar a se referir a uma configuração que não existe mais.

### `src/configs/index.ts`

Registro de todas as versões e definição de qual está ativa, na
constante `ACTIVE_VERSION`. Trocar de versão é mudar essa linha.

Ele também valida todas as configurações registradas e confere se a
chave do registro bate com o campo `version` dentro do arquivo.
Divergência entre nome de arquivo, campo de versão e versão ativa é
erro comum e silencioso, por isso é verificado em código.

Exporta `searchConfig`, que é a configuração ativa. Todo o resto do
projeto importa daqui e não sabe qual versão está em uso.

### `src/schemas.ts`

Centraliza todas as validações com Zod:

- variáveis de ambiente
- entrada da busca
- chunk antes de gravar
- embedding gerado pelo modelo
- resultado retornado pelo banco
- metadado de ingestão
- casos de avaliação

A regra do projeto é validar em toda fronteira: o que entra do
ambiente, do usuário, do modelo e do banco. Nenhum desses é
confiável por padrão.

Campos numéricos vindos do banco usam `z.coerce.number()`, porque o
driver pode devolver número como string.

### `src/chunk.ts`

Divide o Markdown em chunks.

Primeiro separa por título de nível 1 a 3. Depois, se uma seção
passar do tamanho máximo configurado, quebra por parágrafo
acumulando até o limite, carregando um trecho final do pedaço
anterior como overlap.

O overlap existe para uma ideia que atravessa a fronteira entre dois
chunks não ficar cortada nos dois. Sem overlap, a resposta pode
estar metade em um chunk e metade no outro, e nenhum dos dois é
recuperado com força suficiente.

O título é prefixado no conteúdo de cada chunk.

### `src/embed.ts`

Carrega o modelo de embedding uma única vez e reaproveita nas
chamadas seguintes. Carregar modelo é caro, então ele fica em
memória durante a execução do processo.

Usa `pooling: "mean"` para reduzir os vetores dos tokens a um vetor
único do texto, e `normalize: true` para deixar o vetor com tamanho
1, o que torna a similaridade de cosseno equivalente ao produto
escalar.

Valida o vetor gerado: quantidade de dimensões correta e todos os
valores finitos. Modelo que devolve `NaN` contamina o banco inteiro
sem gerar erro visível.

Na primeira execução o modelo é baixado e fica em cache local.

### `src/db.ts`

Responsável pelo banco e pelo controle de versão da ingestão.

Cria a pasta de dados antes de abrir o PGlite, cria a extensão
`vector`, a tabela `chunks`, a coluna `search_vector`, os índices
HNSW e GIN, e a tabela `ingestion_info`.

A coluna `search_vector` é gerada pelo próprio PostgreSQL a partir
do título e do conteúdo, com dicionário de português para stemming.
Quem mantém dado derivado é o banco, não o código da aplicação,
porque código esquece de atualizar.

Exporta três funções além da conexão:

- `toVectorLiteral`: converte o array de números para o formato
  textual que o pgvector aceita
- `saveIngestionInfo`: grava com qual configuração os vetores atuais
  foram gerados
- `assertIngestionVersion`: compara a configuração ativa com a
  registrada e interrompe a busca se divergirem, dizendo o que
  divergiu e o que fazer

### `src/ingest.ts`

Script executado por `pnpm ingest`.

Lê todos os arquivos `.md` da pasta `docs/`, gera os chunks, valida
cada um, gera o embedding, grava no banco e registra a versão.
Chunks inválidos são contados e reportados, não gravados em
silêncio.

### `src/search-service.ts`

Contém a lógica de busca, separada do terminal.

Isso é importante para a avaliação ser válida: o script de busca e o
script de eval chamam exatamente a mesma função. Se o eval testasse
uma cópia da lógica, ele mediria um código que não é o que roda.

Contém as duas consultas SQL, a somente vetor e a híbrida, e escolhe
entre elas conforme o modo definido na configuração ativa. Versão
antiga sem campo de modo é tratada como somente vetor.

Na consulta híbrida, duas subconsultas produzem rankings com
`ROW_NUMBER()`, os rankings são empilhados com `UNION ALL` e
agrupados somando `1 / (rrfK + rank)`.

A similarity devolvida continua sendo a vetorial mesmo no modo
híbrido, para permitir comparação entre versões na mesma régua.

### `src/search.ts`

Script executado por `pnpm query "pergunta"`.

Só cuida de terminal: lê o argumento, valida, chama o serviço de
busca e imprime os resultados com posição, similarity, documento,
título e trecho do conteúdo.

O script se chama `query` e não `search` porque `pnpm search` é um
comando próprio do pnpm, que pesquisa pacotes no registry do npm.
Nome de script não pode colidir com comando do gerenciador de
pacotes.

### `src/evals/cases.ts`

Lista de casos de avaliação. Cada caso tem nome, pergunta, documento
esperado e título esperado.

Metade dos casos não compartilha palavra importante com o chunk
esperado. Isso é proposital: eval só com palavra igual mede busca
por palavra-chave, não busca semântica, e produz confiança falsa.

### `src/evals/run-eval.ts`

Script executado por `pnpm eval`.

Valida os casos, executa a busca para cada pergunta, encontra a
posição do chunk esperado, imprime PASS ou FAIL com a similarity e
calcula Recall@1, Recall@5 e MRR.

Quando um caso falha, ele imprime qual chunk era esperado e qual
veio em primeiro. Sem isso, o número diz que errou mas não ajuda a
entender por quê.

## 6. Versionamento

A configuração de busca é tratada como código versionado, no mesmo
padrão de prompt versionado: artefato que afeta qualidade de saída
precisa ser imutável e identificável.

- **Major**: troca de modelo ou de estratégia de chunking. Invalida
  todos os vetores e exige reingestão completa.
- **Minor**: adição de etapa de busca, como híbrida ou reranking.
  Não invalida vetores, altera o ranking.
- **Patch**: calibragem de parâmetro, como limiar ou limite.

Uma mudança por versão. Se três coisas mudam juntas e a métrica
sobe, não há como saber qual delas funcionou.

Rollback é voltar o `ACTIVE_VERSION` para a versão anterior,
reingerir e rodar o eval. Como o arquivo antigo está intacto, o
retorno é para o estado exato, não para uma reconstrução de memória.

## 7. Limitações conhecidas

- A ingestão apaga e reinsere tudo a cada execução.
- O PGlite permite um processo por vez acessando a pasta de dados.
  Não rode ingestão e busca ao mesmo tempo.
- `plainto_tsquery` combina os termos da pergunta com AND. Pergunta
  longa com palavra ausente no documento retorna zero candidato por
  palavra-chave, e a busca degrada para somente vetor sem aviso.
- Não há casos negativos no eval, então falso positivo não é medido
  e o limiar de similarity não está calibrado.
- Não há reranking. O ranking final é o da fusão.
- Os pesos de vetor e palavra-chave na fusão são iguais e não foram
  calibrados.

## 8. Próximos passos

1. Ampliar os documentos para gerar dezenas de chunks e tornar o
   eval capaz de diferenciar versões.
2. Adicionar casos de termo exato e casos negativos ao eval.
3. Corrigir a consulta de palavra-chave para combinar termos com OR.
4. Adicionar reranking com cross-encoder sobre os candidatos.
5. Testar modelo de embedding mais recente, como a família
   multilingual E5, lembrando que ela exige prefixo `query:` na
   pergunta e `passage:` no chunk.
6. Conectar a busca a um LLM para fechar o ciclo de RAG, com prompt
   versionado e saída estruturada validada.
