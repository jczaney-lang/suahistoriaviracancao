"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import CarregandoMusica from "@/app/components/CarregandoMusica";
import { lerUltimoPedido } from "@/lib/pacote-escolhido";

function ConteudoSucesso() {
  const searchParams = useSearchParams();

  const pedidoIdUrl = searchParams.get("pedidoId");
  const [pedidoId, setPedidoId] = useState(pedidoIdUrl);

  // Checkout fechado/reaberto sem o id na URL: recupera o último
  // pedido guardado neste navegador em vez de perder a compra.
  useEffect(() => {
    if (!pedidoIdUrl) {
      const salvo = lerUltimoPedido();
      if (salvo) setPedidoId(salvo);
    }
  }, [pedidoIdUrl]);

  if (!pedidoId) {
    return (
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          background: "#050505",
          color: "#fff",
          fontFamily: "Arial",
          padding: 20,
        }}
      >
        <div
          style={{
            textAlign: "center",
            maxWidth: 600,
          }}
        >
          <h1
            style={{
              color: "#D4AF37",
              marginBottom: 15,
            }}
          >
            🎵 Pedido não encontrado
          </h1>

          <p style={{ color: "#ccc" }}>
            Não conseguimos identificar o pedido.
          </p>

          <button
            onClick={() => {
              window.location.href = "/";
            }}
            style={{
              marginTop: 25,
              padding: "14px 25px",
              border: "none",
              borderRadius: 10,
              background: "#D4AF37",
              color: "#111",
              fontWeight: "bold",
              cursor: "pointer",
            }}
          >
            Voltar para o início
          </button>
        </div>
      </main>
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#050505",
        color: "#fff",
        fontFamily: "Arial",
        padding: "30px 20px",
      }}
    >
      <div
        style={{
          maxWidth: 900,
          margin: "0 auto",
        }}
      >
        <div
          style={{
            textAlign: "center",
            marginBottom: 20,
          }}
        >
          <h1
            style={{
              color: "#D4AF37",
              marginBottom: 10,
            }}
          >
            🎉 Pagamento realizado com sucesso!
          </h1>

          <p
            style={{
              color: "#ccc",
              fontSize: 18,
            }}
          >
            Agora estamos finalizando sua música exclusiva. Se você escolheu o pacote Completo ou Presente, a segunda versão é produzida depois do pagamento confirmado e leva cerca de 1 minuto.
          </p>
        </div>

        <CarregandoMusica pedidoId={pedidoId} aguardarPagamento />
      </div>
    </main>
  );
}

export default function Sucesso() {
  return (
    <Suspense
      fallback={
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            background: "#050505",
            color: "#D4AF37",
            fontFamily: "Arial",
          }}
        >
          <h2>🎵 Preparando sua música...</h2>
        </main>
      }
    >
      <ConteudoSucesso />
    </Suspense>
  );
}