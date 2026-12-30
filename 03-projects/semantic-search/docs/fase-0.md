# Fundamentos de LLM

## O que é um LLM

Um LLM é um modelo de linguagem treinado para prever o próximo token
a partir dos tokens anteriores. Ele não consulta uma base de fatos
durante a geração comum e não executa raciocínio simbólico garantido.
A resposta é construída token a token, sempre condicionada pelo
contexto recebido e pelos padrões aprendidos durante o treinamento.

Isso explica por que um LLM pode produzir texto fluente, coerente e
convincente mesmo quando a informação está errada. Fluência não é
prova de verdade. O modelo otimiza plausibilidade linguística dentro
do contexto, não verificação factual automática.

## Token e Vocabulário

Token é a unidade de texto processada pelo modelo. Um token pode ser
uma palavra inteira, parte de uma palavra, pontuação, espaço ou uma
sequência frequente de caracteres. O vocabulário é o conjunto finito
de tokens que o modelo conhece.

A tokenização influencia custo, limite de contexto e comportamento.
Palavras raras, identificadores de código e textos em idiomas menos
representados podem ser quebrados em vários tokens. Por isso, contar
caracteres ou palavras não é suficiente para estimar o tamanho real
de uma entrada.

## Janela de Contexto

A janela de contexto é a quantidade máxima de tokens que o modelo
consegue considerar em uma chamada. Ela inclui instruções, histórico,
documentos recuperados, exemplos e a própria resposta que está sendo
gerada.

Informação fora da janela não existe para o modelo naquela chamada.
Colocar texto demais no contexto também tem custo: aumenta preço,
latência e pode diluir a informação importante entre trechos
irrelevantes ou contraditórios.

## Transformer e Atenção

O Transformer é a arquitetura usada pela maioria dos LLMs modernos.
Seu mecanismo central é a atenção, que permite que cada token pese
a relevância dos outros tokens do contexto ao construir sua
representação interna.

A atenção não significa compreensão humana. Ela é uma operação
matemática que mistura informações entre posições da sequência.
É esse mecanismo que permite relacionar pronomes, instruções,
exemplos e trechos distantes dentro do mesmo contexto.

## Temperatura e Aleatoriedade

Temperatura controla o quanto a escolha do próximo token favorece
as opções mais prováveis. Temperatura baixa torna a saída mais
determinística e repetível. Temperatura alta aumenta a variedade,
mas também aumenta o risco de desvio, inconsistência e erro.

Para classificação, extração e tarefas estruturadas, normalmente se
usa temperatura baixa. Para geração criativa, valores maiores podem
ser úteis. Temperatura não corrige prompt ruim nem falta de contexto.

## Alucinação

Alucinação é a geração de informação falsa, inventada ou sem suporte,
apresentada com aparência de confiança. Ela acontece porque o modelo
prevê texto plausível, não porque ele tenha verificado uma fonte.

Reduzir alucinação exige contexto confiável, instruções claras,
validação da saída, limites explícitos e, quando necessário, busca
em documentos externos. Pedir apenas para o modelo não inventar
não é uma garantia técnica.

## Modelo API e Aplicação

Modelo é o sistema treinado que transforma tokens de entrada em
tokens de saída. API é a interface usada para chamar esse modelo,
com autenticação, limites, cobrança e formato de requisição.

Aplicação é o sistema construído ao redor do modelo. Ela inclui
interface, banco de dados, regras de negócio, validação, logs,
tratamento de erro, controle de custo e decisão sobre o que fazer
com a resposta. Um produto de IA confiável depende muito mais da
aplicação ao redor do que apenas da escolha do modelo.
