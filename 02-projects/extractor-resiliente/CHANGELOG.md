# Changelog

Todas as mudanças relevantes deste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e este projeto segue [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado

- Log de chamada com `errorDetails`: os issues do Zod vão para o log
  quando a validação falha, sem expor o texto do usuário.
- Placar por campo no eval só conta campo de extração com `ok: true`.
  Fallback que coincide com o esperado não conta como acerto.

## [1.2.0] - 2026-12-29

Prompt: `extractor_v1.2.0`

### Corrigido

- `motivo` vinha `null` em texto vago e o repair trocava por `""`,
  caindo no fallback. Causa: o modelo generalizava a regra
  "ausente vira null" para o campo de auditoria.
- Correção no prompt: regra explícita de que `motivo` nunca é null
  nem vazio, exceção nomeada à regra do null e few-shot de fronteira
  com o texto "oi".
- Schema não mudou. O contrato de saída é o mesmo da 1.1.0.

### Resultado dos evals

- Casos: 5/5
- Campos: 17/17 (100%)
- Schema válido na 1ª tentativa: 5/5
- Latência p95: 762ms
- Falhas: nenhuma

## [1.1.0] - 2026-12-29

Prompt: `extractor_v1.1.0`

### Adicionado

- Repair estruturado: a segunda tentativa recebe a saída anterior,
  os erros de validação e o texto original.
- Log com tokens, custo por modelo, latência, tentativa e versão
  do prompt.
- Retry com backoff exponencial, jitter e leitura do `Retry-After`
  em erro 429.
- Eval com placar por caso, por campo, schema na 1ª tentativa e p95.

### Resultado dos evals

- Casos: 4/5
- Campos: 13/17 (76%)
- Schema válido na 1ª tentativa: 4/5
- Latência p95: 1014ms
- Falha: "texto vago nao inventa" (entrada "oi").
  Tentativa 1: `motivo: Invalid input: expected string, received null`.
  Tentativa 2: `motivo: Too small: expected string to have >=1 characters`.
  Caiu no fallback.

## [1.0.0] - 2026-12-29

Prompt: `extractor_v1.0.0`

### Adicionado

- Extrator de nome, email, telefone, empresa, intencao e motivo.
- JSON Mode com validação Zod em três camadas: sintaxe, schema e
  regra de negócio (reclamação exige email ou telefone).
- Fallback tipado: a função sempre devolve JSON válido, mesmo em
  falha total.
- Timeout de 15s por chamada.
