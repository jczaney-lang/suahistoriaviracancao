const API_URL = "https://api.mureka.ai";

// Modelo econômico explícito (letra -> música). Configurável por env
// para trocar sem novo deploy de código: MUREKA_MODEL=O2 (padrão),
// V8, V9 etc. Evita o "auto", que pode cair num modelo mais caro.
// OBS: não passamos parâmetro de quantidade (n/num_songs) porque não
// há confirmação de que a API aceite esse campo neste endpoint;
// enviar campo desconhecido poderia quebrar a geração. Se a conta
// gerar 2 versões por chamada, confirmar na documentação da Mureka
// antes de adicionar o parâmetro.
const MODELO = process.env.MUREKA_MODEL || "O2";

export async function gerarMusicaMureka(letra: string, estilo: string) {
  const resposta = await fetch(`${API_URL}/v1/song/generate`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.MUREKA_API_KEY}`,
    },
    body: JSON.stringify({
      lyrics: letra,
      model: MODELO,
      prompt: estilo,
      stream: false,
    }),
  });

  if (!resposta.ok) {
    // Não logar corpo completo da resposta (pode conter dados do pedido).
    throw new Error(`Erro Mureka (HTTP ${resposta.status})`);
  }

  return resposta.json();
}

export async function consultarMusica(taskId: string) {
  const resposta = await fetch(`${API_URL}/v1/song/query/${taskId}`, {
    headers: {
      Authorization: `Bearer ${process.env.MUREKA_API_KEY}`,
    },
  });

  if (!resposta.ok) {
    throw new Error(`Erro ao consultar música (HTTP ${resposta.status})`);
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
