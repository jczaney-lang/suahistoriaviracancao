import { pacoteValido, type PacoteId } from "@/lib/preco";

// Escolha feita na home precisa sobreviver ao formulário, à prévia
// e ao retorno do checkout. Guardamos só o id do pacote e o id do
// último pedido neste navegador — nenhum dado pessoal.
export const CHAVE_PACOTE = "pacote-escolhido";
export const CHAVE_ULTIMO_PEDIDO = "ultimo-pedido-id";
export const EVENTO_PACOTE = "pacote-escolhido-mudou";

export function lerPacoteEscolhido(): PacoteId {
  try {
    const salvo = window.localStorage.getItem(CHAVE_PACOTE);
    return pacoteValido(salvo) ? salvo : "essencial";
  } catch {
    return "essencial";
  }
}

export function salvarPacoteEscolhido(pacote: PacoteId) {
  try {
    window.localStorage.setItem(CHAVE_PACOTE, pacote);
    window.dispatchEvent(new CustomEvent(EVENTO_PACOTE, { detail: pacote }));
  } catch {
    // Sem localStorage, a escolha vale só nesta tela.
  }
}

export function salvarUltimoPedido(pedidoId: string) {
  try {
    if (pedidoId) window.localStorage.setItem(CHAVE_ULTIMO_PEDIDO, pedidoId);
  } catch {
    // Idem.
  }
}

export function lerUltimoPedido(): string {
  try {
    return window.localStorage.getItem(CHAVE_ULTIMO_PEDIDO) || "";
  } catch {
    return "";
  }
}
