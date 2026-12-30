# Embeddings e Busca Semântica

## O que é Embedding

Embedding é a representação de um texto como um vetor de números.
Textos com significados parecidos tendem a produzir vetores próximos
no espaço vetorial, mesmo quando usam palavras diferentes.

Embedding não é resumo e não é compreensão completa do texto.
Ele é uma representação matemática útil para comparar, agrupar,
classificar e buscar conteúdo por proximidade semântica.

## Vetor e Dimensões

Um vetor é uma lista ordenada de números. Cada posição do vetor é
uma dimensão. Modelos diferentes geram vetores com quantidades
diferentes de dimensões, como 384, 768 ou 1536.

Vetores só podem ser comparados diretamente quando foram gerados
pelo mesmo modelo e possuem a mesma quantidade de dimensões.
Trocar o modelo de embedding exige gerar novamente os embeddings
dos documentos.

## Chunking de Documentos

Chunking é a divisão de documentos em trechos menores antes da
geração dos embeddings. O tamanho do chunk influencia diretamente
a qualidade da busca.

Chunk grande demais mistura assuntos diferentes e dilui o significado.
Chunk pequeno demais perde contexto e pode separar uma explicação
da informação necessária para entendê-la. Chunking por título e
parágrafo costuma preservar melhor a estrutura do documento.

## Overlap entre Chunks

Overlap é a repetição de parte do final de um chunk no começo do
próximo. Ele reduz o risco de uma informação importante ficar
cortada exatamente na fronteira entre dois trechos.

Overlap excessivo aumenta o tamanho do banco, duplica conteúdo e
pode fazer vários resultados quase iguais ocuparem o topo da busca.
Ele deve ser usado como proteção de fronteira, não como substituto
de um bom chunking.

## Busca Vetorial

Busca vetorial transforma a pergunta em embedding e procura no banco
os chunks cujos vetores estão mais próximos do vetor da pergunta.
Ela é boa para encontrar textos com significado parecido, mesmo
quando a pergunta usa palavras diferentes das do documento.

A limitação é que proximidade semântica não garante relevância.
Identificadores exatos, códigos, nomes próprios e termos raros
podem ser mal representados pelo vetor.

## Busca por Palavra-Chave

Busca por palavra-chave procura termos literais no texto. No
PostgreSQL, isso pode ser feito com tsvector, tsquery e índices
textuais. Ela é forte para identificadores, nomes, códigos e
termos técnicos exatos.

A limitação é que ela não entende sinônimos nem reformulações.
Se a pergunta usa palavras diferentes das do documento, a busca
textual pode não encontrar o trecho correto.

## Busca Híbrida

Busca híbrida combina busca vetorial e busca por palavra-chave.
A busca vetorial contribui com significado. A busca textual
contribui com precisão em termos exatos.

Combinar os dois rankings exige uma estratégia de fusão. Uma das
mais simples é o RRF, que soma pontos conforme a posição de cada
resultado nos rankings originais, sem precisar comparar diretamente
scores de escalas diferentes.

## RRF Reciprocal Rank Fusion

RRF é uma técnica para fundir rankings. Para cada resultado, soma-se
o inverso de uma constante mais a posição dele em cada ranking.
Uma fórmula comum é um dividido por sessenta mais a posição.

Se um chunk aparece bem nos dois rankings, sua pontuação final sobe.
A vantagem do RRF é não exigir que similarity vetorial e score
textual estejam na mesma escala.

## Reranking

Reranking é uma segunda etapa de ordenação aplicada sobre os
candidatos retornados pela busca inicial. Um modelo cross-encoder
lê a pergunta e cada chunk juntos e produz uma nota de relevância
para o par.

Ele tende a ser mais preciso que a busca inicial, mas é mais lento,
porque precisa processar cada candidato separadamente. Por isso,
normalmente a busca inicial retorna mais candidatos e o reranking
escolhe os melhores entre eles.

## pgvector

pgvector é uma extensão do PostgreSQL para armazenar vetores e
fazer busca por proximidade. Ele permite manter documentos, metadados
e embeddings no mesmo banco relacional.

Isso simplifica a arquitetura quando o sistema já usa PostgreSQL.
Em vez de manter um banco vetorial separado, a aplicação pode filtrar
por metadados, relacionar tabelas e buscar vetores no mesmo lugar.

## Índice HNSW

HNSW é um índice aproximado para busca vetorial. Em vez de comparar
a pergunta com todos os vetores do banco, ele navega por uma estrutura
de grafo para encontrar vizinhos próximos com muito menos comparações.

A troca é velocidade por precisão perfeita. Em bases pequenas, a busca
exata pode ser suficiente. Em bases grandes, índice aproximado se
torna necessário para manter latência aceitável.

## Recall MRR e Avaliação de Busca

Recall mede quantos resultados relevantes foram encontrados. Recall@1
verifica se o resultado esperado ficou em primeiro. Recall@5 verifica
se ele apareceu entre os cinco primeiros.

MRR considera a posição do primeiro resultado relevante. Quanto mais
perto do topo, maior a pontuação. Essas métricas só são úteis quando
o dataset e os casos de avaliação representam o uso real do sistema.
