"use client";

import { useEffect, useState } from "react";
import { PACOTES, type PacoteId } from "@/lib/preco";
import {
  EVENTO_PACOTE,
  lerPacoteEscolhido,
  salvarPacoteEscolhido,
} from "@/lib/pacote-escolhido";

// Seção de preços da página inicial. Clicar num pacote guarda a
// escolha neste navegador: ela chega marcada no formulário e na
// tela de desbloqueio, onde ainda pode ser trocada.
export default function Pacotes() {
  const [escolhido, setEscolhido] = useState<PacoteId>("essencial");

  useEffect(() => {
    setEscolhido(lerPacoteEscolhido());
    const aoMudar = () => setEscolhido(lerPacoteEscolhido());
    window.addEventListener(EVENTO_PACOTE, aoMudar);
    return () => window.removeEventListener(EVENTO_PACOTE, aoMudar);
  }, []);

  function escolher(pacote: PacoteId) {
    setEscolhido(pacote);
    salvarPacoteEscolhido(pacote);
  }

  return (
    <section
      id="pacotes"
      style={{ background: "#0b0b0b", color: "#fff", padding: "100px 20px" }}
    >
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <h2
          style={{
            color: "#D4AF37",
            fontSize: 40,
            textAlign: "center",
            marginBottom: 15,
          }}
        >
          Escolha seu pacote
        </h2>
        <p
          style={{
            color: "#bbb",
            textAlign: "center",
            fontSize: 18,
            marginBottom: 50,
          }}
        >
          Toque no pacote que você quer: ele fica marcado e continua
          selecionado até o desbloqueio. Você lê a letra e ouve a
          prévia grátis; só paga se gostar, no Pix ou cartão.
        </p>

        <div
          style={{
            display: "flex",
            gap: 25,
            flexWrap: "wrap",
            justifyContent: "center",
          }}
        >
          {PACOTES.map((pacote) => (
            <div
              key={pacote.id}
              id={`pacote-${pacote.id}`}
              tabIndex={-1}
              onClick={() => escolher(pacote.id)}
              style={{
                scrollMarginTop: 24,
                flex: "1 1 280px",
                maxWidth: 340,
                background: "#151515",
                border:
                  escolhido === pacote.id
                    ? "3px solid #D4AF37"
                    : "1px solid rgba(212,175,55,.25)",
                boxShadow:
                  escolhido === pacote.id
                    ? "0 0 0 4px rgba(212,175,55,.18)"
                    : "none",
                cursor: "pointer",
                borderRadius: 20,
                padding: "35px 30px",
                display: "flex",
                flexDirection: "column",
              }}
            >
              <h3 style={{ color: "#D4AF37", fontSize: 26, margin: "0 0 10px" }}>
                {pacote.nome}
              </h3>
              <div style={{ fontSize: 40, fontWeight: "bold", marginBottom: 15 }}>
                {pacote.formatado}
              </div>
              <p style={{ color: "#ccc", lineHeight: 1.7 }}>{pacote.resumo}</p>
              <ul
                style={{
                  color: "#eee",
                  lineHeight: 2,
                  paddingLeft: 20,
                  margin: "10px 0 30px",
                }}
              >
                {pacote.itens.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              <a
                href="#pedido"
                onClick={() => escolher(pacote.id)}
                style={{
                  marginTop: "auto",
                  textAlign: "center",
                  background: "#D4AF37",
                  color: "#111",
                  padding: "15px 25px",
                  borderRadius: 12,
                  textDecoration: "none",
                  fontWeight: 700,
                }}
              >
                {escolhido === pacote.id
                  ? `✓ Pacote ${pacote.nome} escolhido — criar minha música`
                  : `Escolher ${pacote.nome} e criar minha música`}
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
