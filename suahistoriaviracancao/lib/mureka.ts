const API_URL = "https://api.mureka.ai";

// fal.ai (modelo Mureka 9.5) é o provedor padrão quando FAL_KEY existe:
// a Mureka direta recusou recarga pequena (trial único, próximo pacote
// US$ 1.000). Schema verificado no OpenAPI oficial da fal em 2026-12-21
// (fal.ai/api/openapi/queue/openapi.json?endpoint_id=mureka/api/generate/song):
// POST https://queue.fal.run/mureka/api/generate/song com
// Authorization: Key FAL_KEY; entrada lyrics (até 5.000), prompt de estilo
// (até 1.024 com letra), model mureka-9.5, output_format mp3; NÃO há
// campo de quantidade (cada requisição retorna 1 música, audio.url).
// Status/resultado: a doc oficial da fila (fal.ai/llms-full.txt,
// conferida em 2026-12-21) manda usar as URLs retornadas na submissão,
// que contêm só dono+app (dois primeiros segmentos do endpoint), NÃO o
// caminho completo: URL montada com o caminho completo retorna 405.
// Ou seja, para mureka/api/generate/song, o polling é em
// https://queue.fal.run/mureka/api/requests/{request_id}/status e o
// resultado em .../mureka/api/requests/{request_id}.
// task_id salvo no pedido com prefixo "fal:" para distinguir dos antigos.
const FAL_URL = "https://queue.fal.run/mureka/api/generate/song";
const FAL_FILA_URL = "https://queue.fal.run/mureka/api";
const FAL_MODELO = process.env.FAL_MODEL || "mureka-9.5";

// Modelo econômico explícito (letra -> música). Configurável por env
// para trocar sem novo deploy de código: MUREKA_MODEL=mureka-o2 (padrão),
// mureka-7.6 etc. Evita o "auto", que pode cair num modelo mais caro.
// Quantidade: a página oficial de preços da Mureka indica que a
// geração letra -> música gera até 3 músicas por vez, com padrão 2,
// cobrando por música. O site vende 1 música, então enviamos n: 1
// explicitamente para não pagar o dobro por uma versão descartada.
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
      n: 1,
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

async function gerarMusicaFal(letra: string, estilo: string) {
  const resposta = await fetch(FAL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Key ${process.env.FAL_KEY}`,
    },
    body: JSON.stringify({
      lyrics: letra.slice(0, 5000),
      prompt: String(estilo || "").slice(0, 1024) || undefined,
      model: FAL_MODELO,
      output_format: "mp3",
    }),
  });
  if (!resposta.ok) {
    const corpo = await resposta.text().catch(() => "");
    const trecho = trechoErroMureka(corpo);
    throw new Error(
      `Erro fal.ai (HTTP ${resposta.status}, modelo ${FAL_MODELO})${trecho ? `: ${trecho}` : ""}`
    );
  }
  const dados = await resposta.json();
  console.log(`fal.ai: geração iniciada com modelo ${FAL_MODELO}`);
  // Normaliza para o formato que as rotas já esperam (musica.id).
  return { id: dados?.request_id ? `fal:${dados.request_id}` : "" };
}

export async function gerarMusicaMureka(letra: string, estilo: string) {
  const letraLimpa = limparMarkdown(letra);
  if (process.env.FAL_KEY) return gerarMusicaFal(letraLimpa, estilo);
  if (!process.env.MUREKA_API_KEY) {
    throw new Error("FAL_KEY não definida (nem MUREKA_API_KEY): geração indisponível");
  }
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

async function consultarMusicaFal(requestId: string) {
  const headers = { Authorization: `Key ${process.env.FAL_KEY}` };
  const resposta = await fetch(`${FAL_FILA_URL}/requests/${requestId}/status`, { headers });
  if (!resposta.ok) {
    const corpo = await resposta.text().catch(() => "");
    const trecho = trechoErroMureka(corpo);
    throw new Error(
      `Erro ao consultar música na fal.ai (HTTP ${resposta.status})${trecho ? `: ${trecho}` : ""}`
    );
  }
  const estado = await resposta.json();
  if (estado?.status !== "COMPLETED") return { status: "gerando" };
  // COMPLETED também cobre falha/cancelamento na fila da fal: o
  // resultado decide. Sem áudio no resultado = erro visível/retry.
  const resultado = await fetch(`${FAL_FILA_URL}/requests/${requestId}`, { headers });
  if (!resultado.ok) {
    const corpo = await resultado.text().catch(() => "");
    console.error(
      `fal.ai: requisição concluída sem resultado (HTTP ${resultado.status}) ${trechoErroMureka(corpo)}`
    );
    return { status: "failed" };
  }
  const dados = await resultado.json();
  if (!dados?.audio?.url) return { status: "failed" };
  return { status: "completed", audio: dados.audio };
}

export async function consultarMusica(taskId: string) {
  if (taskId.startsWith("fal:")) {
    if (!process.env.FAL_KEY) throw new Error("FAL_KEY não definida para consultar a fal.ai");
    return consultarMusicaFal(taskId.slice(4));
  }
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
    dados?.audio?.url ||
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
