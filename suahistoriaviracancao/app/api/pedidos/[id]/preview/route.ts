import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { atualizarStatusPedido } from "@/lib/pedido";

// Prévia limitada no servidor: quem não pagou recebe só os primeiros
// bytes do áudio, nunca a URL completa. O limite em bytes é uma
// aproximação de ~60s (depende do bitrate/formato entregue pela
// Mureka); cortar exatamente em 60s exigiria processar o áudio
// (ffmpeg), inviável de forma simples na Vercel. Quem pagou é
// redirecionado para o áudio completo.
const LIMITE_BYTES_PREVIA = 4 * 1024 * 1024; // 4 MB (~60s)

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
  // preview_url pode guardar os extras do pacote (JSON), não uma URL.
  const origem =
    pedido.audio_url ||
    (String(pedido.preview_url || "").startsWith("http")
      ? pedido.preview_url
      : "");

  if (!origem || pedido.status !== "concluido") {
    return NextResponse.json(
      { error: "A prévia ainda está sendo gerada." },
      { status: 409 }
    );
  }

  if (pedido.pagamento_status === "pago") {
    return NextResponse.redirect(origem);
  }

  // Não pagante: busca só o começo do arquivo e corta no limite,
  // mesmo se a origem ignorar o cabeçalho Range.
  const upstream = await fetch(origem, {
    headers: { Range: `bytes=0-${LIMITE_BYTES_PREVIA - 1}` },
  });

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json(
      { error: "Não foi possível carregar a prévia." },
      { status: 502 }
    );
  }

  const leitor = upstream.body.getReader();
  let enviados = 0;

  const corpo = new ReadableStream({
    async pull(controller) {
      const { done, value } = await leitor.read();
      if (done) {
        controller.close();
        return;
      }
      const restante = LIMITE_BYTES_PREVIA - enviados;
      if (restante <= 0) {
        await leitor.cancel();
        controller.close();
        return;
      }
      const trecho = value.byteLength > restante ? value.slice(0, restante) : value;
      enviados += trecho.byteLength;
      controller.enqueue(trecho);
      if (enviados >= LIMITE_BYTES_PREVIA) {
        await leitor.cancel();
        controller.close();
      }
    },
    cancel() {
      return leitor.cancel();
    },
  });

  return new NextResponse(corpo, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "audio/mpeg",
      "Cache-Control": "private, no-store",
      // Sem Accept-Ranges: o player não consegue pedir o restante.
      "Content-Disposition": "inline",
    },
  });
}
