import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { gerarMusicaMureka, limparMarkdown } from "@/lib/mureka";

// Limite antiabuso: prévias gratuitas por e-mail em 24h.
const MAX_PEDIDOS_24H = 3;

export async function POST(req: Request) {
  try {
    const dados = await req.json();

    const email = String(dados.email || "").trim().toLowerCase();
    // O formulário envia "homenageado"; aceitar também o nome antigo.
    const nomeHomenageado = String(
      dados.homenageado ?? dados.nomeHomenageado ?? ""
    ).trim();

    // ---------------------------------------------------------------
    // 0. ANTIABUSO: no máximo 3 pedidos/prévias por e-mail em 24h.
    //    Se a consulta falhar (ex.: coluna created_at ausente),
    //    não bloqueia o cliente legítimo.
    // ---------------------------------------------------------------
    if (email) {
      try {
        const desde = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { count, error } = await supabase
          .from("pedidos")
          .select("id", { count: "exact", head: true })
          .eq("email", email)
          .gte("created_at", desde);

        if (!error && (count ?? 0) >= MAX_PEDIDOS_24H) {
          return NextResponse.json(
            {
              sucesso: false,
              mensagem:
                "Você já criou algumas prévias hoje. Para criar outra música, fale com a gente no WhatsApp 24 99825-3606 ou tente novamente amanhã.",
            },
            { status: 429 }
          );
        }
      } catch {
        // Consulta de limite indisponível: segue o fluxo normalmente.
      }
    }

    // ---------------------------------------------------------------
    // 1. SALVA O PEDIDO
    // ---------------------------------------------------------------
    const { data: pedido, error } = await supabase
      .from("pedidos")
      .insert([
        {
          nome: dados.nome,
          email,
          whatsapp: dados.whatsapp,
          destinatario: dados.destinatario,
          ocasiao: dados.ocasiao,
          estilo: dados.estilo,
          historia: dados.historia,
        },
      ])
      .select()
      .single();

    if (error) {
      console.error("Erro ao salvar pedido:", error.message);
      return NextResponse.json(
        { sucesso: false, mensagem: "Não foi possível registrar seu pedido. Tente novamente." },
        { status: 500 }
      );
    }

    // ---------------------------------------------------------------
    // 2. GERA A LETRA (rápido, cabe na requisição)
    // ---------------------------------------------------------------
    const prompt = `
Você é um compositor profissional especializado em transformar
histórias reais em músicas emocionantes, naturais e personalizadas.

IMPORTANTE: o nome do comprador NÃO é o nome da pessoa homenageada.
Nunca coloque o nome do comprador na letra só porque ele fez a compra.

DADOS PARA A COMPOSIÇÃO:
Para quem é a música: ${dados.destinatario}
${
  nomeHomenageado
    ? `Nome da pessoa homenageada: ${nomeHomenageado} (pode usar na letra de forma natural)`
    : "Nome da pessoa homenageada não informado: NÃO invente nenhum nome."
}
Ocasião: ${dados.ocasiao}
Estilo musical: ${dados.estilo}
Voz escolhida: ${dados.voz}

História:
${dados.historia}

Crie uma música completa e emocionante, feita para essa história,
não uma letra genérica. Respeite o estilo, a voz e o clima da ocasião.
Estrutura obrigatória: Título, Verso 1, Refrão, Verso 2, Ponte, Refrão Final.
Retorne apenas a letra da música.
`;

    const respostaIA = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4.1-mini",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.8,
      }),
    });

    if (!respostaIA.ok) {
      console.error("Erro OpenAI (HTTP", respostaIA.status, ")");
      return NextResponse.json(
        {
          sucesso: false,
          mensagem: "Não conseguimos criar a letra agora. Tente novamente em instantes.",
        },
        { status: 502 }
      );
    }

    const resultadoIA = await respostaIA.json();
    const letra = limparMarkdown(resultadoIA.choices?.[0]?.message?.content ?? "");

    // ---------------------------------------------------------------
    // 3. INICIA A MÚSICA NA MUREKA SEM ESPERAR TERMINAR.
    //    Antes havia polling de até 150s aqui dentro, o que estourava
    //    o timeout da Vercel e devolvia o cliente ao formulário sem
    //    erro. Agora salvamos o task_id e o front consulta o status
    //    em GET /api/pedidos/[id] até ficar pronto.
    // ---------------------------------------------------------------
    let taskId = "";
    let status = "gerando";

    try {
      const musica = await gerarMusicaMureka(letra, dados.estilo);
      taskId = musica?.id || musica?.data?.id || "";
      if (!taskId) status = "erro";
    } catch (error) {
      console.error("Erro ao iniciar música:", String(error));
      status = "erro";
    }

    await supabase
      .from("pedidos")
      .update({ letra, status, task_id: taskId || null, audio_status: status })
      .eq("id", pedido.id);

    return NextResponse.json({
      sucesso: true,
      mensagem: "Pedido recebido com sucesso!",
      pedido_id: pedido.id,
      letra,
      status,
      // A prévia é servida pela rota própria quando ficar pronta;
      // a URL completa do áudio nunca vai para o navegador aqui.
      preview_url: "",
    });
  } catch (error) {
    console.error("Erro geral ao criar pedido:", String(error));
    return NextResponse.json(
      { sucesso: false, mensagem: "Erro inesperado. Tente novamente." },
      { status: 500 }
    );
  }
}
