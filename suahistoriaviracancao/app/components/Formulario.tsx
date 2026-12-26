"use client";

import { useEffect, useState } from "react";
import { FaLock, FaMusic } from "react-icons/fa";
import ResultadoMusica from "./ResultadoMusica";
import CarregandoMusica from "./CarregandoMusica";
import { obterPacote, type PacoteId } from "@/lib/preco";
import {
  EVENTO_PACOTE,
  lerPacoteEscolhido,
  lerUltimoPedido,
  salvarUltimoPedido,
} from "@/lib/pacote-escolhido";

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "18px",
  borderRadius: "12px",
  border: "1px solid rgba(212,175,55,.25)",
  background: "#141414",
  color: "#fff",
  fontSize: "16px",
  outline: "none",
  boxSizing: "border-box",
};

const estilos = [
  "Sertanejo",
  "Gospel",
  "Pop",
  "MPB",
  "Forró",
  "Rock",
];

const vozes = [
  "Feminina",
  "Masculina",
];

export default function Formulario() {
  const [formulario, setFormulario] = useState({
  nome: "",
  email: "",
  whatsapp: "",
  destinatario: "",
  homenageado: "",
  ocasiao: "",
  estilo: "",
  voz: "",
  historia: "",
  comoConheceram: "",
  momentoMarcante: "",
  mensagemFinal: "",
});

  const [letra, setLetra] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [pedidoId, setPedidoId] = useState("");
  const [statusGeracao, setStatusGeracao] = useState("");
  const [pacoteEscolhido, setPacoteEscolhido] = useState<PacoteId>("essencial");
  const [ultimoPedido, setUltimoPedido] = useState("");

  useEffect(() => {
    const atualizar = () => setPacoteEscolhido(lerPacoteEscolhido());
    atualizar();
    setUltimoPedido(lerUltimoPedido());
    window.addEventListener(EVENTO_PACOTE, atualizar);
    window.addEventListener("focus", atualizar);
    return () => {
      window.removeEventListener(EVENTO_PACOTE, atualizar);
      window.removeEventListener("focus", atualizar);
    };
  }, []);

  async function enviarPedido(e: React.FormEvent) {
    e.preventDefault();

    if (!formulario.destinatario.trim()) {
      alert("Informe para quem será a música.");
      return;
    }

    if (!formulario.ocasiao.trim()) {
      alert("Informe a ocasião.");
      return;
    }

    if (!formulario.estilo) {
      alert("Escolha um estilo musical.");
      return;
    }

    if (!formulario.voz) {
      alert("Escolha a voz da música.");
      return;
    }

    const historiaGuiada = [
      formulario.comoConheceram.trim() &&
        `Como se conheceram: ${formulario.comoConheceram.trim()}`,
      formulario.momentoMarcante.trim() &&
        `Momento marcante: ${formulario.momentoMarcante.trim()}`,
      formulario.mensagemFinal.trim() &&
        `O que quer dizer: ${formulario.mensagemFinal.trim()}`,
      formulario.historia.trim(),
    ]
      .filter(Boolean)
      .join("\n");

    if (historiaGuiada.length < 60) {
      alert(
        "Responda pelo menos duas perguntinhas da história, com uma frase em cada uma. É rapidinho."
      );
      return;
    }

    if (formulario.nome.trim().length < 3) {
      alert("Informe seu nome completo.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(formulario.email)) {
      alert("Informe um e-mail válido.");
      return;
    }

    const telefone = formulario.whatsapp.replace(/\D/g, "");

    if (telefone.length !== 11) {
      alert(
        "Informe o WhatsApp com DDD.\n\nExemplo: 24999825360"
      );
      return;
    }

    setCarregando(true);
    setLetra("");
    setPreviewUrl("");

    try {
      const resposta = await fetch("/api/pedidos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...formulario, historia: historiaGuiada }),
      });

      const resultado = await resposta.json();


      if (!resultado.sucesso) {
        alert(
          resultado.mensagem ||
            "Não foi possível criar sua música."
        );
        return;
      }

      setLetra(resultado.letra || "");
      setPreviewUrl(resultado.preview_url || "");
      setPedidoId(resultado.pedido_id || "");
      salvarUltimoPedido(resultado.pedido_id || "");
      setStatusGeracao(resultado.status || "gerando");
    } catch (error) {
      console.error("ERRO AO ENVIAR PEDIDO:", error);

      alert("Não conseguimos enviar seu pedido agora. Verifique sua conexão e tente novamente — suas informações continuam preenchidas.");
    } finally {
      setCarregando(false);
    }
  }

  if (carregando) {
    return <CarregandoMusica pedidoId={pedidoId} />;
  }

  return (
    <section
      id="pedido"
      style={{
        background:
          "linear-gradient(180deg,#0b0b0b 0%, #101010 100%)",
        padding: "120px 20px",
        color: "#fff",
      }}
    >
      <div
        style={{
          maxWidth: "950px",
          margin: "0 auto",
        }}
      >
        <div
          style={{
            textAlign: "center",
            marginBottom: "60px",
          }}
        >
          <span
            style={{
              color: "#D4AF37",
              fontWeight: "bold",
              letterSpacing: "2px",
              textTransform: "uppercase",
            }}
          >
            SUA HISTÓRIA VIRA CANÇÃO
          </span>

          <h2
            style={{
              fontSize: "46px",
              marginTop: "18px",
              marginBottom: "20px",
              lineHeight: 1.2,
            }}
          >
            Conte sua história.
            <br />
            Nós transformamos em uma canção inesquecível.
          </h2>

          <p
            style={{
              color: "#bdbdbd",
              fontSize: "20px",
              maxWidth: "700px",
              margin: "0 auto",
              lineHeight: 1.8,
            }}
          >
            Quanto mais detalhes você contar, mais emocionante,
            personalizada e única será a música criada
            especialmente para você.
          </p>
        </div>

        <div
          style={{
            background: "#151515",
            border: "1px solid rgba(212,175,55,.20)",
            borderRadius: "24px",
            padding: "45px",
            boxShadow: "0 25px 60px rgba(0,0,0,.45)",
          }}
        >
          <div
            style={{
              background: "#1b1b1b",
              border: "2px solid #D4AF37",
              borderRadius: 16,
              padding: "18px 22px",
              marginBottom: 25,
              textAlign: "center",
              lineHeight: 1.7,
            }}
          >
            <strong style={{ color: "#D4AF37", fontSize: 19 }}>
              ✓ Pacote {obterPacote(pacoteEscolhido).nome} —{" "}
              {obterPacote(pacoteEscolhido).formatado}
            </strong>
            <br />
            <span style={{ color: "#ccc" }}>
              Ele continua selecionado depois da prévia. Você só paga se
              gostar e pode trocar antes de pagar.{" "}
              <a href="#pacotes" style={{ color: "#D4AF37", fontWeight: 700 }}>
                Trocar pacote
              </a>
            </span>
            {ultimoPedido && !letra && (
              <>
                <br />
                <a
                  href={`/resultado?pedidoId=${ultimoPedido}`}
                  style={{ color: "#D4AF37", fontWeight: 700 }}
                >
                  Continuar meu último pedido →
                </a>
              </>
            )}
          </div>

          <form
            onSubmit={enviarPedido}
            style={{
              display: "grid",
              gap: "22px",
            }}
          >
            {/* ========================= */}
            {/* SOBRE A MÚSICA */}
            {/* ========================= */}

            <div
              style={{
                marginTop: "15px",
              }}
            >
              <h3
                style={{
                  color: "#D4AF37",
                  marginBottom: "8px",
                }}
              >
                Sobre a música
              </h3>

              <p
                style={{
                  color: "#999",
                  marginTop: 0,
                }}
              >
                Comece por aqui: para quem é, a ocasião e o estilo.
              </p>
            </div>

            <input
              type="text"
              placeholder="Para quem será a música? Ex.: meu pai, minha mãe, minha esposa..."
              value={formulario.destinatario}
              onChange={(e) =>
                setFormulario({
                  ...formulario,
                  destinatario: e.target.value,
                })
              }
              style={inputStyle}
            />

            <input
              type="text"
              placeholder="Nome da pessoa homenageada (opcional)"
              value={formulario.homenageado}
              onChange={(e) =>
                setFormulario({
                  ...formulario,
                  homenageado: e.target.value,
                })
              }
              style={inputStyle}
            />

            <input
              type="text"
              placeholder="Qual é a ocasião? Ex.: aniversário, casamento, homenagem..."
              value={formulario.ocasiao}
              onChange={(e) =>
                setFormulario({
                  ...formulario,
                  ocasiao: e.target.value,
                })
              }
              style={inputStyle}
            />

            {/* ========================= */}
            {/* ESTILO MUSICAL */}
            {/* ========================= */}

            <div>
              <h3
                style={{
                  marginBottom: "12px",
                }}
              >
                Escolha o estilo musical
              </h3>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: "12px",
                }}
              >
                {estilos.map((estilo) => {
                  const selecionado =
                    formulario.estilo === estilo;

                  return (
                    <button
                      key={estilo}
                      type="button"
                      onClick={() =>
                        setFormulario({
                          ...formulario,
                          estilo,
                        })
                      }
                      style={{
                        width: "100%",
                        padding: "18px",
                        borderRadius: "12px",
                        border: selecionado
                          ? "2px solid #D4AF37"
                          : "1px solid rgba(212,175,55,.25)",
                        background: selecionado
                          ? "linear-gradient(135deg,#D4AF37,#F3D36B)"
                          : "#141414",
                        color: selecionado
                          ? "#111"
                          : "#fff",
                        fontSize: "17px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {estilo}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ========================= */}
            {/* VOZ */}
            {/* ========================= */}

            <div>
              <h3
                style={{
                  marginBottom: "12px",
                }}
              >
                Escolha a voz da música
              </h3>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns:
                    "repeat(2, minmax(0, 1fr))",
                  gap: "12px",
                }}
              >
                {vozes.map((voz) => {
                  const selecionada =
                    formulario.voz === voz;

                  return (
                    <button
                      key={voz}
                      type="button"
                      onClick={() =>
                        setFormulario({
                          ...formulario,
                          voz,
                        })
                      }
                      style={{
                        padding: "18px",
                        borderRadius: "12px",
                        border: selecionada
                          ? "2px solid #D4AF37"
                          : "1px solid rgba(212,175,55,.25)",
                        background: selecionada
                          ? "linear-gradient(135deg,#D4AF37,#F3D36B)"
                          : "#141414",
                        color: selecionada
                          ? "#111"
                          : "#fff",
                        fontSize: "17px",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {voz}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ========================= */}
            {/* HISTÓRIA GUIADA */}
            {/* ========================= */}

            <div>
              <h3 style={{ marginBottom: "8px" }}>
                Conte em 3 perguntinhas
              </h3>
              <p style={{ color: "#999", lineHeight: 1.6, marginTop: 0 }}>
                Uma frase em cada uma já ajuda. Não precisa escrever texto
                grande.
              </p>
            </div>

            <textarea
              rows={3}
              placeholder="Como vocês se conheceram? Ex.: nos conhecemos no trabalho em 2015..."
              value={formulario.comoConheceram}
              onChange={(e) =>
                setFormulario({ ...formulario, comoConheceram: e.target.value })
              }
              style={{ ...inputStyle, resize: "vertical" }}
            />

            <textarea
              rows={3}
              placeholder="Um momento marcante? Ex.: o nascimento da nossa filha, uma viagem, uma superação..."
              value={formulario.momentoMarcante}
              onChange={(e) =>
                setFormulario({ ...formulario, momentoMarcante: e.target.value })
              }
              style={{ ...inputStyle, resize: "vertical" }}
            />

            <textarea
              rows={3}
              placeholder="O que você quer dizer pra essa pessoa? Ex.: obrigado por nunca desistir de nós..."
              value={formulario.mensagemFinal}
              onChange={(e) =>
                setFormulario({ ...formulario, mensagemFinal: e.target.value })
              }
              style={{ ...inputStyle, resize: "vertical" }}
            />

            <textarea
              rows={3}
              placeholder="Quer acrescentar apelidos, filhos, sonhos ou outro detalhe? (opcional)"
              value={formulario.historia}
              onChange={(e) =>
                setFormulario({ ...formulario, historia: e.target.value })
              }
              style={{ ...inputStyle, resize: "vertical" }}
            />

            {/* ========================= */}
            {/* DADOS DO COMPRADOR */}
            {/* ========================= */}

            <div>
              <h3
                style={{
                  color: "#D4AF37",
                  marginBottom: "8px",
                }}
              >
                Para onde enviamos sua prévia
              </h3>

              <p
                style={{
                  color: "#999",
                  marginTop: 0,
                  marginBottom: "15px",
                }}
              >
                Só no final: usamos para enviar sua prévia e acompanhar o pedido.
              </p>
            </div>

            <input
              type="text"
              placeholder="Seu nome completo"
              value={formulario.nome}
              onChange={(e) =>
                setFormulario({
                  ...formulario,
                  nome: e.target.value,
                })
              }
              style={inputStyle}
            />

            <input
              type="email"
              placeholder="Seu melhor e-mail"
              value={formulario.email}
              onChange={(e) =>
                setFormulario({
                  ...formulario,
                  email: e.target.value,
                })
              }
              style={inputStyle}
            />

            <input
              type="tel"
              placeholder="WhatsApp"
              value={formulario.whatsapp}
              onChange={(e) =>
                setFormulario({
                  ...formulario,
                  whatsapp: e.target.value,
                })
              }
              style={inputStyle}
            />

            {/* ========================= */}
            {/* BOTÃO */}
            {/* ========================= */}

            <button
              type="submit"

              style={{
                marginTop: "10px",
                background:
                  "linear-gradient(135deg,#D4AF37,#F3D36B)",
                color: "#111",
                border: "none",
                borderRadius: "14px",
                padding: "20px",
                fontSize: "20px",
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <FaMusic />
              Gerar minha prévia grátis
            </button>

            <div
              style={{
                marginTop: "15px",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                color: "#999",
                fontSize: "14px",
                textAlign: "center",
              }}
            >
              <FaLock color="#D4AF37" />

              <span>
                Suas informações são privadas e utilizadas
                somente para criar sua música personalizada.
              </span>
            </div>
          </form>

          {letra && (
            <ResultadoMusica
              letra={letra}
              previewUrl={previewUrl}
              pedidoId={pedidoId}
              statusInicial={statusGeracao}
              pacoteInicial={pacoteEscolhido}
            />
          )}
        </div>
      </div>
    </section>
  );
}