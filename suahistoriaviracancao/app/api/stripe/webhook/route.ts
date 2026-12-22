import { headers } from "next/headers";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { supabase } from "@/lib/supabase";
import {
  gerarTokenPresente,
  iniciarSegundaVersao,
  lerExtras,
  salvarExtras,
} from "@/lib/pedido";
import { obterPacote } from "@/lib/preco";
import { enviarPurchaseMetaCapi } from "@/lib/meta-capi";

export async function POST(req: Request) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
    apiVersion: "2026-07-29.dahlia",
  });

  const body = await req.text();
  const signature = (await headers()).get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 400 });
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err) {
    console.error("Webhook inválido:", err instanceof Error ? err.message : String(err));
    return NextResponse.json({ error: "Webhook inválido." }, { status: 400 });
  }

  // Cartão confirma em checkout.session.completed já pago; Pix pode
  // concluir a sessão antes de pagar e confirmar depois em
  // checkout.session.async_payment_succeeded. Só marca "pago" com
  // payment_status === "paid" para não liberar áudio sem pagamento.
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    const pedidoId = session.metadata?.pedido_id;
    // Sessões antigas, sem pacote no metadata, são do Essencial.
    const pacote = obterPacote(session.metadata?.pacote);

    if (pedidoId && session.payment_status === "paid") {
      // Confere o valor realmente pago contra o preço do pacote no
      // servidor antes de liberar qualquer coisa.
      if (session.amount_total !== pacote.centavos || session.currency !== "brl") {
        console.error(
          `Webhook: valor pago divergente do pacote ${pacote.id} (amount_total=${session.amount_total}, currency=${session.currency}). Pagamento não liberado.`
        );
        return NextResponse.json({ received: true });
      }

      const { data: pedido, error: erroBusca } = await supabase
        .from("pedidos")
        .select("*")
        .eq("id", pedidoId)
        .single();

      if (erroBusca || !pedido) {
        console.error("Webhook: pedido não encontrado para pagamento confirmado.");
        return NextResponse.json({ error: "Pedido não encontrado." }, { status: 500 });
      }

      const { data: pago, error } = await supabase
        .from("pedidos")
        .update({ pagamento_status: "pago" })
        .eq("id", pedidoId)
        .select()
        .single();

      if (error) {
        console.error("Erro ao confirmar pagamento:", error.message);
        return NextResponse.json({ error: "Erro ao confirmar pagamento." }, { status: 500 });
      }

      let atual = pago || { ...pedido, pagamento_status: "pago" };
      const extras = lerExtras(atual);

      // Grava o pacote pago e, no Presente, o token do link
      // compartilhável (gerado uma única vez).
      atual = await salvarExtras(atual, {
        pacote: pacote.id,
        ...(pacote.id === "presente" && !extras.presente_token
          ? { presente_token: gerarTokenPresente() }
          : {}),
      });

      // Purchase no Meta pelo servidor (se o token CAPI estiver
      // configurado), deduplicado com o evento do navegador.
      await enviarPurchaseMetaCapi({
        pedidoId,
        pacote,
        email: session.customer_details?.email || pedido.email,
      });

      // Segunda versão só agora, com o pagamento confirmado.
      // Se a geração falhar ao iniciar, o pagamento continua
      // registrado e o cliente pode tentar de novo na página do
      // pedido — por isso respondemos 200 mesmo assim, para a
      // Stripe não repetir o webhook e gerar em duplicidade.
      if (pacote.id !== "essencial") {
        try {
          await iniciarSegundaVersao(atual);
        } catch {
          console.error(
            "Webhook: pagamento confirmado, mas a segunda versão não iniciou; retry disponível na página do pedido."
          );
        }
      }
    }
  }

  return NextResponse.json({ received: true });
}
