# Prompt Engineering Profissional

## Estrutura de um Prompt Profissional

Um prompt profissional pode ser organizado em papel, tarefa,
contexto, regras, formato e exemplos. O papel define a perspectiva
de atuação. A tarefa diz o que deve ser feito. O contexto fornece
os dados necessários. As regras limitam o comportamento. O formato
define a estrutura da saída. Os exemplos mostram casos concretos.

Separar essas partes reduz ambiguidade e facilita manutenção.
Quando o resultado piora, fica mais fácil descobrir se o problema
está na tarefa, no contexto, nas regras ou no formato esperado.

## Papel Tarefa e Contexto

Papel não é fantasia. Dizer que o modelo é um especialista não cria
conhecimento novo, mas pode orientar vocabulário, nível de detalhe
e critérios de resposta.

A tarefa deve ser específica e verificável. O contexto deve conter
somente a informação necessária para executar a tarefa. Contexto
excessivo, contraditório ou irrelevante piora a qualidade e aumenta
o custo da chamada.

## Regras e Restrições

Regras dizem o que o modelo deve fazer, o que não deve fazer e como
lidar com casos limites. Boas regras são concretas. Em vez de pedir
uma resposta curta, é melhor definir limite de palavras, campos
obrigatórios, valores permitidos e comportamento quando a informação
não estiver disponível.

Restrições importantes não devem depender apenas do prompt quando
podem ser validadas por código. O prompt orienta o modelo. A
validação protege o sistema.

## Formato de Saída

Formato de saída define como a resposta deve ser entregue. Pode ser
texto livre, lista, tabela, JSON ou outro formato consumível pelo
sistema. Quanto mais automática for a etapa seguinte, mais rígido
precisa ser o formato.

Definir formato no prompt ajuda, mas não garante conformidade.
Sistemas profissionais validam a saída depois da geração e tratam
respostas inválidas com retry, reparo ou fallback.

## Few-Shot e Exemplos

Few-shot é a técnica de incluir exemplos de entrada e saída no
prompt para mostrar o comportamento esperado. Exemplos são úteis
para calibrar classificação, tom, formato e fronteiras entre
categorias parecidas.

Os exemplos devem cobrir casos normais e casos limites. Exemplo
mal escolhido ensina o comportamento errado. Muitos exemplos também
consomem contexto e podem fazer o modelo copiar detalhes que não
deveriam ser generalizados.

## Delimitadores entre Instrução e Dados

Delimitadores separam instrução de dados. Isso é importante quando
o texto analisado vem do usuário, de um documento ou de uma fonte
externa e pode conter comandos disfarçados de conteúdo.

Sem separação clara, o modelo pode tratar uma frase do documento
como se fosse uma nova instrução. Delimitadores não resolvem todo
o problema de prompt injection, mas reduzem confusão estrutural
entre o que deve ser obedecido e o que deve ser apenas analisado.

## Chain of Thought

Chain of Thought é a técnica de induzir o modelo a desenvolver
etapas intermediárias antes da resposta final. Pode ajudar em
problemas com várias etapas, mas aumenta custo, latência e
quantidade de texto gerado.

Em sistemas profissionais, muitas vezes é melhor pedir uma
justificativa curta e auditável, como um campo de motivo, em vez
de expor raciocínio longo. A decisão final continua precisando
de validação e avaliação com casos reais.

## Versionamento de Prompts

Prompt usado em sistema deve ser tratado como código. Cada versão
precisa ter nome, número de versão, modelo utilizado, temperatura,
data, motivo da mudança e casos de avaliação.

Sem versionamento, não é possível saber qual alteração melhorou
ou piorou o comportamento. Também não é possível reproduzir um
resultado antigo nem voltar para uma versão anterior com segurança.

## Evals de Prompt

Eval é um conjunto de casos usados para medir o comportamento de
um prompt ou sistema de IA. Cada caso possui entrada, saída
esperada ou critério de aceitação e uma forma objetiva de verificar
se passou.

Eval bom inclui casos normais, casos limites, casos ambíguos e
casos que já falharam antes. Sem eval, qualquer mudança de prompt
vira opinião. Com eval, a mudança pode ser comparada.
