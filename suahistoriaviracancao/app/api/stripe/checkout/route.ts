import { NextResponse } from "next/server";
import Stripe from "stripe";
import { PRECO_CENTAVOS } from "@/lib/preco";

export async function POST(req: Request) {
  try {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) {
      console.error("STRIPE_SECRET_KEY não configurada.");
      return NextResponse.json(
        { error: "Pagamento indisponível no momento." },
        { status: 500 }
      );
    }

    const stripe = new Stripe(secretKey, {
      apiVersion: "2026-07-29.dahlia",
    });

    const { pedidoId } = await req.json();
    if (!pedidoId) {
      return NextResponse.json({ error: "pedidoId não informado." }, { status: 400 });
    }

    const base: Stripe.Checkout.SessionCreateParams = {
      mode: "payment",
      metadata: { pedido_id: pedidoId },
      line_items: [
        {
          // Preço dinâmico a partir da constante única (lib/preco.ts),
          // em vez do price fixo antigo cadastrado no Stripe.
          price_data: {
            currency: "brl",
            unit_amount: PRECO_CENTAVOS,
            product_data: {
              name: "Música personalizada — Sua História Vira Canção",
            },
          },
          quantity: 1,
        },
      ],
      success_url: `https://suahistoriaviracancao.com.br/sucesso?pedidoId=${pedidoId}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: "https://suahistoriaviracancao.com.br/",
    };

    let session: Stripe.Checkout.Session;
    try {
      // Pix + cartão. Se o Pix ainda não estiver habilitado na conta
      // Stripe, a criação falha e caímos para só cartão, sem quebrar
      // a venda. Habilitar o Pix no painel do Stripe ativa o Pix aqui
      // automaticamente, sem mudar código.
      session = await stripe.checkout.sessions.create({
        ...base,
        payment_method_types: ["pix", "card"],
      });
    } catch (error) {
      console.error("Checkout com Pix falhou, tentando só cartão:", String(error));
      session = await stripe.checkout.sessions.create({
        ...base,
        payment_method_types: ["card"],
      });
    }

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("Erro no checkout:", String(error));
    return NextResponse.json(
      { error: "Erro ao iniciar pagamento. Tente novamente." },
      { status: 500 }
    );
  }
}
