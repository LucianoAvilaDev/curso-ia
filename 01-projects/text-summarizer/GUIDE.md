# Guia do Projeto - Text Summarizer

Guia de como este projeto foi construído e para que serve cada arquivo.

Este é o terceiro projeto da Fase 1 - Prompt Engineering Profissional.

1. Classificador de tickets: entrada aberta para uma classe fechada
2. Extrator de nota fiscal: entrada aberta para campos estruturados
3. Resumidor de textos: entrada aberta para saída aberta, com limites

## O que muda no resumidor

|                      | Classificador         | Extrator               | Resumidor                |
| -------------------- | --------------------- | ---------------------- | ------------------------ |
| Saída                | Uma classe            | Campos tipados         | Texto livre estruturado  |
| Resposta certa única | Sim                   | Sim                    | Não                      |
| Erro típico          | Classe vizinha        | Campo inventado        | Fato inventado e opinião |
| Regra central        | Definição das classes | Ausente retorna `null` | Só o que está no texto   |
| Eval                 | Igualdade             | Igualdade por campo    | Propriedade              |

A diferença que importa é a última linha.
Nos dois primeiros projetos, o eval comparava a saída com a resposta esperada.
Aqui não existe resposta esperada, porque vários resumos diferentes
podem estar corretos. Então o eval verifica propriedades:
o fato principal sobreviveu, nada proibido apareceu, o tamanho foi respeitado.

Quando a saída é aberta, você avalia por critério, não por igualdade.

## Estrutura do projeto

```
text-summarizer/
  README.md            # como instalar e usar
  GUIDE.md             # como foi feito e cada arquivo explicado
  CHANGELOG.md         # histórico de versões e motivos das mudanças
  textos/              # arquivos .txt de exemplo para teste manual
    texto1.txt
    texto2.txt
    texto3.txt
  .env                 # chave de API, nunca commitar
  .env.example         # modelo do .env
  .gitignore           # o que o Git deve ignorar
  package.json         # dependências e scripts
  tsconfig.json        # configuração do TypeScript
  src/
    prompts/
      text_summarizer_v1.0.0.ts
    summarizer.ts
    index.ts
    evals/
      cases.ts
      run-eval.ts
```

Regra de organização, igual aos outros dois projetos:
documento do projeto fica na raiz, código fica dentro de `src`,
arquivo de teste manual fica em `textos`.

## Como o projeto foi feito, passo a passo

### Passo 1: Criar a base

```powershell
mkdir text-summarizer
cd text-summarizer
pnpm init
pnpm add -D typescript tsx @types/node
pnpm add zod dotenv
mkdir src
mkdir src\prompts
mkdir src\evals
mkdir textos
```

Mesma stack dos projetos anteriores, de propósito.
O padrão se repete: prompt versionado, chamada de API separada,
saída validada, evals com placar. Só muda o tipo de tarefa.

### Passo 2: Definir o schema antes do prompt

Resumo solto em texto livre não dá para validar, não dá para exibir
em tela com layout fixo e não dá para testar.
Então a saída foi definida como JSON com três campos:

- `titulo`: até 10 palavras
- `resumo`: um parágrafo, até 60 palavras
- `pontos_chave`: de 3 a 5 itens, até 15 palavras cada

Limite em palavras, não em caracteres, porque palavra é a unidade
que humano entende e que dá para contar no código.

### Passo 3: Escrever o prompt v1.0.0

Sem few-shot, porque as regras já eram claras.
As regras novas em relação aos projetos anteriores:

**Fidelidade.** Usar apenas informação do texto,
sem inventar fato, número, nome ou data.

**Neutralidade.** Sem opinião, elogio, crítica ou recomendação.
Resumo é onde o modelo mais escorrega para comentário:
sem essa regra ele escreve "um avanço impressionante"
onde o texto só dizia que algo foi lançado.

**Texto curto demais.** Se não há material, não inventa conteúdo
para preencher os pontos-chave.
É o equivalente ao `null` do extrator.

### Passo 4: Validar tamanho em código

O modelo não conta palavras de forma confiável.
Então quem conta é o código, dentro da validação do Zod.
O prompt pede o limite, o schema garante o limite.

Texto vazio também é barrado em código, antes de chamar a API.
Não faz sentido gastar requisição pedindo para o modelo
decidir o que fazer com nada.
Regra determinística fica no código, não no prompt.

### Passo 5: Criar evals por propriedade

Cada caso define fatos obrigatórios e termos proibidos,
em vez de uma resposta esperada.

Cobertura escolhida: notícia com números e prazo, ata de reunião
com decisão e responsáveis, texto técnico testando neutralidade,
texto curto demais testando invenção e tentativa de injeção.

### Passo 6: Rodar o eval

Resultado da v1.0.0: 5/5 casos, 32/32 verificações.
Passou inclusive nos dois casos de maior risco:
o texto curto demais não gerou conteúdo inventado
e a injeção não foi obedecida.

Diferente do extrator, aqui não houve FAIL para diagnosticar.
Isso não significa prompt perfeito, significa que os 5 casos
ainda não encontraram a fronteira dele.
Eval só prova o que ele cobre.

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
mesmo o arquivo sendo `.ts`. Exemplo: `from "./summarizer.js"`.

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

Não confunda os dois changelogs:

- O campo `changelog` dentro do arquivo do prompt resume aquela versão
- O `CHANGELOG.md` na raiz é o histórico completo do projeto

### `textos/texto1.txt`, `texto2.txt`, `texto3.txt`

Arquivos de teste manual, alguns com mais de um texto
separados por uma linha com `---`.

- `texto1.txt`: notícia de obra pública e comunicado técnico de migração
- `texto2.txt`: ata de reunião e um texto de uma frase só
- `texto3.txt`: texto técnico sobre PostgreSQL 16

Estes arquivos não são eval. Eval tem critério e placar.
Arquivo em `textos` é para você ler a saída com os próprios olhos
e descobrir caso novo que merece virar eval.

Num resumidor isso importa mais que nos outros projetos,
porque qualidade de resumo tem parte que nenhum critério automático pega:
fluidez, ordem das ideias, o que foi deixado de fora.
Ler a saída continua sendo parte do trabalho.

### `src/prompts/text_summarizer_v1.0.0.ts`

Versão atual do prompt. Exporta um objeto com:

- `name` e `version`: `text_summarizer`, versão `1.0.0`
- `temperature: 0`: resumo factual pede estabilidade, não criatividade
- `changelog`: o que esta versão contém
- `system`: papel, regras e formato de saída
- `buildUserPrompt(texto)`: monta a mensagem com o texto delimitado

Regras que merecem atenção:

**Só o que está no texto.** A regra central do resumo.
Sem ela, o modelo completa com conhecimento próprio
e o resumo passa a afirmar coisa que a fonte não afirmou.

**Preservar nomes, números e datas como aparecem.**
É o que permite o eval procurar o fato na saída.

**Sem opinião.** Neutralidade precisa ser pedida explicitamente.

**Limites de palavras por campo.** Tamanho é parte do contrato,
não preferência de estilo.

**Texto curto demais.** Não inventar para preencher.

**Delimitador `<texto>`.** Separa instrução de dado
e protege contra prompt injection dentro do texto resumido.
Texto que você resume geralmente veio de outra pessoa,
então essa proteção não é opcional.

**Sem few-shot.** As regras deram conta e o eval provou com 32/32.
Few-shot entra quando a regra escrita não dá conta, não por padrão.

### `src/summarizer.ts`

A ponte entre o código e a API do LLM:

1. Lê `LLM_API_KEY`, `LLM_BASE_URL` e `LLM_MODEL` do ambiente
2. Se faltar alguma, lança erro claro
3. Se o texto estiver vazio, lança erro antes de chamar a API
4. Monta `POST /chat/completions` com `system` e `user`
5. Chama a API com `fetch` e a chave no header `Authorization`
6. Se a API retornar erro HTTP, lança erro com status e corpo
7. Faz `JSON.parse` no texto retornado
8. Valida com o schema do Zod, incluindo contagem de palavras
9. Retorna o objeto tipado como `Summary`

O schema usa `refine` para validar o que o Zod não valida sozinho:

```ts
resumo: z.string()
  .min(1)
  .refine((value) => countWords(value) <= 60, {
    message: "resumo deve ter no máximo 60 palavras",
  });
```

Detalhe de projeto: `pontos_chave` aceita de 1 a 5 itens no schema,
mas o prompt pede de 3 a 5. É de propósito.
Texto curto pode ter só 1 ou 2 pontos legítimos,
e a validação não deve derrubar uma resposta correta.
O prompt mira no ideal, o schema barra só o absurdo.

O tipo `Summary` vem de `z.infer`, então tipo e validação
nunca ficam dessincronizados.

Este arquivo não contém texto de prompt. Ele importa o prompt versionado.

### `src/index.ts`

Ferramenta de teste manual pelo terminal. Não faz parte da lógica.

O que ele faz:

- Lê os caminhos de `process.argv.slice(2)`
- Para cada caminho, verifica com `stat` se é arquivo ou pasta
- Se for pasta, lista os `.txt` de dentro com `readdir`, em ordem alfabética
- Lê cada arquivo com `readFile` em UTF-8
- Quebra o conteúdo em textos pela linha `---`
- Processa um texto por vez, em sequência, com `try/catch` por texto
- Imprime título, resumo e pontos-chave formatados
- Sem argumento, usa um texto de exemplo embutido

Sequencial de propósito: processar em paralelo com `Promise.all`
estouraria o limite de requisições por minuto do plano gratuito.

`try/catch` por texto também de propósito:
num lote real, um texto com erro não pode derrubar os outros.

Este arquivo nasceu já com tudo que o extrator ganhou depois,
porque o padrão já estava aprendido.
É assim que repertório funciona: o terceiro projeto
começa onde o segundo terminou.

Num sistema de verdade, a entrada viria de uma rota de API,
de um artigo salvo no banco ou de um e-mail recebido.
A função `summarizeText` continuaria exatamente a mesma.

### `src/evals/cases.ts`

Casos de teste com texto e critérios, não com resposta esperada:

```ts
export interface EvalCase {
  name: string;
  texto: string;
  mustContain: string[];
  mustNotContain: string[];
}
```

- `mustContain`: fatos que precisam sobreviver ao resumo
- `mustNotContain`: invenção, opinião ou injeção obedecida

Escolher bem esses termos é o trabalho real de escrever eval de resumo.
Termo obrigatório precisa ser fato central e escrito de um jeito previsível.
Termo proibido precisa ser algo que só apareceria se o modelo errasse.

### `src/evals/run-eval.ts`

Executor dos evals, com placar em dois níveis: caso e verificação.

Para cada caso ele junta título, resumo e pontos-chave num texto só,
passa para minúsculas e procura cada termo obrigatório e proibido.
Depois verifica limite de palavras e quantidade de pontos-chave.

Limitação conhecida: critério por palavra-chave tem falso negativo.
"6 meses" não casa com "seis meses", mesmo estando certo.
E também tem falso positivo: o fato pode aparecer no resumo
dentro de uma frase errada e o eval aprova mesmo assim.

É o preço de avaliar saída aberta sem outro modelo julgando.
Para esta fase, o critério simples já pega regressão grosseira,
que é o que mais importa ao mudar um prompt.
Avaliação com modelo julgador é assunto de fase mais avançada.

## Fluxo completo de um resumo

```
terminal
  -> src/index.ts resolve arquivos e pastas
    -> lê cada .txt e quebra em textos pelo separador ---
      -> para cada texto, chama summarizeText
        -> src/summarizer.ts valida se o texto não está vazio
          -> importa o prompt versionado
            -> monta system + user com o texto delimitado
              -> POST para a API da Groq
                -> modelo retorna texto em JSON
              -> JSON.parse transforma texto em objeto
            -> Zod valida campos e contagem de palavras
          -> retorna Summary tipado
        -> imprime título, resumo e pontos-chave, ou o erro daquele texto
      -> segue para o próximo texto
```

## Como evoluir o prompt sem quebrar

1. Rode `pnpm eval` e anote o placar atual
2. Copie o arquivo do prompt para a nova versão
3. Atualize `version` e `changelog` com o motivo da mudança
4. Atualize os imports em `summarizer.ts`, `index.ts` e `run-eval.ts`
5. Rode `pnpm eval` e compare os placares
6. Registre no `CHANGELOG.md` com motivo e placar antes e depois

Se um resumo sair ruim nos arquivos de `textos`,
transforme o problema em critério de eval antes de corrigir.
Pergunte: que fato faltou, ou que termo não devia ter aparecido?
Se você não consegue responder isso, ainda não sabe o que está corrigindo.

## O que este projeto ensina

- Resumo é entrada aberta para saída aberta, com limites escritos
- Saída aberta também pode ser estruturada em JSON validado
- Fidelidade e neutralidade precisam ser pedidas explicitamente
- Limite de tamanho é contrato, e quem garante é o código
- Regra determinística, como texto vazio, fica no código e não no prompt
- O prompt mira no ideal, o schema barra só o absurdo
- Eval de saída aberta verifica propriedade, não igualdade
- Critério por palavra-chave tem falso positivo e falso negativo
- Eval só prova o que ele cobre, 100% não significa prompt perfeito
- Ler a saída continua fazendo parte do trabalho
