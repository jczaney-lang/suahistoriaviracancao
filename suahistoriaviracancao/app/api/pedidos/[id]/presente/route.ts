import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import {
  gerarTokenPresente,
  lerExtras,
  pedidoPublico,
  salvarExtras,
} from "@/lib/pedido";

// Monta/atualiza a página de presente (pacote Presente pago):
// mensagem e foto opcional do cliente. A foto vai como data URL
// pequena guardada no próprio pedido nesta etapa; o passo seguinte
// recomendado é um bucket no Supabase Storage (documentado na
// entrega), sem mudar o link compartilhável.
const MAX_MENSAGEM = 500;
// ~260 KB de imagem já codificada; o front reduz antes de enviar.
const MAX_FOTO_CHARS = 350_000;
const FOTO_VALIDA = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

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
  if (pedido.pagamento_status !== "pago" || extras.pacote !== "presente") {
    return NextResponse.json(
      { error: "A página de presente faz parte do pacote Presente." },
      { status: 403 }
    );
  }

  let dados: Record<string, unknown>;
  try {
    dados = await req.json();
  } catch {
    return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
  }

  const mensagem = String(dados.mensagem ?? "").trim().slice(0, MAX_MENSAGEM);
  const foto = typeof dados.foto === "string" ? dados.foto : "";

  if (foto && (foto.length > MAX_FOTO_CHARS || !FOTO_VALIDA.test(foto))) {
    return NextResponse.json(
      { error: "A foto ficou grande demais. Escolha uma imagem menor." },
      { status: 400 }
    );
  }

  const atualizado = await salvarExtras(pedido, {
    presente_mensagem: mensagem,
    // Sem foto nova, mantém a que já estava.
    ...(foto ? { presente_foto_url: foto } : {}),
    // Token normalmente nasce no webhook; se faltar, gera aqui.
    ...(extras.presente_token ? {} : { presente_token: gerarTokenPresente() }),
  });

  return NextResponse.json(pedidoPublico(atualizado));
}
