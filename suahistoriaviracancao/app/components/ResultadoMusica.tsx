"use client";

import { useEffect, useRef, useState } from "react";
import { FaCopy, FaMusic } from "react-icons/fa";
import { PRECO_FORMATADO } from "@/lib/preco";

type Props = {
  letra: string;
  previewUrl: string;
  pedidoId: string;
  statusInicial?: string;
};

export default function ResultadoMusica({
  letra,
  previewUrl,
  pedidoId,
  statusInicial,
}: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [bloqueado, setBloqueado] = useState(false);
  const [statusPagamento, setStatusPagamento] = useState("pendente");
  const [audioUrl, setAudioUrl] = useState("");
  const [previa, setPrevia] = useState(previewUrl);
  const [status, setStatus] = useState(statusInicial || "gerando");
  const [erro, setErro] = useState("");
  const [tentando, setTentando] = useState(false);

  // Consulta o pedido até a música ficar pronta, dar erro ou pagar.
  useEffect(() => {
    if (!pedidoId) return;
    let ativo = true;

    const verificar = async () => {
      try {
        const resposta = await fetch(`/api/pedidos/${pedidoId}`, {
          cache: "no-store",
        });
        if (!resposta.ok || !ativo) return;
        const pedido = await resposta.json();
        if (!ativo) return;

        setStatus(pedido.status || "gerando");
        setStatusPagamento(pedido.pagamento_status || "pendente");
        if (pedido.preview_url) setPrevia(pedido.preview_url);
        if (pedido.audio_url) setAudioUrl(pedido.audio_url);
      } catch {
        // Falha de rede momentânea: a próxima consulta tenta de novo.
      }
    };

    verificar();
    const intervalo = setInterval(verificar, 4000);
    return () => {
      ativo = false;
      clearInterval(intervalo);
    };
  }, [pedidoId]);

  async function tentarNovamente() {
    setTentando(true);
    setErro("");
    try {
      const resposta = await fetch(`/api/pedidos/${pedidoId}/gerar`, {
        method: "POST",
      });
      const dados = await resposta.json();
      if (!resposta.ok) {
        setErro(dados.error || dados.mensagem || "Não conseguimos reiniciar a geração.");
        return;
      }
      setStatus(dados.status || "gerando");
    } catch {
      setErro("Falha de conexão. Tente novamente.");
    } finally {
      setTentando(false);
    }
  }

  function copiar() {
    navigator.clipboard.writeText(letra);
    alert("Letra copiada!");
  }

  function baixarMusica() {
    if (!audioUrl) return;
    const link = document.createElement("a");
    link.href = audioUrl;
    link.download = "Minha-Musica.mp3";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  async function pagar() {
    try {
      const resposta = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pedidoId }),
      });
      const dados = await resposta.json();
      if (dados.url) {
        window.location.href = dados.url;
      } else {
        alert(dados.error || "Erro ao iniciar pagamento.");
      }
    } catch {
      alert("Erro ao conectar ao pagamento. Tente novamente.");
    }
  }

  // Trava visual extra da prévia (a limitação real é no servidor,
  // na rota /api/pedidos/[id]/preview).
  function controlarTempo() {
    if (!audioRef.current) return;
    if (audioRef.current.currentTime >= 30 && !bloqueado) {
      audioRef.current.pause();
      setBloqueado(true);
    }
  }

  const linhas = letra.split("\n");
  const titulo = linhas[0];
  const restante = linhas.slice(1).join("\n");
  const pago = statusPagamento === "pago";
  const audioParaTocar = pago && audioUrl ? audioUrl : previa;

  return (
    <div
      style={{
        marginTop: 50,
        background: "#111",
        border: "1px solid rgba(212,175,55,.25)",
        borderRadius: 20,
        padding: 40,
      }}
    >
      <div style={{ textAlign: "center", marginBottom: 30 }}>
        <FaMusic size={42} color="#D4AF37" style={{ marginBottom: 15 }} />
        <h2 style={{ color: "#D4AF37", fontSize: 32, marginBottom: 10 }}>
          {status === "concluido"
            ? "Sua música está pronta!"
            : status === "erro"
              ? "Tivemos um problema na geração"
              : "Sua letra está pronta!"}
        </h2>
        <p style={{ color: "#bbb", fontSize: 18 }}>
          {status === "concluido"
            ? "Ouça a prévia e desbloqueie a versão completa."
            : status === "erro"
              ? "Sua letra foi salva. É só tentar gerar a música novamente."
              : "Estamos produzindo a música a partir desta letra. Isso leva alguns minutos — pode deixar esta página aberta."}
        </p>
      </div>

      <div
        style={{
          background: "#181818",
          padding: 30,
          borderRadius: 16,
          lineHeight: 1.9,
          whiteSpace: "pre-wrap",
        }}
      >
        <h3 style={{ color: "#D4AF37", fontSize: 28, marginBottom: 20 }}>{titulo}</h3>
        <div style={{ color: "#eee", fontSize: 18 }}>{restante}</div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 20,
          justifyContent: "center",
          flexWrap: "wrap",
          marginTop: 35,
        }}
      >
        <button
          onClick={copiar}
          style={{
            padding: "16px 30px",
            background: "#D4AF37",
            color: "#111",
            border: "none",
            borderRadius: 12,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <FaCopy style={{ marginRight: 8 }} />
          Copiar letra
        </button>

        {status === "erro" && (
          <div style={{ width: "100%", textAlign: "center" }}>
            {erro && <p style={{ color: "#ff8a80", marginBottom: 15 }}>{erro}</p>}
            <button
              onClick={tentarNovamente}
              disabled={tentando}
              style={{
                padding: "16px 30px",
                background: "#D4AF37",
                color: "#111",
                border: "none",
                borderRadius: 12,
                fontWeight: 700,
                cursor: tentando ? "wait" : "pointer",
              }}
            >
              {tentando ? "Reiniciando..." : "Tentar gerar novamente"}
            </button>
            <p style={{ color: "#999", marginTop: 15 }}>
              Se continuar falhando, fale com a gente no WhatsApp 24 99825-3606.
            </p>
          </div>
        )}

        {status !== "concluido" && status !== "erro" && (
          <button
            disabled
            style={{
              padding: "16px 30px",
              background: "#2a2a2a",
              color: "#aaa",
              border: "none",
              borderRadius: 12,
              fontWeight: 700,
            }}
          >
            🎵 Produzindo sua música...
          </button>
        )}

        {status === "concluido" && audioParaTocar && (
          <>
            {(!bloqueado || pago) && (
              <audio
                ref={audioRef}
                controls
                onTimeUpdate={controlarTempo}
                style={{ width: "100%", maxWidth: "500px" }}
              >
                <source src={audioParaTocar} type="audio/mpeg" />
                Seu navegador não suporta áudio.
              </audio>
            )}

            {bloqueado && !pago && (
              <div
                style={{
                  width: "100%",
                  maxWidth: 550,
                  marginTop: 20,
                  background: "#1b1b1b",
                  border: "1px solid #D4AF37",
                  borderRadius: 16,
                  padding: 30,
                  textAlign: "center",
                }}
              >
                <h3 style={{ color: "#D4AF37", marginBottom: 15, fontSize: 28 }}>
                  ✨ Gostou da sua música?
                </h3>
                <p style={{ color: "#ddd", lineHeight: 1.8, marginBottom: 25 }}>
                  Você ouviu uma prévia exclusiva.
                  <br />
                  Desbloqueie agora a versão completa por apenas{" "}
                  <strong>{PRECO_FORMATADO}</strong>, no Pix ou cartão.
                </p>
                <button
                  onClick={pagar}
                  style={{
                    padding: "18px 35px",
                    background: "#D4AF37",
                    color: "#111",
                    border: "none",
                    borderRadius: 12,
                    fontWeight: 700,
                    fontSize: 18,
                    cursor: "pointer",
                  }}
                >
                  🎵 Quero minha música completa
                </button>
              </div>
            )}

            {pago && (
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "center",
                  marginTop: 10,
                }}
              >
                <button
                  onClick={baixarMusica}
                  style={{
                    padding: "16px 30px",
                    background: "#16a34a",
                    color: "#fff",
                    border: "none",
                    borderRadius: 12,
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: 16,
                  }}
                >
                  ⬇️ Baixar música completa
                </button>
              </div>
            )}

            {!pago && (
              <button
                onClick={pagar}
                style={{
                  width: "100%",
                  maxWidth: "500px",
                  marginTop: 20,
                  padding: "16px 30px",
                  background: "#333",
                  color: "#D4AF37",
                  border: "1px solid #D4AF37",
                  borderRadius: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontSize: 16,
                }}
              >
                🔒 Desbloquear música completa — {PRECO_FORMATADO}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
