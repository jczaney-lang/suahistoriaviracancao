import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { iniciarSegundaVersao, lerExtras, pedidoPublico } from "@/lib/pedido";

// Produz (ou tenta de novo) a segunda versão dos pacotes
// Completo/Presente. Só para pedido pago desses pacotes e sem a
// segunda versão pronta — nunca vira gerador gratuito.
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { data: pedido, error } = await supabase
    .from("pedidos")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !pedido) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  const extras = lerExtras(pedido);
  if (pedido.pagamento_status !== "pago" || extras.pacote === "essencial") {
    return NextResponse.json(
      { error: "A segunda versão faz parte dos pacotes Completo e Presente." },
      { status: 403 }
    );
  }
  if (extras.audio2_url) {
    return NextResponse.json(pedidoPublico(pedido));
  }
  if (extras.audio2_status === "gerando" && extras.audio2_task_id) {
    return NextResponse.json(
      { ...pedidoPublico(pedido), mensagem: "A segunda versão já está sendo produzida." },
      { status: 409 }
    );
  }

  try {
    const atualizado = await iniciarSegundaVersao(pedido, true);
    return NextResponse.json(pedidoPublico(atualizado));
  } catch (error) {
    console.error("Erro ao produzir segunda versão:", String(error));
    return NextResponse.json(
      {
        error:
          "Não conseguimos produzir a segunda versão agora. Tente novamente ou fale com a gente no WhatsApp 24 99825-3606.",
      },
      { status: 502 }
    );
  }
}
