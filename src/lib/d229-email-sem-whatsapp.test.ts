import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  ABERTURA_SEM_WHATSAPP,
  asQueSeguemJuntas,
  assuntoDoEmail,
  decidirOEmailAutomatico,
  HISTORICO_POR_EMAIL,
  juntarAsPropostas,
  linhaSemWhatsApp,
  montarOEmail,
  semAInstrucaoDoNumero,
  mostrarEnviarPorEmail,
  pedidoDoTexto,
  SEM_WHATSAPP_COM_EMAIL,
  SEM_WHATSAPP_SEM_EMAIL,
  textoLivre,
  tipoDaMensagemDaFila,
  whatsappParaEmail,
} from "./email-sem-whatsapp";
import { pedidoDaMensagem, type PedidoDoEmail } from "./email-sem-whatsapp-na-base";
import { entregaDasPropostas, oQueJuntar, type LinhaDaFilaDasPropostas } from "./entrega-das-propostas";
import { porqueFicaComUmaPessoa, type PedidoParaOEnvio } from "./envio-das-propostas-ao-cliente";
import { mascararEmail } from "./mascarar-email";

/**
 * d229 (CEO e dono, 05-12-2026) — O SEGUNDO CAMINHO: O EMAIL.
 *
 * «Temos que abrir um segundo caminho para enviar mensagens, via e-mail,
 * porque essas pessoas não tinham o WhatsApp.» As mensagens automáticas ao
 * cliente que não saem pelo WhatsApp seguem pelo email do pedido; a equipa
 * tem o «Enviar por email» nas atrasadas e o «Escrever ao cliente por email»
 * na Mesa. Nenhum teste envia um email: a regra é pura e o resto lê-se na fonte.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "");

// Dezembro: Lisboa = UTC. 05-12-2026 é sábado; 06 domingo; 07 segunda.
const SEGUNDA_10H = new Date("2026-12-07T10:00:00Z");
const SEGUNDA_21H = new Date("2026-12-07T21:00:00Z");
const DOMINGO_11H = new Date("2026-12-06T11:00:00Z");
const SABADO_8H = new Date("2026-12-05T08:00:00Z");

const LISTA_ANTIGA = "Olá Ana 👋\nAs propostas do seu pedido #731:\n\n1️⃣ *Empresa A* — 61,50 € com IVA\n\nResponda com o número.";
const LISTA_NOVA =
  "Chegou uma nova proposta. Esta é a lista atualizada do pedido #731:\n\n1️⃣ *Empresa A* — 61,50 € com IVA\n2️⃣ *Empresa B* — 73,80 € com IVA\n\n⏳ Válido até segunda-feira.";
const LINHA_CURTA = "Chegou mais uma proposta para o pedido #731:\n3️⃣ *Empresa C* — 86,10 € com IVA";

describe("1. a conversão do texto do WhatsApp para email", () => {
  it("o negrito sai sem asteriscos, os números em tecla viram «1.» e os enfeites saem", () => {
    const { texto, html } = whatsappParaEmail(LISTA_NOVA);
    expect(texto).toContain("1. Empresa A — 61,50 € com IVA");
    expect(texto).toContain("2. Empresa B — 73,80 € com IVA");
    expect(texto).not.toMatch(/\*|⃣|⏳/u);
    expect(html).toContain("<strong>Empresa A</strong>");
    expect(html).toContain("1. <strong>Empresa A</strong>");
    expect(html).not.toContain("⏳");
  });

  it("o 🔟 vira «10.», o _itálico_ e o ~riscado~ também", () => {
    const { texto, html } = whatsappParaEmail("🔟 _nota_ e ~velho~");
    expect(texto).toBe("10. nota e velho");
    expect(html).toContain("<em>nota</em>");
    expect(html).toContain("<s>velho</s>");
  });

  it("nada do texto vira HTML (escapado), e as ligações ficam clicáveis", () => {
    const { html } = whatsappParaEmail('<a href="https://falso">x</a> veja https://clyon.pt/pedido/abc.');
    expect(html).not.toContain('<a href="https://falso">');
    expect(html).toContain("&lt;a href=");
    expect(html).toContain('<a href="https://clyon.pt/pedido/abc" style="color:#0e7490">https://clyon.pt/pedido/abc</a>.');
  });

  it("as linhas em branco fazem parágrafos; as outras, quebras", () => {
    const { html } = whatsappParaEmail("a\nb\n\n\nc");
    expect(html.match(/<p /g)?.length).toBe(2);
    expect(html).toContain("a<br>b");
  });
});

describe("2. as propostas numa só mensagem, com a lista toda (como a d225)", () => {
  it("vai a lista mais recente e a linha curta que veio depois; a lista antiga fica de fora", () => {
    const junto = juntarAsPropostas([
      { id: 12, texto: LINHA_CURTA },
      { id: 10, texto: LISTA_ANTIGA },
      { id: 11, texto: LISTA_NOVA },
    ]);
    expect(junto.startsWith("Chegou uma nova proposta. Esta é a lista atualizada")).toBe(true);
    expect(junto).toContain("3️⃣ *Empresa C*");
    expect(junto).not.toContain("Responda com o número");
  });

  it("o tipo: as propostas (com o #N e as teclas) ou um lembrete", () => {
    expect(pedidoDoTexto(LISTA_NOVA)).toBe(731);
    expect(tipoDaMensagemDaFila(LISTA_NOVA, 731)).toBe("propostas");
    expect(tipoDaMensagemDaFila("O seu pedido #724 (Recolha) continua à espera da sua resposta.", 724)).toBe("lembrete");
  });
});

describe("3. o email: assunto com o n.º, a ligação do pedido, o contacto e a língua", () => {
  const email = montarOEmail({ pedidoId: 731, tipo: "propostas", mensagem: LISTA_NOVA, ligacao: "https://clyon.pt/pedido/tok" });

  it("o assunto leva o n.º do pedido", () => {
    expect(email.assunto).toBe("Pedido #731 — as propostas dos parceiros");
    expect(assuntoDoEmail(724, "lembrete")).toBe("Pedido #724 — mensagem da CLYON");
    expect(assuntoDoEmail(9, "livre")).toContain("#9");
  });

  it("abre a dizer que ia pelo WhatsApp, leva a ligação para escolher no site e o contacto da CLYON", () => {
    expect(email.texto.startsWith(ABERTURA_SEM_WHATSAPP)).toBe(true);
    expect(email.html).toContain('href="https://clyon.pt/pedido/tok"');
    expect(email.texto).toContain("Veja e escolha as propostas no seu pedido");
    expect(email.texto).toContain("+351 931 632 622");
    expect(email.texto).toContain("geral@clyon.pt");
  });

  it("ao cliente: «parceiro», nunca «profissional»; nada de «no próprio dia»; os valores com IVA ficam", () => {
    for (const e of [email, montarOEmail({ pedidoId: 1, tipo: "livre", mensagem: "Olá", ligacao: null })]) {
      expect(e.texto.toLowerCase()).not.toContain("profissional");
      expect(e.texto.toLowerCase()).not.toContain("próprio dia");
    }
    expect(email.texto).toContain("61,50 € com IVA");
  });

  it("o texto livre da equipa não leva a abertura do WhatsApp; o pedido sem telemóvel também não", () => {
    expect(montarOEmail({ pedidoId: 1, tipo: "livre", mensagem: "Olá", ligacao: null }).texto).not.toContain(ABERTURA_SEM_WHATSAPP);
    expect(montarOEmail({ pedidoId: 1, tipo: "propostas", mensagem: LISTA_NOVA, ligacao: null, semAbertura: true }).texto).not.toContain(
      ABERTURA_SEM_WHATSAPP,
    );
  });

  it("o texto livre: nem vazio, nem demasiado longo", () => {
    expect(textoLivre("  ")).toBeNull();
    expect(textoLivre("x".repeat(4001))).toBeNull();
    expect(textoLivre(" Olá\r\n\r\n\r\n\r\nAté já ")).toBe("Olá\n\nAté já");
  });
});

describe("4. o horário (d186): das 9h às 20h de Lisboa, nunca ao domingo; um lembrete por dia", () => {
  const base = { tipo: "lembrete" as const, temEmail: true, pedidoFechado: false, parceiroContratado: false, lembretesHoje: 0 };
  it("segunda às 10h sai", () => expect(decidirOEmailAutomatico({ ...base, agora: SEGUNDA_10H })).toEqual({ sai: true }));
  it("segunda às 21h, sábado às 8h e domingo às 11h esperam (mais tarde)", () => {
    for (const agora of [SEGUNDA_21H, SABADO_8H, DOMINGO_11H]) {
      const d = decidirOEmailAutomatico({ ...base, agora });
      expect(d.sai).toBe(false);
      if (!d.sai) expect(d.maisTarde).toBe(true);
    }
  });
  it("um lembrete por dia; as propostas não contam para isso", () => {
    expect(decidirOEmailAutomatico({ ...base, lembretesHoje: 1, agora: SEGUNDA_10H }).sai).toBe(false);
    expect(decidirOEmailAutomatico({ ...base, tipo: "propostas", lembretesHoje: 1, agora: SEGUNDA_10H }).sai).toBe(true);
  });
  it("sem email não há segundo caminho (a Mesa diz «ligar»); fechado ou com parceiro, as propostas não seguem", () => {
    const sem = decidirOEmailAutomatico({ ...base, temEmail: false, agora: SEGUNDA_10H });
    expect(sem).toEqual({ sai: false, porque: "sem email — ligar ao cliente", maisTarde: false });
    expect(decidirOEmailAutomatico({ ...base, pedidoFechado: true, agora: SEGUNDA_10H }).sai).toBe(false);
    expect(decidirOEmailAutomatico({ ...base, tipo: "propostas", parceiroContratado: true, agora: SEGUNDA_10H }).sai).toBe(false);
  });
  it("a passagem automática não corre fora da hora de falar ao cliente", () => {
    const fonte = semComentarios(ler("src/lib/email-sem-whatsapp-na-base.ts"));
    const i = fonte.indexOf("export async function correrOsEmailsSemWhatsApp(");
    expect(i).toBeGreaterThan(-1);
    expect(fonte.slice(i, i + 400)).toContain("if (!horaDeFalarAoCliente(agora)) return r;");
  });
});

describe("5. (a) o número não está no WhatsApp → segue por email", () => {
  const db = ler("src/lib/db.ts");
  it("a ponte risca e marca para o email só as que não estão na caixa das atrasadas (essas decide a equipa)", () => {
    const i = db.indexOf("export async function numeroSemWhatsAppNaFila(");
    expect(i).toBeGreaterThan(-1);
    expect(db.slice(i, db.indexOf("\n}\n", i))).toContain("emailAutoEm = IF(atrasadaEm IS NULL, NOW(), emailAutoEm)");
  });
  it("o PATCH «semWhatsApp» corre logo a passagem do email", () => {
    const rota = ler("src/app/api/whatsapp/ponte/route.ts");
    const i = rota.indexOf("if (corpo.semWhatsApp");
    expect(i).toBeGreaterThan(-1);
    expect(rota.slice(i, i + 1400)).toContain("m.correrOsEmailsSemWhatsApp()");
  });
  it("a passagem lê as riscadas «não está no WhatsApp» marcadas e ainda por enviar", () => {
    const fonte = semComentarios(ler("src/lib/email-sem-whatsapp-na-base.ts"));
    expect(fonte).toContain("WHERE emailAutoEm IS NOT NULL AND porEmailEm IS NULL");
    expect(fonte).toContain('const SEM_WHATSAPP_LIKE = "%não está no WhatsApp%";');
  });
  it("e a rotina de 10 em 10 min também a corre", () => {
    expect(ler("src/app/api/cron/assistente/route.ts")).toContain(
      'await passo("assistente-d229", () => correrOsEmailsSemWhatsApp(), { enviados: 0, linhas: [] as string[] });',
    );
  });
});

describe("6. (b) a mensagem passa às atrasadas → segue por email", () => {
  const db = ler("src/lib/db.ts");
  it("ao ficar atrasada, fica marcada para o email", () => {
    expect(db).toContain("`UPDATE whatsappFila SET atrasadaEm = NOW(), emailAutoEm = NOW()");
  });
  it("as atrasadas de antes da d229 (sem marca) não seguem sozinhas — decide a equipa", () => {
    const fonte = ler("src/lib/email-sem-whatsapp-na-base.ts");
    expect(fonte).toContain("((enviadoEm IS NULL AND atrasadaEm IS NOT NULL) OR descartadaPorque LIKE ?)");
    expect(fonte).toMatch(/WHERE emailAutoEm IS NOT NULL/);
  });
});

describe("7. não sai duas vezes (o WhatsApp depois do email)", () => {
  const fonte = semComentarios(ler("src/lib/email-sem-whatsapp-na-base.ts"));
  const db = ler("src/lib/db.ts");
  it("antes de o email sair, a linha sai da fila do WhatsApp (enviadoEm e porEmailEm)", () => {
    expect(fonte).toContain("UPDATE whatsappFila SET porEmailEm = NOW(), enviadoEm = COALESCE(enviadoEm, NOW())");
    const i = fonte.indexOf("export async function enviarPorEmailDaFila(");
    const corpo = fonte.slice(i);
    expect(corpo.indexOf("await reservar(pool, doPedido)")).toBeGreaterThan(-1);
    expect(corpo.indexOf("await reservar(pool, doPedido)")).toBeLessThan(corpo.indexOf("await enviarOEmailAoCliente("));
  });
  it("a ponte só leva o que não saiu, e o «Enviar» das atrasadas recusa a que seguiu por email", () => {
    const i = db.indexOf("export async function filaWhatsAppParaAPonte(");
    expect(db.slice(i, i + 2500)).toContain("WHERE enviadoEm IS NULL AND atrasadaEm IS NULL");
    const j = db.indexOf("export async function soltarAtrasadaWhatsApp(");
    expect(db.slice(j, db.indexOf("\n}\n", j))).toContain("AND porEmailEm IS NULL");
  });
  it("as propostas que seguiram por email contam como chegadas (a Mesa e a d225 não as repetem)", () => {
    const l = (o: Partial<LinhaDaFilaDasPropostas>): LinhaDaFilaDasPropostas => ({
      id: 1,
      texto: LISTA_NOVA,
      saiu: true,
      descartada: true,
      porqueDescartada: "o número não está no WhatsApp (d225) — enviada por email (sem WhatsApp) (d229)",
      atrasada: false,
      haMinutos: 200,
      ...o,
    });
    expect(entregaDasPropostas([l({})], 731)).not.toBeNull();
    expect(entregaDasPropostas([l({ porEmail: true })], 731)).toBeNull();
    expect(oQueJuntar([l({ porEmail: true })], 731).algumaChegou).toBe(true);
  });
  it("o histórico do pedido diz «Enviado por email (sem WhatsApp)»", () => {
    expect(HISTORICO_POR_EMAIL).toBe("Enviado por email (sem WhatsApp)");
    expect(fonte).toContain("historico: `${HISTORICO_POR_EMAIL}:");
  });
});

describe("8. o botão das atrasadas (a lógica)", () => {
  it("só aparece com email no pedido, e o email vai em parte escondido", () => {
    expect(mostrarEnviarPorEmail({ pedidoId: 731, emailMascarado: mascararEmail("cliente@gmail.com") })).toBe(true);
    expect(mostrarEnviarPorEmail({ pedidoId: 731, emailMascarado: null })).toBe(false);
    expect(mostrarEnviarPorEmail({ pedidoId: null, emailMascarado: "c•••@gmail.com" })).toBe(false);
    expect(mascararEmail("cliente@gmail.com")).toBe("c•••@gmail.com");
  });
  it("as propostas do mesmo pedido vão juntas; um lembrete vai sozinho", () => {
    const todas = [
      { id: 1, pedidoId: 731, tipo: "propostas" as const },
      { id: 2, pedidoId: 731, tipo: "propostas" as const },
      { id: 3, pedidoId: 724, tipo: "lembrete" as const },
      { id: 4, pedidoId: 731, tipo: "lembrete" as const },
    ];
    expect(asQueSeguemJuntas(todas[1], todas).map((t) => t.id)).toEqual([1, 2]);
    expect(asQueSeguemJuntas(todas[2], todas).map((t) => t.id)).toEqual([3]);
  });
  it("o pedido de cada mensagem: o #N do texto se for desse número; senão o pedido vivo do número", () => {
    const pedidos: PedidoDoEmail[] = [
      { id: 731, status: "pending", email: "a@x.pt", chave: "900000001", contratado: false },
      { id: 700, status: "pending", email: "b@x.pt", chave: "900000002", contratado: false },
      { id: 650, status: "cancelled", email: "c@x.pt", chave: "900000002", contratado: false },
    ];
    expect(pedidoDaMensagem({ telefone: "351900000001", texto: LISTA_NOVA }, pedidos)?.id).toBe(731);
    // O #731 não é deste número: nunca o email de outra pessoa.
    expect(pedidoDaMensagem({ telefone: "351900000002", texto: LISTA_NOVA }, pedidos)?.id).toBe(700);
    expect(pedidoDaMensagem({ telefone: "351900000003", texto: "Olá" }, pedidos)).toBeNull();
  });
  it("a confirmação é o diálogo da página, não o confirm() do navegador", () => {
    const painel = ler("src/components/admin/AdminWhatsAppPanel.tsx");
    const i = painel.indexOf("const enviarPorEmail = async");
    expect(i).toBeGreaterThan(-1);
    const corpo = painel.slice(i, painel.indexOf("\n  };\n", i));
    expect(corpo).toContain("await perguntar({");
    expect(corpo).not.toMatch(/window\.confirm|\bconfirm\(/);
    expect(corpo).toContain('accao: "porEmail"');
    expect(painel).toContain("{m.emailMascarado && m.pedidoId != null && (");
  });
  it("a rota recebe «porEmail» com sessão da equipa", () => {
    const rota = ler("src/app/api/admin/whatsapp/route.ts");
    expect(rota).toContain('if (accao === "porEmail") {');
    expect(ler("src/app/api/admin/negociacoes/email-ao-cliente/route.ts")).toContain("await requireAdmin(req)");
  });
});

describe("9. a Mesa e o pedido sem telemóvel", () => {
  it("a linha: sem WhatsApp — segue por email, ou «ligar» sem email", () => {
    expect(linhaSemWhatsApp({ temTelemovel: true, semWhatsApp: false, temEmail: true })).toBeNull();
    expect(linhaSemWhatsApp({ temTelemovel: true, semWhatsApp: true, temEmail: true })).toBe(SEM_WHATSAPP_COM_EMAIL);
    expect(linhaSemWhatsApp({ temTelemovel: true, semWhatsApp: true, temEmail: false })).toBe(SEM_WHATSAPP_SEM_EMAIL);
    expect(linhaSemWhatsApp({ temTelemovel: false, semWhatsApp: false, temEmail: true })).toBe(SEM_WHATSAPP_COM_EMAIL);
  });
  it("(c) sem telemóvel e com email, as propostas já não ficam com uma pessoa (seguem por email)", () => {
    const p: PedidoParaOEnvio = {
      pedidoId: 1,
      parceiros: 1,
      primeiraEm: SEGUNDA_10H,
      segundaEm: null,
      aceitouEm: null,
      ultimaMudancaEm: SEGUNDA_10H,
      jaEnviado: false,
      ultimoEnvioEm: null,
      fechado: false,
      trabalhoClyon: false,
      valorUnico: false,
      melhorComIva: 100,
      temTelemovel: false,
    };
    expect(porqueFicaComUmaPessoa(p)).toBe("sem_telemovel");
    expect(porqueFicaComUmaPessoa({ ...p, temEmail: true })).toBeNull();
    const fonte = ler("src/lib/envio-das-propostas-ao-cliente-na-base.ts");
    expect(fonte).toContain("if (!c.envio.temTelemovel) return enviarAsPropostasPorEmail(pool, c, pedidoId, agora, esperar);");
  });
});

describe("d233 — o email não pede «responda com o número»", () => {
  const COM_PEDIDO = LISTA_ANTIGA + "\n\nQual quer escolher? Responda com o número ou o nome do parceiro.";
  it("a instrução sai e a ligação do pedido fica", () => {
    const e = montarOEmail({ pedidoId: 731, tipo: "propostas", mensagem: COM_PEDIDO, ligacao: "https://clyon.pt/pedido/tok" });
    expect(e.texto).not.toMatch(/responda com o n/i);
    expect(e.html).not.toMatch(/responda com o n/i);
    expect(e.texto).not.toMatch(/qual quer escolher/i);
    expect(e.texto).toContain("Empresa A");
    expect(e.texto).toContain("https://clyon.pt/pedido/tok");
    expect(e.html).toContain("Ver as propostas");
  });
  it("só tira a linha da instrução", () => {
    expect(semAInstrucaoDoNumero("Olá\n\n1️⃣ A\n\nResponda com o número.")).toBe("Olá\n\n1️⃣ A");
  });
});
