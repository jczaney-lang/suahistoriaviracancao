// Fonte única do preço da música personalizada.
// Usado no Hero, na tela de resultado e no checkout do Stripe,
// para o valor nunca divergir entre as telas.
export const PRECO_CENTAVOS = 4990; // R$ 49,90

export const PRECO_FORMATADO = (PRECO_CENTAVOS / 100).toLocaleString(
  "pt-BR",
  { style: "currency", currency: "BRL" }
);
