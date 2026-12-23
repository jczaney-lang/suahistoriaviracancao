// Meta Pixel (navegador). IDs são públicos. Durante a transição,
// o site alimenta os dois datasets: o novo e o antigo da conta da
// Ana Paula. NEXT_PUBLIC_META_PIXEL_IDS aceita IDs separados por
// vírgula; sem ela, usa os dois abaixo. META_PIXEL_ID continua
// sendo o dataset principal (CAPI/servidor).
export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "3021448741561815";
export const META_PIXEL_ID_ANTIGO = "941774011688224";
export const META_PIXEL_IDS = Array.from(
  new Set(
    (process.env.NEXT_PUBLIC_META_PIXEL_IDS ||
      `${META_PIXEL_ID},${META_PIXEL_ID_ANTIGO}`)
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
  )
);

type DadosEvento = Record<string, unknown>;

type Fbq = {
  (...args: unknown[]): void;
  // Só existe depois que fbevents.js carrega de verdade. Antes
  // disso, fbq é apenas o stub que enfileira chamadas — e a fila
  // se perde se a página trocar antes do script chegar.
  callMethod?: (...args: unknown[]) => void;
};

declare global {
  interface Window {
    fbq?: Fbq;
  }
}

function pixelRealCarregado(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.fbq === "function" &&
    typeof window.fbq.callMethod === "function"
  );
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
  // trackSingle por dataset: mesmo evento e mesmo eventID em cada
  // pixel. A deduplicação do Meta é por dataset, então o eventID
  // igual não cancela um pixel contra o outro; ele deduplica o
  // navegador contra o CAPI dentro de cada dataset.
  for (const pixelId of META_PIXEL_IDS) {
    if (eventId) {
      window.fbq("trackSingle", pixelId, evento, dados, {
        eventID: eventId,
      });
    } else {
      window.fbq("trackSingle", pixelId, evento, dados);
    }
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

// Purchase uma vez por pedido neste navegador. A chave é v4 porque
// a v3 só alimentava o pixel novo; pedidos já travados na v3
// precisam disparar uma vez para o pixel antigo ao reabrir (o novo
// deduplica pelo mesmo eventID). A v2 era gravada com o evento
// apenas enfileirado no stub do
// Pixel, antes de fbevents.js carregar — se a página trocava, a
// fila se perdia e a trava impedia tentar de novo. Pedidos pagos
// na época do bug disparam ao reabrir a página. O eventID é o
// mesmo do CAPI (purchase-<pedidoId>), então o Meta deduplica se
// os dois chegarem. A trava só é gravada DEPOIS de o Pixel real
// (fbq.callMethod) receber a chamada.
export async function rastrearPurchaseMeta(
  pedidoId: string,
  valor: number,
  nomePacote: string
): Promise<boolean> {
  if (typeof window === "undefined" || !pedidoId) return false;
  const chave = `meta-purchase-v4-${pedidoId}`;
  try {
    if (window.localStorage.getItem(chave)) return true;
  } catch {
    // localStorage indisponível: segue e confia no eventID.
  }
  // Aguarda o Pixel real carregar (fbq.callMethod), não só o stub
  // que enfileira. Sem isso, o evento pode morrer na fila quando a
  // página redireciona logo após o retorno do Stripe.
  let pixelPronto = false;
  for (let i = 0; i < 40; i++) {
    if (pixelRealCarregado()) {
      pixelPronto = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (!pixelPronto) return false;
  const disparou = rastrearEventoMeta(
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
