import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { gerarMusicaMureka } from "@/lib/mureka";
import { pedidoPublico } from "@/lib/pedido";

// Retry da geração quando a Mureka falhou. Só reinicia se o pedido
// estiver em erro e ainda não tiver áudio, para não virar gerador
// gratuito ilimitado.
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

  if (pedido.audio_url && pedido.status === "concluido") {
    return NextResponse.json(pedidoPublico(pedido));
  }

  if (pedido.status !== "erro") {
    return NextResponse.json(
      { ...pedidoPublico(pedido), mensagem: "Sua música já está sendo gerada." },
      { status: 409 }
    );
  }

  try {
    const musica = await gerarMusicaMureka(pedido.letra || "", pedido.estilo || "");
    const taskId = musica?.id || musica?.data?.id || "";
    if (!taskId) throw new Error("Mureka não retornou task_id");

    const { data } = await supabase
      .from("pedidos")
      .update({ status: "gerando", audio_status: "gerando", task_id: taskId })
      .eq("id", id)
      .select()
      .single();

    return NextResponse.json(pedidoPublico(data || { ...pedido, status: "gerando" }));
  } catch (error) {
    console.error("Erro ao reiniciar geração:", String(error));
    return NextResponse.json(
      { error: "Não conseguimos reiniciar a geração agora. Tente novamente." },
      { status: 502 }
    );
  }
}
