import { headers } from "next/headers";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { supabase } from "@/lib/supabase";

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

    if (pedidoId && session.payment_status === "paid") {
      const { error } = await supabase
        .from("pedidos")
        .update({ pagamento_status: "pago" })
        .eq("id", pedidoId);

      if (error) {
        console.error("Erro ao confirmar pagamento:", error.message);
        return NextResponse.json({ error: "Erro ao confirmar pagamento." }, { status: 500 });
      }
    }
  }

  return NextResponse.json({ received: true });
}
