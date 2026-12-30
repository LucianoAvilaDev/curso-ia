# Saída Estruturada

## Retry e Fallback

Quando o modelo retorna JSON inválido, o sistema tenta reparar localmente.
Se falhar, faz retry com backoff exponencial com jitter.
Se todas as tentativas falharem, usa o fallback, que é o plano B.

## Validação com Zod

Usar safeParse em produção, nunca parse direto.
safeParse não lança exceção, retorna success true ou false com o erro detalhado.

# Embeddings

## Similaridade de Cosseno

Mede o ângulo entre dois vetores. Resultado perto de 1 indica significado parecido.
