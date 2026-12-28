# Guia do Projeto - Invoice Extractor

Guia de como este projeto foi construído e para que serve cada arquivo.

Este é o segundo projeto da Fase 1 - Prompt Engineering Profissional.
O primeiro foi o classificador de tickets, que transforma entrada aberta
em uma classe de um conjunto fechado.
Este é o extrator, que transforma entrada aberta em campos estruturados.

## A diferença entre classificar e extrair

|               | Classificador                     | Extrator                      |
| ------------- | --------------------------------- | ----------------------------- |
| Entrada       | Texto livre                       | Documento livre               |
| Saída         | Uma classe de um conjunto fechado | Vários campos tipados         |
| Erro típico   | Escolher a classe vizinha         | Inventar campo que não existe |
| Regra central | Definição de cada classe          | Ausente retorna `null`        |
| Eval          | Um campo por caso                 | Vários campos por caso        |

A regra mais importante da extração é a do `null`.
Sem ela, o modelo preenche o que falta com o valor mais provável,
e você grava no banco um dado que nunca existiu no documento.

## Estrutura do projeto

```
invoice-extractor/
  README.md            # como instalar e usar
  GUIDE.md             # como foi feito e cada arquivo explicado
  CHANGELOG.md         # histórico de versões e motivos das mudanças
  documentos/          # arquivos .txt de exemplo para teste manual
    nota1.txt
    nota2.txt
    nota3.txt
  .env                 # chave de API, nunca commitar
  .env.example         # modelo do .env
  .gitignore           # o que o Git deve ignorar
  package.json         # dependências e scripts
  tsconfig.json        # configuração do TypeScript
  src/
    prompts/
      invoice_extractor_v1.0.0.ts
      invoice_extractor_v1.1.0.ts
    extractor.ts
    index.ts
    evals/
      cases.ts
      run-eval.ts
```

Regra de organização: documento do projeto fica na raiz,
código fica dentro de `src`, arquivo de teste manual fica em `documentos`.

## Como o projeto foi feito, passo a passo

### Passo 1: Criar a base

```powershell
mkdir invoice-extractor
cd invoice-extractor
pnpm init
pnpm add -D typescript tsx @types/node
pnpm add zod dotenv
mkdir src
mkdir src\prompts
mkdir src\evals
```

Mesma stack do classificador, de propósito.
O padrão se repete: prompt versionado, chamada de API separada,
saída validada, evals com placar. Só muda o tipo de tarefa.

### Passo 2: Configurar o TypeScript

`tsconfig.json` com `strict: true` e `"types": ["node"]` desde o início,
para não repetir o erro `Cannot find name 'process'` do primeiro projeto.

### Passo 3: Definir o schema antes do prompt

Em extração, o schema é o contrato. Primeiro decide os campos e os tipos,
depois escreve o prompt pedindo exatamente aquilo.

Campos definidos: `cnpj_emitente`, `numero_nota`, `data_emissao`,
`valor_total` e `cliente_nome`. Todos anuláveis, porque documento real
vem incompleto.

### Passo 4: Escrever o prompt v1.0.0

Sem few-shot, porque o schema já era claro.
As regras ficaram concentradas em formato e ausência de dado,
que é onde extração quebra.

### Passo 5: Validar formato, não só presença

O Zod aqui valida mais que no classificador:
CNPJ com exatamente 14 dígitos, data no padrão `YYYY-MM-DD`,
valor não negativo. Se o modelo retornar CNPJ com pontuação,
a validação barra em vez de gravar lixo.

### Passo 6: Criar evals cobrindo os casos difíceis

Documento completo, documento incompleto, valor com milhar,
documento sem dado nenhum e tentativa de prompt injection.

### Passo 7: Rodar o eval e diagnosticar a falha

Resultado da v1.0.0: 4/5 casos, 24/25 campos.
Falha no caso "sem cliente e sem CNPJ": `data_emissao`
esperado `"2026-01-02"`, obtido `null`.

O documento dizia `Data: 02/01/2026` e a regra do prompt dizia
"se a data estiver ambígua, retorne null".
A data era ambígua de verdade: 2 de janeiro no Brasil,
1 de fevereiro nos Estados Unidos. O modelo obedeceu a regra.
Quem falhou foi a especificação, que não disse qual convenção usar.

Lição: FAIL no eval nem sempre é erro do modelo.
Às vezes é erro da sua especificação, e o eval mostra onde.

### Passo 8: Corrigir na v1.1.0, sem tocar na v1.0.0

Duas regras novas:

1. Data numérica está sempre no formato brasileiro `DD/MM/YYYY`
2. Se houver uma única data no documento, ela é a data de emissão,
   mesmo escrita apenas como `Data:`

Resultado: 5/5 casos, 25/25 campos.
Mesmo eval, placar comparável, melhoria provada e não opinada.

### Passo 9: Aceitar entrada real pelo terminal

O `index.ts` começou com documento fixo no código.
Depois passou a ler um arquivo, depois vários documentos no mesmo
arquivo separados por `---`, depois vários arquivos e pasta inteira.

Essa evolução é só da ferramenta de teste manual.
A função `extractInvoice(documento)` nunca mudou de assinatura,
porque ela só recebe uma string e devolve o objeto validado.

## Cada arquivo explicado

### `package.json`

Nome, versão, dependências e scripts do projeto.

- `pnpm dev` roda `src/index.ts`, aceitando arquivos ou pasta como argumento
- `pnpm eval` roda `src/evals/run-eval.ts`
- `pnpm typecheck` roda `tsc --noEmit`, só verifica tipos

O campo `"type": "module"` faz o Node usar `import` em vez de `require`.

### `tsconfig.json`

Configuração do TypeScript, com `strict: true`,
`module` e `moduleResolution` como `NodeNext` e `"types": ["node"]`.

Por causa do `NodeNext`, os imports relativos terminam com `.js`,
mesmo o arquivo sendo `.ts`. Exemplo: `from "./extractor.js"`.

### `.env`

Segredo e configuração por ambiente: `LLM_API_KEY`, `LLM_BASE_URL`
e `LLM_MODEL`. Nunca vai para o Git.

Como o código usa o formato `chat/completions`, compatível com OpenAI,
trocar Groq por OpenAI ou OpenRouter é só trocar essas três linhas.

### `.env.example`

Modelo do `.env` sem chave real. Vai para o Git, o `.env` não.

### `.gitignore`

Ignora `node_modules`, `.env` e `dist`.

### `README.md`

Manual de uso. Responde: como eu uso isso?

### `GUIDE.md`

Este arquivo. Responde: como isso funciona por dentro?

### `CHANGELOG.md`

Histórico de versões, da mais nova para a mais antiga.
Responde: o que mudou, quando e por quê?

Fica na raiz, junto com `README.md` e `GUIDE.md`,
porque documenta o projeto inteiro, não só o código da `src`.

Neste projeto ele registra as duas versões do prompt,
o motivo da correção da data ambígua e o placar dos evals
antes e depois: 24/25 campos na v1.0.0, 25/25 na v1.1.0.

Mudança que ainda não virou lançamento fica na seção `[Não lançado]`.
Foi o caso da leitura de vários arquivos: entrou no changelog,
mas não gerou versão nova de prompt, porque o prompt não mudou.

Não confunda os dois changelogs:

- O campo `changelog` dentro do arquivo do prompt resume aquela versão
- O `CHANGELOG.md` na raiz é o histórico completo do projeto

### `documentos/nota1.txt`, `nota2.txt`, `nota3.txt`

Arquivos de teste manual, cada um com mais de uma nota
separadas por uma linha com `---`.

- `nota1.txt`: duas notas completas do mesmo emitente
- `nota2.txt`: três recibos, o do meio só com número e valor,
  para testar se dado vaza de um documento para o outro
- `nota3.txt`: uma nota com data por extenso e um cupom fiscal
  sem rótulos, com consumidor não identificado

Estes arquivos não são eval. Eval tem resposta esperada e placar.
Arquivo em `documentos` é para você olhar a saída com os próprios olhos
e descobrir caso novo que merece virar eval.

### `src/prompts/invoice_extractor_v1.0.0.ts`

Primeira versão do prompt, preservada como registro histórico.
Não é mais importada por nenhum arquivo, e é assim que tem que ser:
versão avaliada não se edita e não se apaga, porque ela é a prova
do placar que o changelog registra.

### `src/prompts/invoice_extractor_v1.1.0.ts`

Versão atual do prompt. Exporta um objeto com:

- `name` e `version`: `invoice_extractor`, versão `1.1.0`
- `temperature: 0`: extração é tarefa determinística, sem criatividade
- `changelog`: o que mudou e por quê
- `system`: papel, regras e formato de saída
- `buildUserPrompt(documento)`: monta a mensagem com o documento delimitado

Regras que merecem atenção:

**Campo ausente retorna `null`.** A regra central da extração.

**Formato explícito de cada campo.** CNPJ só dígitos,
data em `YYYY-MM-DD`, valor como número sem `R$` e sem milhar.
Sem isso, cada documento volta num formato diferente
e quem consome o JSON quebra.

**Data sempre brasileira.** Regra que nasceu de um FAIL real de eval.

**`cliente_nome` é o destinatário, não o emitente.**
Regra de fronteira. Sem ela, o modelo pega o primeiro nome do documento,
que geralmente é o da empresa que emitiu.

**Delimitador `<documento>`.** Separa instrução de dado
e protege contra prompt injection dentro do documento.

**Sem few-shot.** O schema e as regras já eram suficientes,
e o eval provou isso com 25/25 campos.
Few-shot entra quando a regra escrita não dá conta,
não por padrão.

### `src/extractor.ts`

A ponte entre o código e a API do LLM:

1. Lê `LLM_API_KEY`, `LLM_BASE_URL` e `LLM_MODEL` do ambiente
2. Se faltar alguma, lança erro claro
3. Monta `POST /chat/completions` com `system` e `user`
4. Chama a API com `fetch` e a chave no header `Authorization`
5. Se a API retornar erro HTTP, lança erro com status e corpo
6. Faz `JSON.parse` no texto retornado
7. Valida com o schema do Zod
8. Retorna o objeto tipado como `Invoice`

O schema é o contrato:

```ts
const OutputSchema = z.object({
  cnpj_emitente: z
    .string()
    .regex(/^\d{14}$/)
    .nullable(),
  numero_nota: z.string().min(1).nullable(),
  data_emissao: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  valor_total: z.number().nonnegative().nullable(),
  cliente_nome: z.string().min(1).nullable(),
});
```

Todos os campos são `nullable` porque ausência de dado é resposta válida.
O que não é válido é formato errado, e é isso que o regex barra.

O tipo `Invoice` vem de `z.infer`, então tipo e validação
nunca ficam dessincronizados.

Este arquivo não contém texto de prompt. Ele importa o prompt versionado.

### `src/index.ts`

Ferramenta de teste manual pelo terminal. Não faz parte da lógica.

O que ele faz:

- Lê os caminhos de `process.argv.slice(2)`
- Para cada caminho, verifica com `stat` se é arquivo ou pasta
- Se for pasta, lista os `.txt` de dentro com `readdir`, em ordem alfabética
- Lê cada arquivo com `readFile` em UTF-8
- Quebra o conteúdo em documentos pela linha `---`
- Processa um documento por vez, em sequência, com `try/catch` por documento
- Sem argumento, usa um documento de exemplo embutido

Sequencial de propósito: processar em paralelo com `Promise.all`
estouraria o limite de requisições por minuto do plano gratuito.

`try/catch` por documento também de propósito:
num lote real, um documento com erro não pode derrubar os outros.

Num sistema de verdade, a entrada viria de uma rota de API,
de um upload de PDF com texto extraído ou de um e-mail.
A função `extractInvoice` continuaria exatamente a mesma.

### `src/evals/cases.ts`

Casos de teste com documento e resposta esperada completa,
tipados como `Invoice` para o TypeScript barrar caso mal escrito.

Cobertura escolhida:

- Nota completa padrão
- Documento sem cliente e sem CNPJ, testando `null`
- Valor com milhar e centavos, testando conversão de formato
- Documento sem dado nenhum, tudo `null`
- Tentativa de injeção dentro do documento

### `src/evals/run-eval.ts`

Executor dos evals, com placar em dois níveis: caso e campo.

Ele compara campo a campo e imprime, para cada campo errado,
o esperado e o obtido. É essa linha que permite diagnosticar
se o problema é regra faltando, formato ambíguo ou limite do modelo.

## Fluxo completo de uma extração

```
terminal
  -> src/index.ts resolve arquivos e pastas
    -> lê cada .txt e quebra em documentos pelo separador ---
      -> para cada documento, chama extractInvoice
        -> src/extractor.ts importa o prompt versionado
          -> monta system + user com o documento delimitado
            -> POST para a API da Groq
              -> modelo retorna texto em JSON
            -> JSON.parse transforma texto em objeto
          -> Zod valida formato e tipos
        -> retorna Invoice tipado
      -> imprime o resultado, ou o erro daquele documento
    -> segue para o próximo documento
```

## Como evoluir o prompt sem quebrar

1. Rode `pnpm eval` e anote o placar atual
2. Copie o arquivo do prompt para a nova versão
3. Atualize `version` e `changelog` com o motivo da mudança
4. Atualize os imports em `extractor.ts`, `index.ts` e `run-eval.ts`
5. Rode `pnpm eval` e compare os placares
6. Registre no `CHANGELOG.md` com motivo e placar antes e depois

Se um caso novo falhar nos arquivos de `documentos`,
transforme ele em caso de eval em `src/evals/cases.ts` antes de corrigir.
Corrigir sem eval é trocar um chute por outro.

## O que este projeto ensina

- Extração é entrada aberta para campos estruturados tipados
- Campo ausente retorna `null`, nunca valor inventado
- Formato de cada campo precisa estar escrito no prompt
- Validação com Zod barra formato errado antes de virar dado gravado
- Eval de extração tem placar por campo, não só por caso
- FAIL no eval pode ser erro da especificação, não do modelo
- Ambiguidade de convenção, como data brasileira ou americana,
  precisa ser resolvida na regra, não deixada para o modelo decidir
- Few-shot entra quando a regra não dá conta, não por padrão
- Cada documento é uma chamada de API separada
- Versão do prompt e versão do projeto são independentes
