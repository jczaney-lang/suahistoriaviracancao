import { createHash } from "crypto";
import { META_PIXEL_ID } from "@/lib/meta-pixel";
import type { Pacote } from "@/lib/preco";

function hash(valor: string): string {
  return createHash("sha256").update(valor.trim().toLowerCase()).digest("hex");
}

// Purchase pelo servidor (Conversions API), a partir do webhook do
// Stripe com pagamento confirmado. Só roda se META_CAPI_ACCESS_TOKEN
// estiver na Vercel; sem token, é no-op e vale o Purchase do navegador.
// Mesmo event_id do navegador (purchase-<pedido>) para deduplicar.
export async function enviarPurchaseMetaCapi(params: {
  pedidoId: string;
  pacote: Pacote;
  email?: string | null;
}) {
  const token = process.env.META_CAPI_ACCESS_TOKEN;
  if (!token) return;
  try {
    const userData: Record<string, unknown> = {};
    if (params.email) userData.em = [hash(params.email)];
    const resposta = await fetch(
      `https://graph.facebook.com/v21.0/${META_PIXEL_ID}/events`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_token: token,
          data: [
            {
              event_name: "Purchase",
              event_time: Math.floor(Date.now() / 1000),
              event_id: `purchase-${params.pedidoId}`,
              action_source: "website",
              event_source_url: "https://www.suahistoriaviracancao.com.br",
              user_data: userData,
              custom_data: {
                currency: "BRL",
                value: params.pacote.centavos / 100,
                content_name: `Pacote ${params.pacote.nome}`,
                content_category: "musica-personalizada",
              },
            },
          ],
        }),
      }
    );
    if (!resposta.ok) {
      console.error("Meta CAPI Purchase falhou:", resposta.status);
    }
  } catch {
    console.error("Meta CAPI Purchase: falha de rede.");
  }
}
