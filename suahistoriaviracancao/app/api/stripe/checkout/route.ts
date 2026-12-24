import { NextResponse } from "next/server";
import Stripe from "stripe";
import { supabase } from "@/lib/supabase";
import { salvarExtras } from "@/lib/pedido";
import { obterPacote, pacoteValido } from "@/lib/preco";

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

    const { pedidoId, pacote: pacotePedido } = await req.json();
    if (!pedidoId) {
      return NextResponse.json({ error: "pedidoId não informado." }, { status: 400 });
    }
    // O navegador só escolhe o pacote; o preço vem de lib/preco.ts.
    // Sem pacote informado (links antigos), vale o Essencial.
    if (pacotePedido !== undefined && !pacoteValido(pacotePedido)) {
      return NextResponse.json({ error: "Pacote inválido." }, { status: 400 });
    }
    const pacote = obterPacote(pacotePedido);

    const { data: pedido, error } = await supabase
      .from("pedidos")
      .select("*")
      .eq("id", pedidoId)
      .single();

    if (error || !pedido) {
      return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
    }
    if (pedido.pagamento_status === "pago") {
      return NextResponse.json(
        { error: "Este pedido já foi pago." },
        { status: 409 }
      );
    }
    if (!pedido.audio_url || pedido.status !== "concluido") {
      return NextResponse.json(
        { error: "Sua música ainda está sendo produzida. Aguarde a prévia ficar pronta." },
        { status: 409 }
      );
    }

    // Registra a escolha antes do checkout: se o pagamento confirmar
    // (cartão ou Pix assíncrono), o webhook sabe qual pacote liberar.
    // Checkout abandonado não gera custo nenhum.
    await salvarExtras(pedido, { pacote: pacote.id });

    // Retorna para a mesma origem (produção ou preview de teste),
    // em vez de sempre cair no domínio oficial.
    const origem = new URL(req.url).origin;

    const base: Stripe.Checkout.SessionCreateParams = {
      mode: "payment",
      metadata: { pedido_id: pedidoId, pacote: pacote.id },
      line_items: [
        {
          price_data: {
            currency: "brl",
            unit_amount: pacote.centavos,
            product_data: {
              name: `Música personalizada — Pacote ${pacote.nome} — Sua História Vira Canção`,
            },
          },
          quantity: 1,
        },
      ],
    };

    // Checkout embutido na página de entrega: ao concluir o Pix,
    // o Stripe redireciona pelo return_url e o cliente não fica
    // preso na tela de confirmação do checkout hospedado.
    // Exige a chave publicável (não é segredo) na Vercel:
    // NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY. Sem ela, cai para o
    // checkout hospedado, que o cliente abre em outra aba enquanto
    // a página do pedido continua aguardando o pagamento.
    const publishableKey =
      process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ||
      process.env.STRIPE_PUBLISHABLE_KEY;
    const retorno = `${origem}/sucesso?pedidoId=${pedidoId}&session_id={CHECKOUT_SESSION_ID}`;
    const apresentacao: Stripe.Checkout.SessionCreateParams = publishableKey
      ? { ui_mode: "embedded_page", return_url: retorno }
      : {
          success_url: retorno,
          cancel_url: `${origem}/resultado?pedidoId=${pedidoId}&pacote=${pacote.id}`,
        };

    let session: Stripe.Checkout.Session;
    try {
      // Pix + cartão. Se o Pix ainda não estiver habilitado na conta
      // Stripe, a criação falha e caímos para só cartão, sem quebrar
      // a venda. Habilitar o Pix no painel do Stripe ativa o Pix aqui
      // automaticamente, sem mudar código.
      session = await stripe.checkout.sessions.create({
        ...base,
        ...apresentacao,
        payment_method_types: ["pix", "card"],
      });
    } catch (error) {
      console.error("Checkout com Pix falhou, tentando só cartão:", String(error));
      session = await stripe.checkout.sessions.create({
        ...base,
        ...apresentacao,
        payment_method_types: ["card"],
      });
    }

    return NextResponse.json(
      publishableKey
        ? { clientSecret: session.client_secret, publishableKey }
        : { url: session.url }
    );
  } catch (error) {
    console.error("Erro no checkout:", String(error));
    return NextResponse.json(
      { error: "Erro ao iniciar pagamento. Tente novamente." },
      { status: 500 }
    );
  }
}
