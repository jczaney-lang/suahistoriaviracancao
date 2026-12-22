import { NextResponse } from "next/server";
import { limparMarkdown } from "@/lib/mureka";

// Download de verdade da música paga.
//
// O botão antigo criava um <a download> apontando para a URL do
// provedor (outro domínio). Navegador ignora o atributo download
// entre domínios diferentes: no celular só abria a tela preta do
// player e nada era baixado. Servindo o arquivo pela nossa rota,
// com Content-Disposition: attachment, o navegador baixa o MP3
// para a pasta Downloads.

// Nome amigável a partir do título da letra (primeira linha),
// sem acentos nem caracteres que quebram o cabeçalho.
export function nomeArquivoMusica(letra: string, versao: 1 | 2): string {
  const titulo = limparMarkdown(letra || "").split("\n")[0] || "";
  const limpo = titulo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  const base = limpo || "Minha-Musica";
  return versao === 2 ? `${base}-Versao-2.mp3` : `${base}.mp3`;
}

// Busca o áudio no provedor e devolve em streaming como anexo,
// sem carregar o arquivo inteiro na memória e sem expor a URL
// de origem ao navegador.
export async function respostaDownloadAudio(
  origem: string,
  nomeArquivo: string
): Promise<NextResponse> {
  const upstream = await fetch(origem).catch(() => null);

  if (!upstream || !upstream.ok || !upstream.body) {
    return NextResponse.json(
      { error: "Não foi possível baixar a música agora. Tente de novo." },
      { status: 502 }
    );
  }

  const headers: Record<string, string> = {
    "Content-Type": "audio/mpeg",
    "Content-Disposition": `attachment; filename="${nomeArquivo}"`,
    "Cache-Control": "private, no-store",
  };
  const tamanho = upstream.headers.get("content-length");
  if (tamanho) headers["Content-Length"] = tamanho;

  return new NextResponse(upstream.body, { headers });
}
