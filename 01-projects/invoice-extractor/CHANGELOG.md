# Changelog

Todas as mudanças relevantes deste projeto serão registradas neste arquivo.

O formato segue o padrão [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/),
e o versionamento segue [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado

- Nada ainda.

## [1.1.0] - 2026-12-28

### Alterado

- Prompt atualizado para `invoice_extractor_v1.1.0`.
- Data numérica definida como sempre no formato brasileiro `DD/MM/YYYY`,
  porque a v1.0.0 retornou `null` para `02/01/2026` ao considerar a data ambígua.
- Data única do documento passa a contar como data de emissão,
  mesmo escrita apenas como `Data:`.

### Resultado dos evals

- `invoice_extractor_v1.0.0`: 4/5 casos, 24/25 campos (96%)
- `invoice_extractor_v1.1.0`: 5/5 casos, 25/25 campos (100%)

## [1.0.0] - 2026-12-28

### Adicionado

- Prompt extrator `invoice_extractor_v1.0.0` com 5 campos:
  `cnpj_emitente`, `numero_nota`, `data_emissao`, `valor_total` e `cliente_nome`.
- Regra de campo ausente retornar `null`, sem inventar nem deduzir.
- Regras de formato: CNPJ só dígitos, data em `YYYY-MM-DD`,
  valor como número decimal sem `R$` e sem separador de milhar.
- Regra de fronteira: `cliente_nome` é o destinatário, não o emitente.
- Delimitador `<documento>` separando instrução de dado,
  como proteção contra prompt injection.
- `extractor.ts` chamando a API no formato `chat/completions`,
  compatível com Groq e OpenAI, trocando de provedor só pelo `.env`.
- Validação da saída com Zod, incluindo regex de CNPJ e de data.
- Evals com 5 casos, incluindo documento incompleto, documento sem dados
  e tentativa de injeção, com placar por caso e por campo.

### Resultado dos evals

- `invoice_extractor_v1.0.0`: 4/5 casos, 24/25 campos (96%)
  - Falha no caso "sem cliente e sem CNPJ": `data_emissao`
    esperado `"2026-01-02"`, obtido `null`.
