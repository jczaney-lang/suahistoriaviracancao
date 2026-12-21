const API_URL = "https://api.mureka.ai";

// Modelo econômico explícito (letra -> música). Configurável por env
// para trocar sem novo deploy de código: MUREKA_MODEL=mureka-o2 (padrão),
// mureka-7.6 etc. Evita o "auto", que pode cair num modelo mais caro.
// OBS: não passamos parâmetro de quantidade (n/num_songs) porque não
// há confirmação de que a API aceite esse campo neste endpoint;
// enviar campo desconhecido poderia quebrar a geração. Se a conta
// gerar 2 versões por chamada, confirmar na documentação da Mureka
// antes de adicionar o parâmetro.
const MODELO = process.env.MUREKA_MODEL || "mureka-o2";

// Remove markdown simples (**, *, #, `, >) que a IA às vezes coloca
// no título/letra. Conservador: não altera palavras nem estrutura,
// só os marcadores de formatação.
export function limparMarkdown(texto: string): string {
  return String(texto || "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s{0,3}>\s?/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

// Trecho sanitizado do corpo de erro da Mureka para diagnóstico nos
// logs: só campos de erro/mensagem/código quando existirem, senão
// texto truncado. Nunca inclui chave nem a letra enviada.
function trechoErroMureka(corpo: string): string {
  let trecho = "";
  try {
    const dados = JSON.parse(corpo);
    const erro = dados?.error ?? dados;
    const partes = [
      erro?.code,
      erro?.type,
      erro?.message,
      dados?.message,
      dados?.detail,
    ]
      .filter((p) => typeof p === "string" && p.trim())
      .map((p: string) => p.trim());
    trecho = [...new Set(partes)].join(" | ");
  } catch {
    trecho = corpo;
  }
  return trecho
    .replace(/Bearer\s+\S+/gi, "Bearer [oculto]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
}

async function chamarMureka(letra: string, estilo: string, modelo: string) {
  const resposta = await fetch(`${API_URL}/v1/song/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.MUREKA_API_KEY}`,
    },
    body: JSON.stringify({
      lyrics: letra,
      model: modelo,
      prompt: estilo,
      stream: false,
    }),
  });

  if (!resposta.ok) {
    const corpo = await resposta.text().catch(() => "");
    const trecho = trechoErroMureka(corpo);
    throw new Error(
      `Erro Mureka (HTTP ${resposta.status}, modelo ${modelo})${trecho ? `: ${trecho}` : ""}`
    );
  }

  return resposta.json();
}

export async function gerarMusicaMureka(letra: string, estilo: string) {
  const letraLimpa = limparMarkdown(letra);
  try {
    const resultado = await chamarMureka(letraLimpa, estilo, MODELO);
    console.log(`Mureka: geração iniciada com modelo ${MODELO}`);
    return resultado;
  } catch (error) {
    const mensagem = String(error);
    // Fallback único: se o modelo configurado for recusado (HTTP 400,
    // ex.: modelo não liberado na conta), tenta uma vez com "auto",
    // que era o comportamento original. Sem loop de retries pagos.
    if (MODELO !== "auto" && mensagem.includes("HTTP 400")) {
      console.error(
        `Mureka: modelo ${MODELO} recusado, tentando fallback "auto" uma única vez. ${mensagem}`
      );
      const resultado = await chamarMureka(letraLimpa, estilo, "auto");
      console.log('Mureka: geração iniciada com modelo fallback "auto"');
      return resultado;
    }
    throw error;
  }
}

export async function consultarMusica(taskId: string) {
  const resposta = await fetch(`${API_URL}/v1/song/query/${taskId}`, {
    headers: {
      Authorization: `Bearer ${process.env.MUREKA_API_KEY}`,
    },
  });

  if (!resposta.ok) {
    const corpo = await resposta.text().catch(() => "");
    const trecho = trechoErroMureka(corpo);
    throw new Error(
      `Erro ao consultar música (HTTP ${resposta.status})${trecho ? `: ${trecho}` : ""}`
    );
  }

  return resposta.json();
}

const STATUS_CONCLUIDO = [
  "succeeded",
  "completed",
  "complete",
  "success",
  "successful",
  "done",
  "finished",
];

const STATUS_ERRO = ["failed", "error", "cancelled", "canceled"];

export function statusMureka(dados: Record<string, unknown> | null | undefined): "gerando" | "pronto" | "erro" {
  const status = String(dados?.status || "").toLowerCase().trim();
  if (STATUS_CONCLUIDO.includes(status)) return "pronto";
  if (STATUS_ERRO.includes(status)) return "erro";
  return "gerando";
}

// Extrai a URL do áudio das várias formas de resposta já vistas.
export function extrairAudioUrl(dados: any): string { // eslint-disable-line @typescript-eslint/no-explicit-any -- resposta externa sem schema fixo
  const musica =
    dados?.choices?.[0] ||
    dados?.result ||
    dados?.data?.choices?.[0] ||
    dados?.data?.result ||
    dados?.song ||
    dados ||
    {};

  return (
    musica.url ||
    musica.wav_url ||
    musica.flac_url ||
    musica.audio_url ||
    musica.audioUrl ||
    musica.download_url ||
    musica.downloadUrl ||
    ""
  );
}
