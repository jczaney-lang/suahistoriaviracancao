import { supabase } from "@/lib/supabase";
import { consultarMusica, extrairAudioUrl, limparMarkdown, statusMureka } from "@/lib/mureka";

// Se o pedido ainda está gerando, consulta a Mureka UMA vez (sem polling
// no servidor) e atualiza o banco. Quem chama de novo é o front, a cada
// poucos segundos. Nunca lança: em falha, devolve o pedido como está.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- linha do Supabase sem tipos gerados
export async function atualizarStatusPedido(pedido: any): Promise<any> {
  if (!pedido?.task_id) return pedido;
  if (pedido.audio_url && pedido.status === "concluido") return pedido;
  if (pedido.status === "erro") return pedido;

  try {
    const dados = await consultarMusica(pedido.task_id);
    const estado = statusMureka(dados);

    if (estado === "pronto") {
      const audioUrl = extrairAudioUrl(dados);
      if (!audioUrl) return pedido;

      const { data } = await supabase
        .from("pedidos")
        .update({
          status: "concluido",
          audio_status: "completed",
          audio_url: audioUrl,
          // preview_url guarda a mesma origem; quem limita a prévia
          // é a rota /api/pedidos/[id]/preview, nunca o navegador.
          preview_url: audioUrl,
        })
        .eq("id", pedido.id)
        .select()
        .single();

      return data || { ...pedido, status: "concluido", audio_url: audioUrl };
    }

    if (estado === "erro") {
      const { data } = await supabase
        .from("pedidos")
        .update({ status: "erro", audio_status: "failed" })
        .eq("id", pedido.id)
        .select()
        .single();

      return data || { ...pedido, status: "erro" };
    }

    return pedido;
  } catch (error) {
    console.error("Erro ao consultar status da música:", String(error));
    return pedido;
  }
}

// Versão pública do pedido: sem dados pessoais e sem a URL do áudio
// completo para quem ainda não pagou.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- linha do Supabase sem tipos gerados
export function pedidoPublico(pedido: any) {
  const pago = pedido.pagamento_status === "pago";
  const pronto = Boolean(pedido.audio_url) && pedido.status === "concluido";

  return {
    id: pedido.id,
    letra: limparMarkdown(pedido.letra || ""),
    estilo: pedido.estilo || "",
    status: pedido.status || "gerando",
    audio_status: pedido.audio_status || "",
    pagamento_status: pedido.pagamento_status || "pendente",
    musica_pronta: pronto,
    // Prévia sempre pela rota própria, que limita os bytes servidos.
    preview_url: pronto ? `/api/pedidos/${pedido.id}/preview` : "",
    // Áudio completo só depois do pagamento confirmado.
    audio_url: pago && pronto ? pedido.audio_url : "",
  };
}
