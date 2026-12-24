"use client";

import { useEffect, useRef, useState } from "react";
import { FaCopy, FaMusic } from "react-icons/fa";
import { PACOTES, obterPacote, type PacoteId } from "@/lib/preco";
import { rastrearEventoMeta, rastrearPurchaseMeta } from "@/lib/meta-pixel";
import {
  lerPacoteEscolhido,
  salvarPacoteEscolhido,
  salvarUltimoPedido,
} from "@/lib/pacote-escolhido";

type CheckoutEmbutido = {
  mount: (elemento: HTMLElement) => void;
  destroy: () => void;
};

type StripeJs = {
  initEmbeddedCheckout: (opcoes: {
    clientSecret: string;
  }) => Promise<CheckoutEmbutido>;
};

declare global {
  interface Window {
    Stripe?: (publishableKey: string) => StripeJs;
  }
}

type Props = {
  letra: string;
  previewUrl: string;
  pedidoId: string;
  statusInicial?: string;
  pacoteInicial?: PacoteId;
};

export default function ResultadoMusica({
  letra,
  previewUrl,
  pedidoId,
  statusInicial,
  pacoteInicial,
}: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [bloqueado, setBloqueado] = useState(false);
  const [statusPagamento, setStatusPagamento] = useState("pendente");
  const [audioUrl, setAudioUrl] = useState("");
  const [previa, setPrevia] = useState(previewUrl);
  const [status, setStatus] = useState(statusInicial || "gerando");
  const [erro, setErro] = useState("");
  const [tentando, setTentando] = useState(false);
  // Escolha herdada da home/formulário; Essencial só se nada foi
  // escolhido antes. Trocar aqui atualiza a escolha guardada.
  const [pacoteSelecionado, setPacoteSelecionado] =
    useState<PacoteId>(pacoteInicial || "essencial");
  const [pagando, setPagando] = useState(false);
  const [aguardandoPagamento, setAguardandoPagamento] = useState(false);
  const checkoutRef = useRef<HTMLDivElement>(null);
  const checkoutEmbutidoRef = useRef<CheckoutEmbutido | null>(null);
  const [pacotePago, setPacotePago] = useState<PacoteId | null>(null);
  const [audio2Url, setAudio2Url] = useState("");
  const [audio2Status, setAudio2Status] = useState("");
  const [presenteLink, setPresenteLink] = useState("");
  const [mensagemPresente, setMensagemPresente] = useState("");
  const [fotoPresente, setFotoPresente] = useState("");
  const [salvandoPresente, setSalvandoPresente] = useState(false);
  const [avisoPresente, setAvisoPresente] = useState("");
  const viewContentRef = useRef(false);
  const purchaseRef = useRef(false);
  const [purchaseTentativa, setPurchaseTentativa] = useState(0);
  const [debugMeta, setDebugMeta] = useState(false);
  const [debugPurchase, setDebugPurchase] = useState("aguardando pedido pago");

  const presenteRef = useRef<HTMLDivElement>(null);
  const rolouPresenteRef = useRef(false);

  useEffect(() => {
    if (pedidoId) salvarUltimoPedido(pedidoId);
    if (!pacoteInicial) {
      const daUrl = new URLSearchParams(window.location.search).get("pacote");
      setPacoteSelecionado(
        daUrl === "completo" || daUrl === "presente" || daUrl === "essencial"
          ? daUrl
          : lerPacoteEscolhido()
      );
    }
    setDebugMeta(
      new URLSearchParams(window.location.search).get("debugMeta") === "1"
    );
  }, []);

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
        if (pedido.pagamento_status === "pago") {
          // Pacote confirmado pelo servidor; pedidos antigos sem
          // pacote são Essencial. Só depois disso o Purchase pode
          // disparar, para não sair com valor errado.
          setPacotePago(pedido.pacote || "essencial");
        }
        setAudio2Url(pedido.audio2_url || "");
        setAudio2Status(pedido.audio2_status || "");
        if (pedido.presente_link) setPresenteLink(pedido.presente_link);
        if (pedido.presente_mensagem) {
          setMensagemPresente((atual) => atual || pedido.presente_mensagem);
        }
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

  // Meta: prévia pronta (ViewContent) e compra confirmada pelo
  // servidor (Purchase, uma vez por pedido neste navegador).
  useEffect(() => {
    if (status === "concluido" && statusPagamento !== "pago" && !viewContentRef.current) {
      viewContentRef.current = true;
      rastrearEventoMeta("ViewContent", {
        content_name: "Prévia de música personalizada",
        content_category: "musica-personalizada",
        currency: "BRL",
        value: obterPacote("essencial").centavos / 100,
      }, `viewcontent-${pedidoId}`);
    }
    if (statusPagamento === "pago" && pacotePago && !purchaseRef.current) {
      purchaseRef.current = true;
      const pacote = obterPacote(pacotePago);
      setDebugPurchase(`disparando Purchase (${pacote.nome})...`);
      // Só trava depois que o fbq aceita. Se falhar, agenda nova
      // tentativa: o polling repete os mesmos valores de estado e,
      // sem mudar uma dependência, este efeito não rodaria de novo.
      rastrearPurchaseMeta(pedidoId, pacote.centavos / 100, pacote.nome).then(
        (disparou) => {
          if (disparou) {
            setDebugPurchase(
              "Purchase entregue aos dois Pixels (novo + antigo da Ana Paula)"
            );
          } else {
            purchaseRef.current = false;
            setDebugPurchase("Pixel real não carregou; nova tentativa em 5s");
            setTimeout(
              () => setPurchaseTentativa((atual) => atual + 1),
              5000
            );
          }
        }
      );
    }
  }, [status, statusPagamento, pacotePago, pedidoId, purchaseTentativa]);

  // Pagamento confirmado pelo servidor enquanto o checkout estava
  // aberto: fecha o checkout embutido e mostra a entrega nesta
  // mesma página, sem depender do retorno do Stripe.
  useEffect(() => {
    if (statusPagamento === "pago" && aguardandoPagamento) {
      checkoutEmbutidoRef.current?.destroy();
      checkoutEmbutidoRef.current = null;
      setAguardandoPagamento(false);
      setPagando(false);
    }
  }, [statusPagamento, aguardandoPagamento]);

  // Retorno do checkout do Presente: leva direto ao formulário de
  // foto/mensagem, que antes ficava escondido no fim da página e
  // o cliente voltava ao topo sem ver.
  useEffect(() => {
    if (
      statusPagamento === "pago" &&
      pacotePago === "presente" &&
      !rolouPresenteRef.current &&
      (new URLSearchParams(window.location.search).get("presente") === "1" ||
        window.location.hash === "#presente")
    ) {
      rolouPresenteRef.current = true;
      setTimeout(
        () => presenteRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
        350
      );
    }
  }, [statusPagamento, pacotePago]);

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

  // Download pela nossa rota: o servidor manda o MP3 como anexo
  // (Content-Disposition). Link direto para o provedor só abria
  // o player do celular e não baixava nada.
  const [avisoDownload, setAvisoDownload] = useState("");

  async function produzirSegundaVersao() {
    setTentando(true);
    setErro("");
    try {
      const resposta = await fetch(`/api/pedidos/${pedidoId}/segunda-versao`, {
        method: "POST",
      });
      const dados = await resposta.json();
      if (!resposta.ok && resposta.status !== 409) {
        setErro(dados.error || "Não conseguimos produzir a segunda versão.");
        return;
      }
      setAudio2Status(dados.audio2_status || "gerando");
      if (dados.audio2_url) setAudio2Url(dados.audio2_url);
    } catch {
      setErro("Falha de conexão. Tente novamente.");
    } finally {
      setTentando(false);
    }
  }

  // Reduz a foto no navegador antes de enviar (lado maior ~900px,
  // JPEG), para caber no limite do servidor sem storage novo.
  function escolherFoto(arquivo: File | undefined) {
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = () => {
      const imagem = new Image();
      imagem.onload = () => {
        const escala = Math.min(1, 900 / Math.max(imagem.width, imagem.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(imagem.width * escala);
        canvas.height = Math.round(imagem.height * escala);
        canvas.getContext("2d")?.drawImage(imagem, 0, 0, canvas.width, canvas.height);
        setFotoPresente(canvas.toDataURL("image/jpeg", 0.82));
        setAvisoPresente("Foto escolhida. Toque em salvar para atualizar o presente.");
      };
      imagem.src = String(leitor.result || "");
    };
    leitor.readAsDataURL(arquivo);
  }

  async function salvarPresente() {
    setSalvandoPresente(true);
    setAvisoPresente("");
    try {
      const resposta = await fetch(`/api/pedidos/${pedidoId}/presente`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensagem: mensagemPresente, foto: fotoPresente }),
      });
      const dados = await resposta.json();
      if (!resposta.ok) {
        setAvisoPresente(dados.error || "Não conseguimos salvar o presente.");
        return;
      }
      if (dados.presente_link) setPresenteLink(dados.presente_link);
      setFotoPresente("");
      setAvisoPresente("Presente salvo! Envie o link abaixo para a pessoa homenageada.");
    } catch {
      setAvisoPresente("Falha de conexão. Tente novamente.");
    } finally {
      setSalvandoPresente(false);
    }
  }

  async function carregarStripeJs(): Promise<void> {
    if (window.Stripe) return;
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://js.stripe.com/v3";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Stripe.js não carregou"));
      document.head.appendChild(script);
    });
  }

  async function pagar() {
    setPagando(true);
    // Reserva uma aba no clique (evita bloqueio de popup no celular)
    // para o checkout hospedado; no embutido ela é fechada.
    const abaCheckout = window.open("", "_blank");
    try {
      const resposta = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // Só o id do pacote: o preço é definido no servidor.
        body: JSON.stringify({ pedidoId, pacote: pacoteSelecionado }),
      });
      const dados = await resposta.json();
      if (!dados.url && !dados.clientSecret) {
        abaCheckout?.close();
        alert(dados.error || "Erro ao iniciar pagamento.");
        setPagando(false);
        return;
      }
      salvarPacoteEscolhido(pacoteSelecionado);
      salvarUltimoPedido(pedidoId);
      const pacote = obterPacote(pacoteSelecionado);
      rastrearEventoMeta("InitiateCheckout", {
        content_name: `Pacote ${pacote.nome}`,
        content_category: "musica-personalizada",
        currency: "BRL",
        value: pacote.centavos / 100,
        num_items: 1,
      }, `checkout-${pedidoId}-${pacote.id}-${Date.now()}`);
      setAguardandoPagamento(true);

      if (dados.clientSecret && dados.publishableKey) {
        // Embutido: paga sem sair da página de entrega. Ao concluir,
        // o Stripe volta pelo return_url; e o polling desta página
        // desbloqueia a música assim que o servidor confirmar.
        abaCheckout?.close();
        await carregarStripeJs();
        if (!window.Stripe || !checkoutRef.current) {
          throw new Error("Checkout embutido indisponível");
        }
        const stripe = window.Stripe(dados.publishableKey);
        const checkout = await stripe.initEmbeddedCheckout({
          clientSecret: dados.clientSecret,
        });
        checkoutEmbutidoRef.current = checkout;
        checkout.mount(checkoutRef.current);
        checkoutRef.current.scrollIntoView({ behavior: "smooth" });
        setPagando(false);
        return;
      }

      // Hospedado (sem chave publicável): abre em outra aba e esta
      // página fica aguardando; quando o Pix confirmar, ela mesma
      // desbloqueia a entrega, sem o cliente caçar a setinha.
      if (abaCheckout) {
        abaCheckout.location.href = dados.url;
      } else {
        window.location.href = dados.url;
      }
      setPagando(false);
    } catch {
      abaCheckout?.close();
      alert("Erro ao conectar ao pagamento. Tente novamente.");
      setPagando(false);
      setAguardandoPagamento(false);
    }
  }

  // Trava visual extra da prévia (a limitação real é no servidor,
  // na rota /api/pedidos/[id]/preview).
  function controlarTempo() {
    if (!audioRef.current) return;
    if (audioRef.current.currentTime >= 60 && !bloqueado) {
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
      {debugMeta && (
        <p
          style={{
            background: "#1b1b1b",
            border: "1px solid #D4AF37",
            borderRadius: 12,
            color: "#fff",
            padding: "12px 16px",
            textAlign: "center",
          }}
        >
          Debug Meta: {debugPurchase} · pagamento: {statusPagamento} ·
          pacote: {pacotePago || "—"}
        </p>
      )}
      {statusPagamento === "pago" && pacotePago === "presente" && (
        <div
          style={{
            background: "#2a2210",
            border: "2px solid #D4AF37",
            borderRadius: 16,
            padding: "20px 22px",
            marginBottom: 30,
            textAlign: "center",
            lineHeight: 1.7,
          }}
        >
          <strong style={{ color: "#D4AF37", fontSize: 21 }}>
            🎁 Falta só montar seu presente
          </strong>
          <br />
          <span style={{ color: "#eee" }}>
            Escolha a foto e escreva a mensagem para gerar o link de
            compartilhamento. A segunda versão aparece nesta mesma página.
          </span>
          <br />
          <button
            type="button"
            onClick={() =>
              presenteRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            style={{
              marginTop: 14,
              padding: "14px 26px",
              background: "#D4AF37",
              color: "#111",
              border: "none",
              borderRadius: 12,
              fontWeight: 800,
              fontSize: 17,
              cursor: "pointer",
            }}
          >
            Enviar foto e mensagem ↓
          </button>
        </div>
      )}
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
            ? "Ouça a prévia de 60 segundos e desbloqueie a versão completa."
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

            {!pago && (
              <div
                style={{
                  width: "100%",
                  maxWidth: 650,
                  marginTop: 20,
                  background: "#1b1b1b",
                  border: "1px solid #D4AF37",
                  borderRadius: 16,
                  padding: 30,
                  textAlign: "center",
                }}
              >
                <h3 style={{ color: "#D4AF37", marginBottom: 10, fontSize: 28 }}>
                  ✨ Gostou da sua música?
                </h3>
                <p style={{ color: "#ddd", lineHeight: 1.8, marginBottom: 25 }}>
                  Você ouviu uma prévia de 60 segundos. Escolha o pacote e
                  desbloqueie no Pix ou cartão:
                </p>

                <div style={{ display: "grid", gap: 15, textAlign: "left" }}>
                  {PACOTES.map((pacote) => {
                    const selecionado = pacoteSelecionado === pacote.id;
                    return (
                      <button
                        key={pacote.id}
                        type="button"
                        onClick={() => {
                          setPacoteSelecionado(pacote.id);
                          salvarPacoteEscolhido(pacote.id);
                        }}
                        style={{
                          width: "100%",
                          padding: "18px 20px",
                          background: selecionado ? "#2a2210" : "#151515",
                          border: selecionado
                            ? "2px solid #D4AF37"
                            : "1px solid rgba(212,175,55,.3)",
                          borderRadius: 14,
                          color: "#fff",
                          cursor: "pointer",
                          textAlign: "left",
                        }}
                      >
                        <span
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: 15,
                            fontSize: 19,
                            fontWeight: 700,
                          }}
                        >
                          <span>
                            {selecionado ? "● " : "○ "}
                            {pacote.nome}
                          </span>
                          <span style={{ color: "#D4AF37" }}>{pacote.formatado}</span>
                        </span>
                        <span
                          style={{
                            display: "block",
                            color: "#ccc",
                            lineHeight: 1.7,
                            marginTop: 8,
                          }}
                        >
                          {pacote.resumo}
                          <br />
                          {pacote.itens.join(" · ")}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  onClick={pagar}
                  disabled={pagando}
                  style={{
                    marginTop: 25,
                    padding: "18px 35px",
                    background: "#D4AF37",
                    color: "#111",
                    border: "none",
                    borderRadius: 12,
                    fontWeight: 700,
                    fontSize: 18,
                    cursor: pagando ? "wait" : "pointer",
                  }}
                >
                  {pagando
                    ? "Abrindo pagamento..."
                    : `🎵 Desbloquear pacote ${obterPacote(pacoteSelecionado).nome} — ${obterPacote(pacoteSelecionado).formatado}`}
                </button>
                <p style={{ color: "#ccc", marginTop: 15, lineHeight: 1.7 }}>
                  Ao pagar no Pix, <strong>não feche esta página</strong>:
                  assim que o pagamento confirmar, sua música é desbloqueada
                  aqui mesmo, automaticamente.
                </p>
                {aguardandoPagamento && (
                  <div
                    style={{
                      marginTop: 20,
                      background: "#2a2210",
                      border: "2px solid #D4AF37",
                      borderRadius: 14,
                      padding: "18px 20px",
                      lineHeight: 1.8,
                    }}
                  >
                    <strong style={{ color: "#D4AF37", fontSize: 19 }}>
                      ⏳ Aguardando confirmação do pagamento...
                    </strong>
                    <br />
                    Conclua o Pix na tela de pagamento e volte para esta
                    página. Não precisa procurar botão de retorno: quando
                    confirmar, o download aparece aqui sozinho.
                  </div>
                )}
                <div ref={checkoutRef} style={{ marginTop: 20 }} />
                {pacoteSelecionado !== "essencial" && (
                  <p style={{ color: "#999", marginTop: 15, lineHeight: 1.7 }}>
                    A segunda versão é produzida depois que o pagamento
                    confirmar e leva cerca de 1 minuto.
                  </p>
                )}
              </div>
            )}

            {pago && (
              <div style={{ width: "100%", maxWidth: 650, textAlign: "center" }}>
                <p style={{ color: "#D4AF37", fontWeight: 700, fontSize: 18 }}>
                  Pacote {obterPacote(pacotePago || "essencial").nome} desbloqueado 🎉
                </p>
                <a
                  href={`/api/pedidos/${pedidoId}/download`}
                  onClick={() =>
                    setAvisoDownload(
                      "Baixando... o arquivo vai para a pasta Downloads do seu celular."
                    )
                  }
                  style={{
                    display: "inline-block",
                    padding: "16px 30px",
                    background: "#16a34a",
                    color: "#fff",
                    border: "none",
                    borderRadius: 12,
                    cursor: "pointer",
                    fontWeight: 700,
                    fontSize: 16,
                    margin: 8,
                    textDecoration: "none",
                  }}
                >
                  ⬇️ Baixar versão 1
                </a>
                {avisoDownload && (
                  <p style={{ color: "#ccc", lineHeight: 1.7 }}>{avisoDownload}</p>
                )}

                {pacotePago && pacotePago !== "essencial" && (
                  <div style={{ marginTop: 25 }}>
                    <h3 style={{ color: "#D4AF37" }}>Segunda versão</h3>
                    {audio2Url ? (
                      <>
                        <audio
                          controls
                          style={{ width: "100%", maxWidth: "500px" }}
                        >
                          <source src={audio2Url} type="audio/mpeg" />
                          Seu navegador não suporta áudio.
                        </audio>
                        <div>
                          <a
                            href={`/api/pedidos/${pedidoId}/download?versao=2`}
                            onClick={() =>
                              setAvisoDownload(
                                "Baixando... o arquivo vai para a pasta Downloads do seu celular."
                              )
                            }
                            style={{
                              display: "inline-block",
                              padding: "16px 30px",
                              background: "#16a34a",
                              color: "#fff",
                              border: "none",
                              borderRadius: 12,
                              cursor: "pointer",
                              fontWeight: 700,
                              fontSize: 16,
                              marginTop: 15,
                              textDecoration: "none",
                            }}
                          >
                            ⬇️ Baixar versão 2
                          </a>
                        </div>
                      </>
                    ) : audio2Status === "gerando" ? (
                      <p style={{ color: "#ccc", lineHeight: 1.8 }}>
                        🎵 Produzindo a segunda versão... leva cerca de 1
                        minuto depois do pagamento. Pode deixar esta página
                        aberta.
                      </p>
                    ) : (
                      <>
                        <p style={{ color: "#ccc", lineHeight: 1.8 }}>
                          {audio2Status === "erro"
                            ? "A produção da segunda versão falhou. Toque abaixo para tentar de novo — sem custo extra."
                            : "Toque abaixo para produzir a segunda versão."}
                        </p>
                        {erro && <p style={{ color: "#ff8a80" }}>{erro}</p>}
                        <button
                          onClick={produzirSegundaVersao}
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
                          {tentando ? "Iniciando..." : "Produzir segunda versão"}
                        </button>
                      </>
                    )}
                  </div>
                )}

                {pacotePago === "presente" && (
                  <div
                    id="presente"
                    ref={presenteRef}
                    style={{
                      scrollMarginTop: 20,
                      marginTop: 35,
                      background: "#151515",
                      border: "1px solid rgba(212,175,55,.35)",
                      borderRadius: 16,
                      padding: 25,
                      textAlign: "left",
                    }}
                  >
                    <h3 style={{ color: "#D4AF37", marginTop: 0 }}>
                      🎁 Página de presente
                    </h3>
                    <p style={{ color: "#ccc", lineHeight: 1.8 }}>
                      Escreva uma mensagem, escolha uma foto se quiser e
                      envie o link para a pessoa homenageada ouvir as duas
                      versões.
                    </p>
                    <textarea
                      value={mensagemPresente}
                      onChange={(evento) => setMensagemPresente(evento.target.value)}
                      maxLength={500}
                      rows={4}
                      placeholder="Sua mensagem para a pessoa homenageada..."
                      style={{
                        width: "100%",
                        boxSizing: "border-box",
                        background: "#0f0f0f",
                        color: "#fff",
                        border: "1px solid rgba(212,175,55,.35)",
                        borderRadius: 12,
                        padding: 15,
                        fontSize: 16,
                        marginBottom: 15,
                      }}
                    />
                    <label style={{ display: "block", color: "#ccc", marginBottom: 15 }}>
                      Foto do presente (opcional):{" "}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(evento) =>
                          escolherFoto(evento.target.files?.[0])
                        }
                      />
                    </label>
                    <button
                      onClick={salvarPresente}
                      disabled={salvandoPresente}
                      style={{
                        padding: "15px 28px",
                        background: "#D4AF37",
                        color: "#111",
                        border: "none",
                        borderRadius: 12,
                        fontWeight: 700,
                        cursor: salvandoPresente ? "wait" : "pointer",
                      }}
                    >
                      {salvandoPresente ? "Salvando..." : "Salvar página de presente"}
                    </button>
                    {avisoPresente && (
                      <p style={{ color: "#ccc", lineHeight: 1.7 }}>{avisoPresente}</p>
                    )}
                    {presenteLink && (
                      <p style={{ lineHeight: 1.8, wordBreak: "break-all" }}>
                        <a
                          href={presenteLink}
                          target="_blank"
                          rel="noreferrer"
                          style={{ color: "#D4AF37", fontWeight: 700 }}
                        >
                          Abrir a página de presente
                        </a>
                        <br />
                        <span style={{ color: "#999" }}>
                          {typeof window !== "undefined"
                            ? `${window.location.origin}${presenteLink}`
                            : presenteLink}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
