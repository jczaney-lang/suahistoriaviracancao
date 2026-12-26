import { PRECO_FORMATADO } from "@/lib/preco";

export default function Hero() {
  return (
    <section
      style={{
        position: "relative",
        minHeight: "min(88svh, 760px)",
        padding: "72px 0 56px",
        backgroundImage: "url('/images/hero.jpg')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {/* Camada escura */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,0.65)",
        }}
      />

      {/* Conteúdo */}
      <div
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: "900px",
          textAlign: "center",
          color: "#fff",
          padding: "0 20px",
        }}
      >
        <h1
          style={{
            fontSize: "clamp(2rem, 8vw, 3.5rem)",
            fontWeight: "bold",
            marginBottom: "14px",
            lineHeight: 1.2,
          }}
        >
          Transformamos histórias em músicas inesquecíveis.
        </h1>

        <p
          style={{
            fontSize: "clamp(1rem, 4vw, 1.3rem)",
            color: "#ddd",
            marginBottom: "18px",
            lineHeight: 1.5,
          }}
        >
          Canções personalizadas para eternizar momentos,
          celebrar o amor e emocionar quem você ama.
        </p>

        {/* PREÇO — clicável: leva ao pacote Essencial */}
        <a
          href="#pacote-essencial"
          className="preco-hero-link"
          aria-label="Ver o pacote Essencial, a partir de 29 reais e 90 centavos"
          style={{
            display: "inline-block",
            background: "#d4af37",
            color: "#111",
            padding: "10px 28px",
            borderRadius: "12px",
            marginBottom: "16px",
            boxShadow: "0 10px 25px rgba(212,175,55,.35)",
            textDecoration: "none",
            cursor: "pointer",
          }}
        >
          <div
            style={{
              fontSize: "1rem",
              fontWeight: 600,
              letterSpacing: "1px",
            }}
          >
            SUA MÚSICA PERSONALIZADA A PARTIR DE
          </div>

          <div
            style={{
              fontSize: "2.2rem",
              fontWeight: "bold",
              lineHeight: 1.1,
            }}
          >
            {PRECO_FORMATADO}
          </div>
        </a>
        <br />

        <div
          style={{
            marginBottom: "18px",
            fontSize: "1rem",
            lineHeight: "1.5",
            color: "#f2f2f2",
          }}
        >
          Prévia grátis de 60s · só paga se gostar · Pix
        </div>

        <a
          href="#pedido"
          style={{
            display: "inline-block",
            background: "#d4af37",
            color: "#111",
            padding: "18px 42px",
            borderRadius: "8px",
            textDecoration: "none",
            fontSize: "1.15rem",
            fontWeight: "bold",
            transition: "0.3s",
          }}
        >
          Criar minha prévia grátis
        </a>
      </div>
    </section>
  );
}