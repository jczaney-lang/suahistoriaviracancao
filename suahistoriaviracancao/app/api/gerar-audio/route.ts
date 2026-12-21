import { NextResponse } from "next/server";

// Endpoint antigo de teste, aberto e sem autenticação: qualquer pessoa
// podia gerar música na conta da Mureka de graça. Desativado; a
// geração acontece só pelo fluxo de pedidos (/api/pedidos).
export async function POST() {
  return NextResponse.json(
    { erro: "Endpoint desativado. Use o formulário de pedidos." },
    { status: 410 }
  );
}
