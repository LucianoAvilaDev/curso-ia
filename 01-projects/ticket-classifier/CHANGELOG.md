# Changelog

Todas as mudanças relevantes deste projeto serão registradas neste arquivo.

O formato segue o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e o versionamento segue [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado

- Nada ainda.

## [1.0.0] - 2026-12-26

### Adicionado

- Prompt classificador `ticket_classifier_v1.0.0` com as classes
  `critica`, `alta`, `media`, `baixa` e `indefinido`.
- Few-shot com exemplos de fronteira, incluindo o caso `media`
  com workaround, que separa `media` de `alta`.
- Delimitador `<ticket>` separando instrução de dado,
  como proteção contra prompt injection.
- `classifier.ts` chamando a API no formato `chat/completions`,
  compatível com Groq e OpenAI, trocando de provedor só pelo `.env`.
- Validação da saída do LLM com schema Zod antes de usar o resultado.
- Evals com 8 casos de teste e executor com placar em `src/evals/`.
- `README.md` com instruções de instalação e uso.
- `GUIA.md` explicando como o projeto foi feito e cada arquivo.
- `.gitignore` protegendo `.env`, `node_modules` e `dist`.

### Resultado dos evals

- `ticket_classifier_v1.0.0`: aguardando primeira execução.
