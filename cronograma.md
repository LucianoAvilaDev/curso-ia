## FASE 0 - Fundamentos de LLM

- **Objetivo**: entender o que o modelo realmente faz.
  - O que é um LLM e como ele prevê o próximo token
  - Token, tokenização e custo
  - Context window
  - System, user e assistant
  - Temperatura, top_p e aleatoriedade
  - Alucinação: por que acontece
  - Diferença entre modelo, API e aplicação de IA

- **Entrega**: explicar sem olhar: por que um LLM erra, por que custa e por que o contexto importa.

## FASE 1 - Prompt Engineering Profissional

- **Objetivo**: parar de fazer prompt na tentativa e erro.
  - Estrutura de prompt: papel, tarefa, contexto, regras, formato, exemplos
  - Few-shot: ensinar pelo exemplo
  - Chain of Thought: quando usar e quando NÃO usar
  - Delimitadores e separação instrução x dado
  - Prompt para classificação, extração, resumo e geração
  - Versionamento de prompt

- **Entrega**: 3 prompts versionados: classificador, extrator e resumidor.

## FASE 2 - Saída Estruturada e Validação

- **Objetivo**: IA que seu sistema consegue consumir.
  - JSON Mode e Structured Outputs / Function Calling
  - Schema com Zod ou JSON Schema
  - Validação, retry e fallback
  - Tratamento de erro: timeout, rate limit, resposta inválida
  - Log de tokens, custo e latência por chamada

- **Entrega**: API que recebe texto e devolve JSON validado sempre, mesmo quando o modelo erra.

## FASE 3 - Embeddings e Busca Semântica

- **Objetivo**: entender a base do RAG de verdade.
  - O que é embedding e vetor
  - Similaridade de cosseno
  - Chunking: tamanho, overlap, por título, por parágrafo
  - Banco vetorial: pgvector no PostgreSQL
  - Busca híbrida: vetor + palavra-chave
  - Reranking

- **Entrega**: busca semântica em documentos seus, retornando os trechos mais relevantes.

## FASE 4 - RAG Profissional

- **Objetivo**: responder com base em documento, com fonte.
  - Pipeline completo: ingestão -> chunk -> embedding -> índice -> busca -> prompt -> resposta
  - Citação de fonte obrigatória
  - Responder "não sei" quando não tem contexto
  - Avaliação de RAG: acertou o documento? acertou a resposta?
  - Atualização e remoção de documentos
  - Multi-tenant: documento de um cliente não vaza pro outro

- **Entrega**: chat sobre PDF/manual com citação da página/trecho.

## FASE 5 - Tools e Agentes

- **Objetivo**: IA que não só responde, ela executa ação.
  - Tool Calling / Function Calling
  - Agente: modelo + ferramentas + loop de decisão
  - ReAct: pensar, agir, observar
  - Memória de curto e longo prazo
  - Human-in-the-loop: aprovação antes de ação crítica
  - Limite de passos, custo máximo e timeout do agente
  - Quando NÃO usar agente: workflow fixo é mais barato e confiável

- **Entrega**: agente que consulta base, classifica ticket e propõe ação, mas só executa com aprovação.

## FASE 6 - Evals e Observabilidade

- **Objetivo**: saber se melhorou ou piorou. Isso separa amador de profissional.
  - Dataset de testes: 30 a 100 casos reais
  - Métricas: acurácia, precisão, recall, custo, latência
  - Eval automático e eval humano
  - Tracing: ver cada chamada, prompt, resposta e tool usada
  - Teste de regressão ao trocar modelo ou prompt

- **Entrega**: relatório com números: acerto %, custo/1.000, latência média.

## FASE 7 - Segurança e Produção

- **Objetivo**: colocar no ar sem virar prejuízo.
  - Prompt injection direta e indireta
  - Vazamento de dados e PII
  - Rate limit por usuário, fila, cache
  - Cache semântico
  - Escolha de modelo por tarefa: modelo barato pra classificar, forte pra raciocinar
  - Fallback entre provedores
  - Autenticação, permissão e auditoria

- **Entrega**: sistema com limite de custo, log completo e proteção básica.

## FASE 8 - Avançado

- Só depois das anteriores:
  - Fine-tuning: quando vale e quando é desperdício
  - Modelos open source locais
  - Multimodal: imagem, áudio, documento
  - Agentes multi-etapa e multi-agente
  - Otimização de custo em escala
