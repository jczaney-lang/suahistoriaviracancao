import { PACOTES } from "@/lib/preco";

const perguntas = [
  {
    pergunta: "Como funciona?",
    resposta:
      "Você conta a história no formulário, lê a letra criada para você e ouve uma prévia de 60 segundos da música. Gostou? Desbloqueia a versão completa e baixa o arquivo para guardar e compartilhar.",
  },
  {
    pergunta: "Quanto custa?",
    resposta: `Temos três pacotes, em pagamento único no Pix ou cartão: Essencial ${PACOTES[0].formatado} (1 música completa), Completo ${PACOTES[1].formatado} (2 versões) e Presente ${PACOTES[2].formatado} (2 versões + página de presente com mensagem, foto e link para compartilhar). A letra e a prévia são gratuitas: você só paga se gostar, e escolhe o pacote na hora de desbloquear. Nos pacotes com segunda versão, ela é produzida depois que o pagamento confirma e leva cerca de 1 minuto.`,
  },
  {
    pergunta: "Quanto tempo demora?",
    resposta:
      "A letra aparece na hora e a música fica pronta em poucos minutos. Se houver alguma demora ou problema na geração, você pode tentar novamente na própria página ou falar com a gente no WhatsApp.",
  },
  {
    pergunta: "Como recebo minha música?",
    resposta:
      "Depois do pagamento confirmado, a música completa é liberada na página do seu pedido, com botão para baixar o arquivo. Guarde o link do pedido para acessar quando quiser.",
  },
  {
    pergunta: "E se eu não gostar?",
    resposta:
      "Você lê a letra e ouve a prévia antes de pagar, sem compromisso. Se algo der errado depois do pagamento — por exemplo, a música não for entregue — fale com a gente no WhatsApp 24 99825-3606 que resolvemos ou devolvemos seu dinheiro.",
  },
  {
    pergunta: "Posso pedir ajuste na letra?",
    resposta:
      "Se algum nome ou detalhe importante ficou de fora, chame no WhatsApp 24 99825-3606 antes de desbloquear a versão completa que a gente avalia o ajuste com você.",
  },
];

export default function PerguntasFrequentes() {
  return (
    <section
      id="perguntas"
      style={{ background: "#0b0b0b", color: "#fff", padding: "100px 20px" }}
    >
      <div style={{ maxWidth: 850, margin: "0 auto" }}>
        <h2
          style={{
            color: "#D4AF37",
            fontSize: 40,
            textAlign: "center",
            marginBottom: 50,
          }}
        >
          Perguntas frequentes
        </h2>
        {perguntas.map((item) => (
          <div
            key={item.pergunta}
            style={{
              background: "#151515",
              border: "1px solid rgba(212,175,55,.2)",
              borderRadius: 16,
              padding: "25px 30px",
              marginBottom: 18,
            }}
          >
            <h3 style={{ color: "#D4AF37", marginBottom: 10 }}>{item.pergunta}</h3>
            <p style={{ color: "#ccc", lineHeight: 1.8, margin: 0 }}>{item.resposta}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
