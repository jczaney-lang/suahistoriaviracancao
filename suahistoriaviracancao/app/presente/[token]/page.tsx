import { buscarPedidoPorTokenPresente, lerExtras } from "@/lib/pedido";
import { limparMarkdown } from "@/lib/mureka";

export const dynamic = "force-dynamic";

// Página de presente do pacote Presente: link com token longo e
// não adivinhável. Mostra só a mensagem, a foto e as músicas —
// nenhum dado pessoal do pedido (nome, e-mail, WhatsApp, história).

export default async function PresentePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const pedido = await buscarPedidoPorTokenPresente(token);
  const extras = pedido ? lerExtras(pedido) : null;
  const valido =
    pedido &&
    extras &&
    pedido.pagamento_status === "pago" &&
    extras.pacote === "presente" &&
    pedido.audio_url;

  if (!valido) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#050505",
          color: "#fff",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          fontFamily: "Arial",
          padding: 20,
          textAlign: "center",
        }}
      >
        <div>
          <h1 style={{ color: "#D4AF37" }}>🎵 Presente não encontrado</h1>
          <p style={{ color: "#ccc" }}>
            Confira se o link está completo e tente de novo.
          </p>
        </div>
      </main>
    );
  }

  const letra = limparMarkdown(pedido.letra || "");
  const linhas = letra.split("\n");
  const titulo = linhas[0] || "Sua música";
  const restante = linhas.slice(1).join("\n");

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#050505",
        color: "#fff",
        fontFamily: "Arial",
        padding: "40px 20px",
      }}
    >
      <div style={{ maxWidth: 760, margin: "0 auto", textAlign: "center" }}>
        <p style={{ color: "#D4AF37", letterSpacing: 2, fontWeight: 700 }}>
          SUA HISTÓRIA VIRA CANÇÃO
        </p>
        <h1 style={{ color: "#D4AF37", fontSize: 38, margin: "10px 0 20px" }}>
          🎁 Um presente para você
        </h1>

        {extras.presente_foto_url && (
          // Foto enviada pelo cliente (data URL pequena ou URL guardada).
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={extras.presente_foto_url}
            alt="Foto do presente"
            style={{
              width: "100%",
              maxWidth: 520,
              borderRadius: 20,
              border: "1px solid rgba(212,175,55,.35)",
              marginBottom: 25,
            }}
          />
        )}

        {extras.presente_mensagem && (
          <p
            style={{
              color: "#eee",
              fontSize: 20,
              lineHeight: 1.8,
              whiteSpace: "pre-wrap",
              marginBottom: 35,
            }}
          >
            {extras.presente_mensagem}
          </p>
        )}

        <div
          style={{
            background: "#111",
            border: "1px solid rgba(212,175,55,.25)",
            borderRadius: 20,
            padding: 30,
            marginBottom: 25,
          }}
        >
          <h2 style={{ color: "#D4AF37", marginTop: 0 }}>{titulo}</h2>
          <p style={{ color: "#bbb" }}>Versão 1</p>
          <audio controls style={{ width: "100%", maxWidth: 500 }}>
            <source src={pedido.audio_url} type="audio/mpeg" />
            Seu navegador não suporta áudio.
          </audio>
          <div>
            <a
              href={`/api/presente/${token}/download`}
              style={{ display: "inline-block", padding: "14px 28px", background: "#16a34a", color: "#fff", borderRadius: 12, fontWeight: 700, textDecoration: "none", marginTop: 15 }}
            >
              ⬇️ Baixar versão 1
            </a>
          </div>

          {extras.audio2_url ? (
            <>
              <p style={{ color: "#bbb", marginTop: 30 }}>Versão 2</p>
              <audio controls style={{ width: "100%", maxWidth: 500 }}>
                <source src={extras.audio2_url} type="audio/mpeg" />
                Seu navegador não suporta áudio.
              </audio>
          <div>
            <a
              href={`/api/presente/${token}/download?versao=2`}
              style={{ display: "inline-block", padding: "14px 28px", background: "#16a34a", color: "#fff", borderRadius: 12, fontWeight: 700, textDecoration: "none", marginTop: 15 }}
            >
              ⬇️ Baixar versão 2
            </a>
          </div>
            </>
          ) : (
            <p style={{ color: "#999", marginTop: 30 }}>
              A segunda versão está sendo produzida e aparece aqui em
              cerca de 1 minuto. Recarregue a página daqui a pouco.
            </p>
          )}
        </div>

        <p style={{ color: "#999", lineHeight: 1.7 }}>
          Ao baixar, o arquivo vai para a pasta Downloads do seu celular.
        </p>

        {restante && (
          <div
            style={{
              background: "#181818",
              padding: 30,
              borderRadius: 16,
              lineHeight: 1.9,
              whiteSpace: "pre-wrap",
              textAlign: "left",
              color: "#eee",
              fontSize: 17,
            }}
          >
            {restante}
          </div>
        )}
      </div>
    </main>
  );
}
