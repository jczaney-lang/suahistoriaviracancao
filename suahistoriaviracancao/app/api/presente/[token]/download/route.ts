import { NextResponse } from "next/server";
import { buscarPedidoPorTokenPresente, lerExtras } from "@/lib/pedido";
import { nomeArquivoMusica, respostaDownloadAudio } from "@/lib/download";

// Download a partir da página de presente: o token longo do link
// é a credencial. Só serve pedido pago do pacote Presente.
// ?versao=2 baixa a segunda versão.
export async function GET(
  req: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const versao = new URL(req.url).searchParams.get("versao") === "2" ? 2 : 1;

  const pedido = await buscarPedidoPorTokenPresente(token);
  const extras = pedido ? lerExtras(pedido) : null;

  if (
    !pedido ||
    !extras ||
    pedido.pagamento_status !== "pago" ||
    extras.pacote !== "presente"
  ) {
    return NextResponse.json(
      { error: "Presente não encontrado." },
      { status: 404 }
    );
  }

  const origem = versao === 2 ? extras.audio2_url : pedido.audio_url;
  if (!origem) {
    return NextResponse.json(
      { error: "Esta versão ainda não está pronta." },
      { status: 409 }
    );
  }

  return respostaDownloadAudio(origem, nomeArquivoMusica(pedido.letra, versao));
}
