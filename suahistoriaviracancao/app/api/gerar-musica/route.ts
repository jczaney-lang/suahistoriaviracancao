import { NextResponse } from "next/server";

// Endpoint antigo, aberto e sem autenticação, que gerava letra na
// conta da OpenAI para qualquer pessoa. Desativado; a letra é gerada
// só pelo fluxo de pedidos (/api/pedidos), com limite por e-mail.
export async function POST() {
  return NextResponse.json(
    { sucesso: false, mensagem: "Endpoint desativado. Use o formulário de pedidos." },
    { status: 410 }
  );
}
