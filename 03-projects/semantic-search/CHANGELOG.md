# Changelog

Todas as mudanças relevantes deste projeto são registradas neste arquivo.

As versões seguem o padrão `semantic_search_vX.Y.Z` e cada versão possui
um arquivo próprio em `src/configs/`.

## semantic_search_v1.3.0

### Adicionado

- Parâmetro `embedding.includeTitle` na configuração versionada.
- Título da seção incluído no texto enviado ao modelo de embedding.
- Proteção contra duplicação quando o conteúdo já começa com o título.
- Função `buildEmbeddingText` em `src/ingest.ts`.

### Alterado

- O texto embedado passou a ser `título + conteúdo`.
- O `content` gravado no banco continua sendo o conteúdo original,
  sem o título prefixado, para não duplicar o título no contexto
  enviado ao modelo e não contaminar o `search_vector`.
- A ingestão precisou ser refeita, porque os vetores mudaram.

### Configuração

- Modelo de embedding:
  `Xenova/paraphrase-multilingual-MiniLM-L12-v2`.
- Dimensões do embedding: 384.
- Título no embedding: ativo.
- Tamanho máximo do chunk: 1800 caracteres.
- Overlap: 200 caracteres.
- Limite de resultados: 5.
- Similaridade mínima: 0.
- Modo de busca: híbrido.
- Limite de candidatos: 20.
- Constante do RRF: 60.
- Reranking: ativo.
- Modelo de reranking: `Xenova/bge-reranker-base`.

A configuração é idêntica à da v1.2.0, exceto
`embedding.includeTitle: true`, para isolar o efeito da mudança.

### Resultado do eval

Dataset com 4 documentos e 31 chunks, cobrindo as fases 0, 1, 2 e 3.
Bateria com 22 casos: 20 positivos e 2 negativos.

| Versão | Recall@1 | Recall@5 |    MRR | Negativos |
| ------ | -------: | -------: | -----: | --------: |
| v1.2.0 |     0.70 |     0.95 | 0.8083 |       2/2 |
| v1.3.0 |     0.70 |     0.95 | 0.8083 |       2/2 |

As similaridades mudaram, confirmando que os vetores foram regerados
com o título, mas nenhum caso mudou de posição. Sem ganho e sem
regressão nesta base.

A versão foi mantida como base por representar melhor o chunk:
em documentos onde o corpo é genérico e o título é específico,
o título é o sinal mais concentrado da seção. Nos documentos de
estudo usados aqui o corpo já repete os termos do título, o que
reduz o efeito da mudança.

Com 20 casos positivos, um caso equivale a 0.05 de Recall@1.
Melhorias menores que um caso inteiro não aparecem na métrica,
o que indica que a bateria atingiu seu limite de resolução.

## semantic_search_v1.2.0

### Adicionado

- Reranking com cross-encoder `Xenova/bge-reranker-base`.
- Parâmetro `rerank.enabled` na configuração versionada.
- Parâmetro `rerank.model` na configuração versionada.
- Arquivo `src/rerank.ts` para reordenar os candidatos da busca.
- Campo `rerankScore` nos resultados reordenados.
- Casos negativos no eval, para perguntas sem resposta nos documentos.
- Campo `maxSimilarity` nos casos negativos.
- Casos difíceis no eval:
  - identificador exato;
  - pergunta indireta sem termo técnico;
  - pergunta com distrator de outra seção.
- Casos de eval cobrindo os documentos das fases 0, 1 e 3.
- Script de diagnóstico `src/debug-keyword.ts` para inspecionar
  os lexemas gerados pelo PostgreSQL.
- Documentos novos na base:
  - `docs/fase-0.md`, fundamentos de LLM;
  - `docs/fase-1.md`, prompt engineering profissional;
  - `docs/fase-3.md`, embeddings e busca semântica.

### Alterado

- Busca por palavra-chave passou a usar OR entre os termos,
  em vez de exigir todos os termos da pergunta com AND.
- A query de palavra-chave passou a remover pontuação e termos
  muito curtos antes de montar o `tsquery`.
- Com reranking ativo, a busca inicial retorna `candidateLimit`
  candidatos e o reranking seleciona os resultados finais.
- O eval passou a separar métricas de casos positivos e negativos.
- O eval passou a exibir o `rerankScore` do primeiro resultado.
- Caso de identificador exato corrigido de `parseAndValidate`
  para `jitter`, porque `parseAndValidate` não existia no documento.
- Título esperado do caso `safeParse` corrigido para
  `Validação com Zod`.
- Dataset expandido de 1 documento e 3 chunks para 4 documentos
  e 31 chunks.
- Bateria de eval expandida para 22 casos: 20 positivos e
  2 negativos.

### Configuração

- Modelo de embedding:
  `Xenova/paraphrase-multilingual-MiniLM-L12-v2`.
- Dimensões do embedding: 384.
- Tamanho máximo do chunk: 1800 caracteres.
- Overlap: 200 caracteres.
- Limite de resultados: 5.
- Similaridade mínima: 0.
- Modo de busca: híbrido.
- Limite de candidatos: 20.
- Constante do RRF: 60.
- Reranking: ativo.
- Modelo de reranking: `Xenova/bge-reranker-base`.

O modelo de embedding, o tamanho do chunk e o overlap foram
mantidos iguais aos da v1.1.0 para isolar o efeito do reranking.

### Observações

- A correção do OR foi aplicada no código compartilhado de busca,
  portanto também afetou retroativamente as versões anteriores.
- A configuração versiona parâmetros, mas não versiona sozinha
  o comportamento implementado no código.
- Mudanças de comportamento da busca devem gerar uma nova versão,
  mesmo quando nenhum parâmetro da configuração muda.
- Duas falhas iniciais do eval eram erro de gabarito, não da busca:
  um termo buscado que não existia no documento e um título
  esperado inexistente.
- Métricas melhoraram apenas com a correção do gabarito, sem
  alteração na busca.

### Resultado do eval

Dataset com 4 documentos e 31 chunks, cobrindo as fases 0, 1, 2 e 3.
Bateria com 22 casos: 20 positivos e 2 negativos.

| Versão | Recall@1 | Recall@5 |    MRR | Negativos |
| ------ | -------: | -------: | -----: | --------: |
| v1.1.0 |     0.65 |     0.95 | 0.7833 |       2/2 |
| v1.2.0 |     0.70 |     0.95 | 0.8083 |       2/2 |

O reranking promoveu um caso de rank 2 para rank 1
("ângulo entre vetores") e não derrubou nenhum caso que já passava.
Ganho pequeno nesta base, ao custo de latência adicional e de um
modelo maior em disco.

Um caso positivo ficou fora do top 5 nas duas versões
("pergunta indireta sem termo técnico"), o que indica falha de
recuperação e não de ordenação. Reranking não corrige chunk que
não entrou na lista de candidatos.

Parte dos casos restantes em rank 2 ou 3 possui chunk vizinho
semanticamente defensável como resposta, o que expõe a limitação
de um eval com um único chunk esperado por pergunta.

Resultados anteriores desta versão, medidos sobre 3 chunks e
bateria menor, foram descartados por não serem comparáveis.

## semantic_search_v1.1.0

### Adicionado

- Busca híbrida combinando busca vetorial e busca por palavra-chave.
- Fusão dos rankings com RRF, Reciprocal Rank Fusion.
- Parâmetro `mode` na configuração versionada.
- Parâmetro `candidateLimit` na configuração versionada.
- Parâmetro `rrfK` na configuração versionada.
- Coluna `search_vector` para busca textual com `tsvector`.
- Índice textual para acelerar a busca por palavra-chave.

### Configuração

- Modelo de embedding:
  `Xenova/paraphrase-multilingual-MiniLM-L12-v2`.
- Dimensões do embedding: 384.
- Tamanho máximo do chunk: 1800 caracteres.
- Overlap: 200 caracteres.
- Limite de resultados: 5.
- Similaridade mínima: 0.
- Modo de busca: híbrido.
- Limite de candidatos: 20.
- Constante do RRF: 60.
- Reranking: inativo.

### Resultado do eval

Na bateria inicial, sobre 1 documento e 3 chunks, a v1.1.0 obteve
o mesmo resultado da v1.0.0:

- Recall@1: 1.00.
- Recall@5: 1.00.
- MRR: 1.0000.

A bateria inicial era fácil demais e o dataset pequeno demais,
portanto o resultado não permitia concluir que a busca híbrida
era melhor que a busca apenas vetorial.

Na bateria expandida, sobre 4 documentos e 31 chunks, a v1.1.0
obteve Recall@1 de 0.65, Recall@5 de 0.95, MRR de 0.7833 e
2/2 nos casos negativos. Essa é a medição comparável com a v1.2.0.

## semantic_search_v1.0.0

### Adicionado

- Projeto de busca semântica em TypeScript.
- Ingestão de arquivos Markdown da pasta `docs/`.
- Chunking por seção do Markdown.
- Limite de caracteres por chunk.
- Overlap entre chunks da mesma seção.
- Geração local de embeddings com Transformers.js.
- Modelo `Xenova/paraphrase-multilingual-MiniLM-L12-v2`.
- Embeddings com 384 dimensões.
- Banco local com PGlite.
- Extensão pgvector para armazenar e consultar vetores.
- Busca por similaridade de cosseno.
- Validação com Zod nas fronteiras do sistema:
  - configuração;
  - chunks;
  - embeddings;
  - resultados do banco;
  - casos de eval;
  - metadados da ingestão;
  - saída do modelo de reranking.
- Configurações versionadas em `src/configs/`.
- Um arquivo de configuração para cada versão.
- Registro da versão utilizada na ingestão.
- Verificação da versão ingerida antes da busca.
- Eval com Recall@1, Recall@5 e MRR.
- Comandos com pnpm para ingestão, busca, eval e typecheck.

### Configuração

- Modelo de embedding:
  `Xenova/paraphrase-multilingual-MiniLM-L12-v2`.
- Dimensões do embedding: 384.
- Tamanho máximo do chunk: 1800 caracteres.
- Overlap: 200 caracteres.
- Limite de resultados: 5.
- Similaridade mínima: 0.
- Modo de busca: apenas vetorial.
- Reranking: inativo.

### Resultado do eval

- Recall@1: 1.00.
- Recall@5: 1.00.
- MRR: 1.0000.

O resultado foi obtido sobre um dataset pequeno, com apenas
3 chunks, e uma bateria inicial de casos fáceis. Ele não é
comparável com as medições posteriores sobre a base expandida.
