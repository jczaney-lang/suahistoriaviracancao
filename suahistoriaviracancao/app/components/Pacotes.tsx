import { PACOTES } from "@/lib/preco";

// Seção de preços da página inicial: os três pacotes visíveis antes
// do formulário. A escolha de verdade acontece na tela de
// resultado, depois de ouvir a prévia, com o Essencial pré-selecionado.
export default function Pacotes() {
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
          Você lê a letra e ouve a prévia grátis. Só paga se gostar, no
          Pix ou cartão, e escolhe o pacote na hora de desbloquear.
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
              style={{
                scrollMarginTop: 24,
                flex: "1 1 280px",
                maxWidth: 340,
                background: "#151515",
                border:
                  pacote.id === "presente"
                    ? "2px solid #D4AF37"
                    : "1px solid rgba(212,175,55,.25)",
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
                Criar minha música
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
