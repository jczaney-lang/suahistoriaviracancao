import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { atualizarStatusPedido, lerExtras } from "@/lib/pedido";
import { nomeArquivoMusica, respostaDownloadAudio } from "@/lib/download";

// Download da música completa, só para pedido pago.
// ?versao=2 baixa a segunda versão (Completo/Presente).
// Quem não pagou recebe 403 e nunca vê a URL do áudio completo.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const versao = new URL(req.url).searchParams.get("versao") === "2" ? 2 : 1;

  const { data, error } = await supabase
    .from("pedidos")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  }

  const pedido = await atualizarStatusPedido(data);

  if (pedido.pagamento_status !== "pago") {
    return NextResponse.json(
      { error: "A música completa é liberada depois do pagamento." },
      { status: 403 }
    );
  }

  const extras = lerExtras(pedido);
  const origem =
    versao === 2
      ? extras.pacote !== "essencial"
        ? extras.audio2_url
        : ""
      : pedido.status === "concluido"
        ? pedido.audio_url
        : "";

  if (!origem) {
    return NextResponse.json(
      { error: "Esta versão ainda não está pronta." },
      { status: 409 }
    );
  }

  return respostaDownloadAudio(origem, nomeArquivoMusica(pedido.letra, versao));
}
