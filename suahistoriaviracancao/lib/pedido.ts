import { randomBytes } from "crypto";
import { supabase } from "@/lib/supabase";
import {
  consultarMusica,
  extrairAudioUrl,
  gerarMusicaMureka,
  limparMarkdown,
  statusMureka,
} from "@/lib/mureka";
import { obterPacote, pacoteValido, type PacoteId } from "@/lib/preco";

// Dados dos pacotes (segunda versão e página de presente).
//
// Armazenamento preferido: colunas próprias na tabela pedidos
// (pacote, audio2_task_id, audio2_url, audio2_status,
// presente_token, presente_mensagem, presente_foto_url) — SQL no
// relatório de entrega, para aplicar guiado no Supabase.
//
// Enquanto as colunas não existirem, os mesmos dados vão num JSON
// prefixado em preview_url ("extras:{...}"). A prévia de verdade é
// servida de audio_url pela rota /api/pedidos/[id]/preview, então
// esse campo não é mais necessário como URL e nada quebra: o
// Essencial segue igual e Completo/Presente já funcionam. Quando a
// migração for aplicada, o código passa a usar as colunas sozinho
// (detecta pela presença da coluna no select *).
export type ExtrasPedido = {
  pacote: PacoteId;
  audio2_task_id: string;
  audio2_url: string;
  audio2_status: string; // "" | "gerando" | "concluido" | "erro"
  presente_token: string;
  presente_mensagem: string;
  presente_foto_url: string;
};

const EXTRAS_VAZIO: ExtrasPedido = {
  pacote: "essencial",
  audio2_task_id: "",
  audio2_url: "",
  audio2_status: "",
  presente_token: "",
  presente_mensagem: "",
  presente_foto_url: "",
};

const PREFIXO_EXTRAS = "extras:";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- linha do Supabase sem tipos gerados
export function lerExtras(pedido: any): ExtrasPedido {
  if (pedido && ("pacote" in pedido || "audio2_url" in pedido)) {
    return {
      pacote: pacoteValido(pedido.pacote) ? pedido.pacote : "essencial",
      audio2_task_id: pedido.audio2_task_id || "",
      audio2_url: pedido.audio2_url || "",
      audio2_status: pedido.audio2_status || "",
      presente_token: pedido.presente_token || "",
      presente_mensagem: pedido.presente_mensagem || "",
      presente_foto_url: pedido.presente_foto_url || "",
    };
  }

  const bruto = String(pedido?.preview_url || "");
  if (bruto.startsWith(PREFIXO_EXTRAS)) {
    try {
      const dados = JSON.parse(bruto.slice(PREFIXO_EXTRAS.length));
      return {
        ...EXTRAS_VAZIO,
        ...dados,
        pacote: pacoteValido(dados?.pacote) ? dados.pacote : "essencial",
      };
    } catch {
      return { ...EXTRAS_VAZIO };
    }
  }

  return { ...EXTRAS_VAZIO };
}

// Salva os extras mesclados e devolve o pedido atualizado.
// Nunca lança: em falha, devolve o pedido com os extras em memória
// e registra o erro sem dados pessoais.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- linha do Supabase sem tipos gerados
export async function salvarExtras(pedido: any, parcial: Partial<ExtrasPedido>): Promise<any> {
  const extras = { ...lerExtras(pedido), ...parcial };

  try {
    if ("pacote" in pedido || "audio2_url" in pedido) {
      const { data, error } = await supabase
        .from("pedidos")
        .update({ ...extras })
        .eq("id", pedido.id)
        .select()
        .single();
      if (error) throw new Error(error.message);
      return data || { ...pedido, ...extras };
    }

    const previewUrl = `${PREFIXO_EXTRAS}${JSON.stringify(extras)}`;
    const { data, error } = await supabase
      .from("pedidos")
      .update({ preview_url: previewUrl })
      .eq("id", pedido.id)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data || { ...pedido, preview_url: previewUrl };
  } catch (error) {
    console.error("Erro ao salvar dados do pacote:", String(error));
    return { ...pedido, ...extras };
  }
}

// Busca o pedido pelo token da página de presente. Usado pela
// página /presente/[token] e pela rota de download dela.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- linha do Supabase sem tipos gerados
export async function buscarPedidoPorTokenPresente(token: string): Promise<any> {
  if (!/^[a-f0-9]{32,}$/.test(token)) return null;

  // Com as colunas novas, busca direta pelo token.
  const direto = await supabase
    .from("pedidos")
    .select("*")
    .eq("presente_token", token)
    .maybeSingle();
  if (!direto.error && direto.data) return direto.data;

  // Sem as colunas, o token está no JSON de extras em preview_url.
  const alternativo = await supabase
    .from("pedidos")
    .select("*")
    .like("preview_url", `%${token}%`)
    .limit(5);
  if (alternativo.error || !alternativo.data) return null;
  return (
    alternativo.data.find(
      (pedido) => lerExtras(pedido).presente_token === token
    ) || null
  );
}

export function gerarTokenPresente(): string {
  return randomBytes(24).toString("hex");
}

// Inicia a segunda versão (Completo/Presente). Só deve ser chamada
// com o pagamento já confirmado: gerar antes de pagar foi o custo
// que quebrou o negócio. Idempotente enquanto houver tarefa ou
// áudio; `forcar` permite o retry manual depois de um erro.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- linha do Supabase sem tipos gerados
export async function iniciarSegundaVersao(pedido: any, forcar = false): Promise<any> {
  const extras = lerExtras(pedido);
  if (extras.pacote === "essencial") return pedido;
  if (extras.audio2_url) return pedido;
  if (extras.audio2_task_id && extras.audio2_status === "gerando" && !forcar) {
    return pedido;
  }

  const estiloAlternativo = `${pedido.estilo || "música emocionante"}, versão alternativa, outra interpretação vocal e arranjo diferente da primeira versão`;

  try {
    const musica = await gerarMusicaMureka(pedido.letra || "", estiloAlternativo);
    const taskId = musica?.id || musica?.data?.id || "";
    if (!taskId) throw new Error("Provedor não retornou task_id da segunda versão");
    return salvarExtras(pedido, {
      audio2_task_id: taskId,
      audio2_status: "gerando",
    });
  } catch (error) {
    console.error("Erro ao iniciar segunda versão:", String(error));
    const atualizado = await salvarExtras(pedido, { audio2_status: "erro" });
    throw Object.assign(new Error("segunda_versao"), { pedido: atualizado });
  }
}

// Se o pedido ainda está gerando, consulta o provedor UMA vez (sem
// polling no servidor) e atualiza o banco. Quem chama de novo é o
// front, a cada poucos segundos. Nunca lança: em falha, devolve o
// pedido como está. Vale para a primeira e para a segunda versão.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- linha do Supabase sem tipos gerados
export async function atualizarStatusPedido(pedido: any): Promise<any> {
  let atual = pedido;

  // Primeira versão.
  if (
    atual?.task_id &&
    !(atual.audio_url && atual.status === "concluido") &&
    atual.status !== "erro"
  ) {
    try {
      const dados = await consultarMusica(atual.task_id);
      const estado = statusMureka(dados);

      if (estado === "pronto") {
        const audioUrl = extrairAudioUrl(dados);
        if (audioUrl) {
          const extrasGuardados = String(atual.preview_url || "").startsWith(
            PREFIXO_EXTRAS
          );
          const { data } = await supabase
            .from("pedidos")
            .update({
              status: "concluido",
              audio_status: "completed",
              audio_url: audioUrl,
              // Não sobrescreve os extras do pacote, se já existirem.
              // Quem limita a prévia é a rota própria, nunca o navegador.
              preview_url: extrasGuardados ? atual.preview_url : audioUrl,
            })
            .eq("id", atual.id)
            .select()
            .single();
          atual = data || { ...atual, status: "concluido", audio_url: audioUrl };
        }
      } else if (estado === "erro") {
        const { data } = await supabase
          .from("pedidos")
          .update({ status: "erro", audio_status: "failed" })
          .eq("id", atual.id)
          .select()
          .single();
        atual = data || { ...atual, status: "erro" };
      }
    } catch (error) {
      console.error("Erro ao consultar status da música:", String(error));
    }
  }

  // Segunda versão (só existe depois do pagamento confirmado).
  const extras = lerExtras(atual);
  if (
    atual.pagamento_status === "pago" &&
    extras.pacote !== "essencial" &&
    extras.audio2_task_id &&
    !extras.audio2_url &&
    extras.audio2_status === "gerando"
  ) {
    try {
      const dados = await consultarMusica(extras.audio2_task_id);
      const estado = statusMureka(dados);

      if (estado === "pronto") {
        const audioUrl = extrairAudioUrl(dados);
        if (audioUrl) {
          atual = await salvarExtras(atual, {
            audio2_url: audioUrl,
            audio2_status: "concluido",
          });
        }
      } else if (estado === "erro") {
        atual = await salvarExtras(atual, { audio2_status: "erro" });
      }
    } catch (error) {
      console.error("Erro ao consultar status da segunda versão:", String(error));
    }
  }

  return atual;
}

// Versão pública do pedido: sem dados pessoais e sem a URL do áudio
// completo para quem ainda não pagou.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- linha do Supabase sem tipos gerados
export function pedidoPublico(pedido: any) {
  const pago = pedido.pagamento_status === "pago";
  const pronto = Boolean(pedido.audio_url) && pedido.status === "concluido";
  const extras = lerExtras(pedido);
  const pacote = pago ? obterPacote(extras.pacote) : obterPacote("essencial");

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
    // Pacote efetivamente pago (antes de pagar, a escolha é do front).
    pacote: pacote.id,
    pacote_nome: pacote.nome,
    // Segunda versão: URL só para quem pagou Completo/Presente.
    audio2_url: pago && extras.pacote !== "essencial" ? extras.audio2_url : "",
    audio2_status: pago && extras.pacote !== "essencial" ? extras.audio2_status : "",
    // Página de presente: link só para quem pagou o Presente.
    presente_link:
      pago && extras.pacote === "presente" && extras.presente_token
        ? `/presente/${extras.presente_token}`
        : "",
    presente_mensagem:
      pago && extras.pacote === "presente" ? extras.presente_mensagem : "",
    presente_tem_foto:
      pago && extras.pacote === "presente" && Boolean(extras.presente_foto_url),
  };
}
