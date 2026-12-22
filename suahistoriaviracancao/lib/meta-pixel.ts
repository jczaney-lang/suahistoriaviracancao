// Meta Pixel (navegador). O ID é público; pode ser trocado pela
// variável NEXT_PUBLIC_META_PIXEL_ID na Vercel sem mudar código.
export const META_PIXEL_ID =
  process.env.NEXT_PUBLIC_META_PIXEL_ID || "3021448741561815";

type DadosEvento = Record<string, unknown>;

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
  }
}

export function rastrearEventoMeta(
  evento: string,
  dados: DadosEvento = {},
  eventId?: string
) {
  if (typeof window === "undefined" || typeof window.fbq !== "function") return;
  if (eventId) {
    window.fbq("track", evento, dados, { eventID: eventId });
  } else {
    window.fbq("track", evento, dados);
  }
}
