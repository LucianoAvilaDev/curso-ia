# EMBEDDINGS E BUSCA SEMÂNTICA

- **Objetivo**: entender a base do RAG de verdade.

## O que é embedding e vetor

- **Vetor** é uma lista ordenada de números decimais entre 1 e -1. Ex: [0.12, -0.84, 0.33, 0.05].
- **Embedding** é um vetor gerado por um modelo treinado para dar significado a um texto. Ex:
  ```text
  "gato"            -> [0.90, 0.10, 0.20]
  "felino"          -> [0.87, 0.15, 0.18]
  "cachorro"        -> [0.75, 0.30, 0.25]
  "nota fiscal"     -> [-0.60, 0.80, -0.10]
  ```
- Textos com significados parecidos geram vetores próximos
- Não possui só 3 dimensões. As vezes são mais de 300.
- O embedding só codifica. Ele transforma texto em vetor.
- Esses conceitos são o que permitem fazer busca **semântica** - busca por significado ao invés de palavra exata.

## Similaridade de cosseno

- **Similaridade de cosseno** é a forma de medir o ângulo entre dois vetores.
- Fórmula: _cos(A,B) = (A . B) / ( ||A|| . ||B|| )_.
  - **A . B**: produto escalar
  - **||A||**: tamanho/norma do vetor A - raiz quadrada da soma dos quadrados dos elementos.
  - **||B||**: tamanho/norma do vetor B - raiz quadrada da soma dos quadrados dos elementos.
- Resultado sempre entre 1 e -1:
  - 1 = mesma direção, significados parecidos.
  - 0 = sem relação.
  - -1 = direção oposta.
- Exemplo:

  ```text
  A = [1, 0]
  B = [1, 1]

  A · B = 1*1 + 0*1 = 1
  ||A|| = sqrt(1² + 0²) = 1
  ||B|| = sqrt(1² + 1²) = 1.414

  cos = 1 / (1 * 1.414) = 0.707 -> bem parecidos
  ```

- É usado o cosseno ao invés da distância euclidiana porque a direção importa mais que o tamanho do vetor.

## Chunking

- Não se faz embedding de documentos inteiros, ele deve ser quebrado em partes chamadas **chunks**.
- Cada **chunk** vira um vetor separado com referência ao documento original.
- As estratégias para quebrar o documento em chunks podem ser:
  - **Tamanho fixo**: 500 tokens por chunk. Simples e previcível. Pode cortar frase ou idéia ao meio.
  - **Overlap**: próximo chunk sempre repete o final do anterior. Ex: chunk de 500 tokens com overlap de 50 tokens.
  - **Por parágrafo**: respeita a estrutura e é bom para artigos ou documentações. Risco de parágrafos gigantes ou minúsculos.
  - **Por título/seção**: quebra por #, capítulos ou cláusulas. E guarda o título junto do chunk para não perder o significado.
- Um **chunk** profissional é hibrido:

  ```text
    Quebra por título
    -> dentro da seção, quebra por parágrafo
        -> se ainda ficar grande, quebra por tamanho com overlap
  ```

- Sempre deve salvar com _metadados_ junto. Sem ele você mata o RAG.
  ```ts
  {
    documentId: "fase-2.md",
    title: "Retry e Fallback",
    chunkIndex: 3,
    content: "texto do chunk...",
    embedding: [0.12, -0.84, ...]
  }
  ```
- Chunk muito pequeno perde contexto
- Chunk muito grande mistura assuntos e dilui o significado.

## Banco vetorial: pgvector no PostgreSQL

- Aqui abordaremos o **pgvector** com PostgreSQL, mas poderia iniciar com Pinecone, Qdrant ou Weaviate.
- O **pgvector** é uma extensão que adiciona o tipo _vector_ e operadores de distância.

```sql
CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_name TEXT NOT NULL,
  title TEXT,
  chunk_index INT NOT NULL,
  content TEXT NOT NULL,
  embedding vector(384) NOT NULL
);
```

- Acima foi criada a tabela de **chunks** com 384 dimensões.
- Cada modelo tem uma quantidade de dimensões diferentes.
- Embedding de modelos diferentes não se misturam
- Uma busca de 5 modelos mais parecidos pode ser feita através do código abaixo:

  ```sql
    SELECT document_name, title, content,
        1 - (embedding <=> $1::vector) AS similarity
    FROM chunks
    ORDER BY embedding <=> $1::vector
    LIMIT 5;
  ```

- A extensão pgvector possui operadores próprios
  - **<=>** = distância de cosseno.
  - **<->** = distância euclidiana.
  - **<#>** = produto escalar negativo.
- Quanto menor a distância de cosseno, maior a similaridade. Por isso 1 - distância.
- Para quantidades maiores ou produção é indicado criar índica **HNSW** - Hierarchical Navigable Small World.
  ```sql
  CREATE INDEX ON chunks USING hnsw (embedding vector_cosine_ops);
  ```
- **HNSW** é um índice para encontrar vetores parecidos sem comparar com todos.

## Busca híbrida: vetor + palavra-chave

- Vetor soluciona questão semântica, mas deixa a desejar quando a busca é exata.
- Busca por **palavra-chave** é o contrário: boa pra termo exato, ruim para significado.
- Na busca híbrida junta-se os dois
- Busca híbrida junta os dois:
  - Busca vetorial retorna top 20.
  - Busca textual retorna top 20. No Postgres isso é _tsvector_ + _tsquery_, ou BM25 em outros bancos.
  - Você funde os rankings: A fusão mais usada e simples é _RRF - Reciprocal Rank Fusion_.
    - Fórmula: _1 / (60 + posição_no_ranking)_.
    - O valor 60 é uma constante de amortecimento, para deixar a diferença entre os rankings mais proporcional.
- Depois de cada chunk reclassificado, separa o **top k** - k é a quantidade dos itens no topo, varia de caso mas geralmente é entre 3 e 8 - para o ranking final.
- Esse _top k_ vira contexto e o prompt responde com eles.
- Isso funciona porque, se um chunk vai bem dos dosi rankings, ele sobe de posição, e o oposto também ocorre.
- Você separa os melhores de ambos os mundos e devolve na resposta.

## Reranking

- É uma **reordenação**, é a segunda etapa da ordenação da busca.
- Na primeira etapa, chamada de **retrieval**, ocorre uma busca rápida com embedding, que é um _bi-encoder_ - query vs chunk.
- Na segunda fase - **reranking** - a busca é junta feita por um reranker, que é um _cross-encoder_ - query + chunk.
- O reranking sai caro, pois é uma análise profunda, portanto deve ser usado:
  - Quando o volume de chunks for realmente grande.
  - Em conjunto com o **retrieval**, refinando a busca.

  ```text
  1. Busca híbrida (vetor + BM25 + RRF)
     -> retorna Top 50 ou Top 100 candidatos

  2. Reranker
     -> recebe os 50, pontua cada um com a query
     -> reordena

  3. Corta para Top 5
     -> só esses 5 vão para o LLM gerar a resposta
  ```

- Não se treina um rerank, usa-se API ou modelo já pronto. Mais usados:
  - Cohere Rerank - API, o mais usado em produção, pago
  - Jina Reranker - API, tem free tier bom
  - bge-reranker-v2-m3 - open source, você roda local, multilíngue, ótimo para português
  - Voyage Rerank - API

```ts
const candidatos = await buscaHibrida(query, 50); // do pgvector

const reranked = await reranker.rank({
  query,
  documents: candidatos.map((c) => c.texto),
  topN: 5,
});

// reranked já vem ordenado por score de relevância
const contextoFinal = reranked.map((r) => candidatos[r.index]);
```

- Não deve ser usado quando:
  - Base pequena, aproximadamente uns 200 chunks.
  - Latência é um ponto crítico, tipo um autocomplete.
  - Quando já pega um Top 50 e manda para a LLM com conbtexto gigante. Custo desnecessário.
- **Regra de produção**: Retrieve 50, rerank para 5. Se a qualidade ainda está ruim, sóbe de 50 para 100.

## Entregas da fase 3

- **Entrega**: busca semântica em documentos seus, retornando os trechos mais relevantes.
