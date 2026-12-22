// Meta Pixel (navegador). O ID é público; pode ser trocado pela
// variável NEXT_PUBLIC_META_PIXEL_ID na Vercel sem mudar código.
export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "3021448741561815";

type DadosEvento = Record<string, unknown>;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

// Retorna true só se o fbq existia e recebeu a chamada. Antes, o
// retorno era ignorado e o Purchase era marcado como enviado mesmo
// quando o script do Pixel ainda não tinha carregado — o evento se
// perdia para sempre por causa da trava "uma vez por pedido".
export function rastrearEventoMeta(
  evento: string,
  dados: DadosEvento = {},
  eventId?: string
): boolean {
  if (typeof window === "undefined" || typeof window.fbq !== "function") {
    return false;
  }
  if (eventId) {
    window.fbq("track", evento, dados, { eventID: eventId });
  } else {
    window.fbq("track", evento, dados);
  }
  return true;
}

// Aguarda o fbq ficar pronto (script afterInteractive) com retry
// limitado, em vez de descartar o evento na primeira tentativa.
export async function rastrearEventoMetaComRetry(
  evento: string,
  dados: DadosEvento = {},
  eventId?: string,
  tentativas = 40,
  intervaloMs = 250
): Promise<boolean> {
  for (let i = 0; i < tentativas; i++) {
    if (rastrearEventoMeta(evento, dados, eventId)) return true;
    await new Promise((resolve) => setTimeout(resolve, intervaloMs));
  }
  return false;
}

// Purchase uma vez por pedido neste navegador. A chave é v2 porque
// a v1 era gravada mesmo sem o evento sair; pedidos pagos na época
// do bug disparam ao reabrir a página. O eventID é o mesmo do CAPI
// (purchase-<pedidoId>), então o Meta deduplica se os dois chegarem.
// A trava só é gravada DEPOIS de o fbq aceitar a chamada.
export async function rastrearPurchaseMeta(
  pedidoId: string,
  valor: number,
  nomePacote: string
): Promise<boolean> {
  if (typeof window === "undefined" || !pedidoId) return false;
  const chave = `meta-purchase-v2-${pedidoId}`;
  try {
    if (window.localStorage.getItem(chave)) return true;
  } catch {
    // localStorage indisponível: segue e confia no eventID.
  }
  const disparou = await rastrearEventoMetaComRetry(
    "Purchase",
    {
      content_name: `Pacote ${nomePacote}`,
      content_category: "musica-personalizada",
      currency: "BRL",
      value: valor,
    },
    `purchase-${pedidoId}`
  );
  if (disparou) {
    try {
      window.localStorage.setItem(chave, "1");
    } catch {
      // Sem trava local, o eventID continua deduplicando no Meta.
    }
  }
  return disparou;
}
