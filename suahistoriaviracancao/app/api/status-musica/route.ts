import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { atualizarStatusPedido } from "@/lib/pedido";

// Consulta de status por task_id (compatibilidade). Não devolve URLs
// de áudio: a prévia sai pela rota /api/pedidos/[id]/preview e o
// áudio completo só aparece no pedido após o pagamento.
export async function GET(req: NextRequest) {
  const taskId = req.nextUrl.searchParams.get("taskId");

  if (!taskId) {
    return NextResponse.json({ erro: "taskId não informado" }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("pedidos")
    .select("*")
    .eq("task_id", taskId)
    .single();

  if (error || !data) {
    return NextResponse.json({ erro: "Pedido não encontrado." }, { status: 404 });
  }

  const pedido = await atualizarStatusPedido(data);
  const concluido = pedido.status === "concluido" && Boolean(pedido.audio_url);

  return NextResponse.json({
    processando: !concluido && pedido.status !== "erro",
    concluido,
    erro: pedido.status === "erro" ? "A geração falhou." : undefined,
    status: pedido.status,
  });
}
