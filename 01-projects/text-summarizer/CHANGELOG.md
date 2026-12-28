# Changelog

Todas as mudanças relevantes deste projeto serão registradas neste arquivo.

O formato segue o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e o versionamento segue [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado

- Nada ainda.

## [1.0.0] - 2026-12-28

### Adicionado

- Prompt resumidor `text_summarizer_v1.0.0` com saída estruturada:
  `titulo`, `resumo` e `pontos_chave`.
- Limites de tamanho: título até 10 palavras, resumo até 60 palavras,
  de 3 a 5 pontos-chave com até 15 palavras cada.
- Regra de fidelidade: usar apenas informação do texto,
  sem inventar fato, número, nome ou data.
- Regra de neutralidade: sem opinião, elogio, crítica ou recomendação
  que não esteja no texto original.
- Regra para texto curto demais: não inventar conteúdo para preencher.
- Delimitador `<texto>` separando instrução de dado,
  como proteção contra prompt injection.
- `summarizer.ts` chamando a API no formato `chat/completions`,
  compatível com Groq e OpenAI, trocando de provedor só pelo `.env`.
- Validação da saída com Zod, incluindo contagem de palavras.
- Texto vazio barrado em código, antes de chamar a API.
- `index.ts` aceitando um arquivo, vários arquivos ou uma pasta,
  e vários textos no mesmo arquivo separados por `---`.
- Evals com 5 casos avaliados por propriedade: fatos obrigatórios,
  termos proibidos, limite de palavras e quantidade de pontos-chave.

### Resultado dos evals

- `text_summarizer_v1.0.0`: 5/5 casos, 32/32 verificações (100%)
