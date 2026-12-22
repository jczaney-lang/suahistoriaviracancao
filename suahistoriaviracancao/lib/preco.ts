// Fonte única dos pacotes e preços.
// Usado na página inicial, na tela de resultado e no checkout do
// Stripe: o navegador só envia o id do pacote, e o valor cobrado é
// sempre o daqui, lido no servidor.
export type PacoteId = "essencial" | "completo" | "presente";

export type Pacote = {
  id: PacoteId;
  nome: string;
  centavos: number;
  formatado: string;
  resumo: string;
  itens: string[];
};

function formatar(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

export const PACOTES: Pacote[] = [
  {
    id: "essencial",
    nome: "Essencial",
    centavos: 4990,
    formatado: formatar(4990),
    resumo: "Sua música completa para baixar e guardar.",
    itens: [
      "1 música personalizada completa",
      "Letra exclusiva da sua história",
      "Download do arquivo da música",
    ],
  },
  {
    id: "completo",
    nome: "Completo",
    centavos: 7990,
    formatado: formatar(7990),
    resumo: "Duas versões da mesma história para você ficar com as duas.",
    itens: [
      "2 versões completas da música",
      "Segunda versão com interpretação e arranjo diferentes",
      "Download das duas versões",
    ],
  },
  {
    id: "presente",
    nome: "Presente",
    centavos: 11990,
    formatado: formatar(11990),
    resumo: "As duas versões numa página de presente para compartilhar.",
    itens: [
      "Tudo do pacote Completo",
      "Página de presente com sua mensagem e foto",
      "Link para enviar para a pessoa homenageada",
    ],
  },
];

export function obterPacote(id: unknown): Pacote {
  return PACOTES.find((pacote) => pacote.id === id) || PACOTES[0];
}

export function pacoteValido(id: unknown): id is PacoteId {
  return PACOTES.some((pacote) => pacote.id === id);
}

// Compatibilidade com as telas que mostravam o preço único.
export const PRECO_CENTAVOS = PACOTES[0].centavos;
export const PRECO_FORMATADO = PACOTES[0].formatado;
