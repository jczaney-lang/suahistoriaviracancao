import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { atualizarStatusPedido, pedidoPublico } from "@/lib/pedido";

// Consulta do pedido pelo front (polling leve). Atualiza o status na
// Mureka se ainda estiver gerando e devolve só os campos públicos:
// nada de dados pessoais nem URL do áudio completo antes do pagamento.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const { data, error } = await supabase
    .from("pedidos")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  const pedido = await atualizarStatusPedido(data);
  return NextResponse.json(pedidoPublico(pedido));
}
