"use client";

import { useEffect, useRef, useState } from "react";
import { obterPacote } from "@/lib/preco";
import { rastrearPurchaseMeta } from "@/lib/meta-pixel";
import { salvarUltimoPedido } from "@/lib/pacote-escolhido";

const etapas = [
  "✨ Lendo sua história...",
  "❤️ Identificando emoções...",
  "🎼 Compondo os versos...",
  "🎤 Criando a melodia...",
  "🎵 Finalizando sua música...",
];

type Props = { pedidoId: string; aguardarPagamento?: boolean };

// Tela pós-pagamento: consulta o pedido até a música ficar pronta.
// A consulta ao servidor já atualiza o status na Mureka; aqui não há
// espera longa nem exposição da URL do áudio.
export default function CarregandoMusica({ pedidoId, aguardarPagamento }: Props) {
  const [indice, setIndice] = useState(0);
  const [erro, setErro] = useState(false);
  const [demorando, setDemorando] = useState(false);
  const finalizadoRef = useRef(false);

  useEffect(() => {
    if (!pedidoId) return;
    salvarUltimoPedido(pedidoId);
    let ativo = true;
    const inicio = Date.now();

    const intervaloEtapas = setInterval(() => {
      setIndice((atual) => Math.min(atual + 1, etapas.length - 1));
    }, 1800);

    const verificar = async () => {
      if (!ativo || finalizadoRef.current) return;
      if (Date.now() - inicio > 5 * 60 * 1000) setDemorando(true);

      try {
        const resposta = await fetch(`/api/pedidos/${pedidoId}`, {
          cache: "no-store",
        });
        if (!resposta.ok || !ativo) return;
        const pedido = await resposta.json();
        if (!ativo || finalizadoRef.current) return;

        // Purchase já na tela de sucesso, assim que o servidor
        // confirma "pago" — antes o evento só existia em
        // /resultado e podia se perder no redirecionamento.
        // Aguarda o disparo no Pixel real antes de sair, com teto
        // curto para não prender o cliente se houver adblock;
        // /resultado continua como segunda chance (trava v3).
        if (pedido.pagamento_status === "pago") {
          const pacote = obterPacote(pedido.pacote || "essencial");
          await Promise.race([
            rastrearPurchaseMeta(pedidoId, pacote.centavos / 100, pacote.nome),
            new Promise((resolve) => setTimeout(resolve, 3500)),
          ]);
          if (!ativo) return;
        }

        // No retorno do checkout, só sai daqui com o pagamento
        // confirmado pelo servidor: antes redirecionava com a
        // música pronta mesmo sem o webhook ter marcado "pago",
        // e o cliente caía no topo de /resultado sem ver a
        // segunda versão nem o formulário do presente.
        if (
          pedido.musica_pronta &&
          (!aguardarPagamento || pedido.pagamento_status === "pago")
        ) {
          finalizadoRef.current = true;
          const presente =
            pedido.pagamento_status === "pago" && pedido.pacote === "presente"
              ? "&presente=1"
              : "";
          window.location.href = `/resultado?pedidoId=${pedidoId}${presente}`;
          return;
        }
        if (pedido.status === "erro") setErro(true);
      } catch {
        // Próxima consulta tenta de novo.
      }
    };

    verificar();
    const intervalo = setInterval(verificar, 4000);
    return () => {
      ativo = false;
      clearInterval(intervalo);
      clearInterval(intervaloEtapas);
    };
  }, [pedidoId, aguardarPagamento]);

  return (
    <div
      style={{
        marginTop: 50,
        background: "#111",
        border: "1px solid rgba(212,175,55,.25)",
        borderRadius: 20,
        padding: 40,
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: 70, marginBottom: 25 }}>🎵</div>
      <h2 style={{ color: "#D4AF37", marginBottom: 15 }}>
        {erro ? "Tivemos um problema na geração" : "Criando sua música..."}
      </h2>
      <p style={{ color: "#ddd", fontSize: 20, minHeight: 35 }}>
        {erro
          ? "Não se preocupe: seu pagamento está registrado. Toque abaixo para tentar de novo ou fale com a gente no WhatsApp 24 99825-3606."
          : aguardarPagamento
            ? "Confirmando seu pagamento e liberando tudo que você comprou..."
            : etapas[indice]}
      </p>

      {!erro && (
        <div
          style={{
            width: "100%",
            height: 10,
            background: "#2b2b2b",
            borderRadius: 999,
            overflow: "hidden",
            marginTop: 35,
          }}
        >
          <div
            style={{
              width: `${((indice + 1) / etapas.length) * 100}%`,
              height: "100%",
              background: "linear-gradient(90deg,#D4AF37,#FFD86B)",
              transition: "0.8s",
            }}
          />
        </div>
      )}

      <p style={{ marginTop: 25, color: "#888" }}>
        {demorando && !erro
          ? "Está demorando um pouco mais que o normal. Você pode deixar esta página aberta ou voltar pelo link do seu pedido; se precisar, chame no WhatsApp 24 99825-3606."
          : "Estamos criando uma música exclusiva para você."}
      </p>

      {erro && (
        <button
          onClick={() => {
            window.location.href = `/resultado?pedidoId=${pedidoId}`;
          }}
          style={{
            marginTop: 20,
            padding: "14px 28px",
            background: "#D4AF37",
            color: "#111",
            border: "none",
            borderRadius: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Tentar novamente
        </button>
      )}
    </div>
  );
}
