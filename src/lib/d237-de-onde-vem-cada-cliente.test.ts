import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { origemDaEntrada, origemQueFica, vemDoProprioSite, type OrigemDaVisita } from "./origem-da-visita";
import { codigoDeOrigem, eAnuncioSemGclid, letraDoCanal } from "./codigo-de-origem";
import {
  balancoDasOrigens,
  codigoDoPedido,
  juntarOrigem,
  NAO_DISSE,
  nomeDoDito,
  NOME_DO_CANAL,
  O_QUE_SAO_OS_CANAIS,
} from "./origens-dos-clientes";
import { canalDaOrigem, canalDoPedido } from "./canal-do-pedido";

// relógio: datas explícitas
const AGORA = new Date("2026-12-06T10:00:00Z");
const ler = (f: string) => readFileSync(join(__dirname, "..", "..", f), "utf8").replace(/\r\n/g, "\n");

/** A origem como o browser a manda a quem não deu o «Aceitar»: sem o gclid. */
function semConsentimento(o: OrigemDaVisita | null): OrigemDaVisita | null {
  if (!o) return null;
  const c = { ...o };
  delete c.gclid;
  return c;
}

describe("d237 — o clique no anúncio fica anúncio, com ou sem o «Aceitar»", () => {
  it("o gclid sozinho marca as UTM do anúncio, e sem ele continua a ser A", () => {
    const o = origemDaEntrada("?gclid=Cj0KCQ_teste", "https://www.google.com/", "/orcamento-recolha-lisboa", AGORA);
    expect(o).toMatchObject({ utm_source: "google", utm_medium: "cpc", gclid: "Cj0KCQ_teste" });
    expect(letraDoCanal(semConsentimento(o))).toBe("A");
    expect(codigoDeOrigem(semConsentimento(o), "/orcamento-recolha-lisboa")).toBe("A1");
  });

  it("o gbraid e o wbraid (iPhone, apps do Google) e o gad_source são anúncio — e não se guardam", () => {
    for (const q of ["?gbraid=0AAAAteste", "?wbraid=ClkKteste", "?gad_source=1"]) {
      const o = origemDaEntrada(q, "https://www.google.com/", "/recolha-de-moveis", AGORA)!;
      expect(letraDoCanal(o)).toBe("A");
      expect(JSON.stringify(o)).not.toMatch(/gbraid|wbraid|gad_source/);
    }
  });

  it("as UTM do anúncio, quando as há, ficam como vieram", () => {
    const o = origemDaEntrada("?utm_source=google&utm_medium=cpc&utm_campaign=recolhas&gclid=x1234567890", "", "/", AGORA);
    expect(o).toMatchObject({ utm_source: "google", utm_medium: "cpc", utm_campaign: "recolhas" });
  });

  it("a pesquisa orgânica não muda: o google.com sem clique de anúncio é G", () => {
    expect(letraDoCanal(origemDaEntrada("", "https://www.google.com/", "/", AGORA))).toBe("G");
  });
});

describe("d237 — o gclid levado de página em página não apaga a chegada", () => {
  const chegada: OrigemDaVisita = {
    utm_source: "google",
    utm_medium: "cpc",
    utm_campaign: "recolhas",
    entrada: "/orcamento-recolha-lisboa",
    referrer: "www.google.com",
    quando: "2026-12-06T09:00:00.000Z",
  };
  const passagem = origemDaEntrada("?gclid=Cj0passagem1", "https://clyon.pt/orcamento-recolha-lisboa", "/simulador", AGORA)!;

  it("vindo do próprio site, fica a da chegada (e junta-se-lhe o gclid)", () => {
    expect(vemDoProprioSite("https://clyon.pt/orcamento-recolha-lisboa")).toBe(true);
    expect(vemDoProprioSite("https://www.clyon.pt/")).toBe(true);
    expect(vemDoProprioSite("https://www.google.com/")).toBe(false);
    const fica = origemQueFica(chegada, passagem, true);
    expect(fica).toMatchObject({ entrada: "/orcamento-recolha-lisboa", utm_campaign: "recolhas", gclid: "Cj0passagem1" });
  });

  it("vindo de fora, uma campanha nova substitui a antiga como antes", () => {
    expect(origemQueFica(chegada, passagem, false)).toBe(passagem);
    expect(origemQueFica(null, passagem, true)).toBe(passagem);
  });

  it("o browser usa a regra ao guardar", () => {
    const fonte = ler("src/lib/origem-da-visita.ts");
    expect(fonte).toContain("origemQueFica(antiga, nova, vemDoProprioSite(document.referrer, nossoHost))");
    expect(fonte).toContain("if (!temCampanha && antiga) return;");
  });
});

describe("d237 — os pedidos já guardados relêem-se com a regra certa", () => {
  it("a origem com a entrada e sem UTM é um anúncio a quem se tirou o gclid", () => {
    const visita = { entrada: "/simulador", quando: "2026-11-28T10:00:00.000Z" };
    expect(eAnuncioSemGclid(visita)).toBe(true);
    expect(codigoDoPedido({ origemDaVisita: JSON.stringify(visita), origemPedido: "simulador" })).toBe("A3");
    expect(canalDaOrigem(visita)).toBe("Google Ads");
    // Sem nenhuma origem continua Directo: não se empurra para um canal.
    expect(codigoDoPedido({ origemPedido: "simulador" })).toBe("D3");
    expect(eAnuncioSemGclid({ utm_source: "google.com", utm_medium: "organic", entrada: "/", quando: "" })).toBe(false);
  });

  it("cada site que mandou, no canal dele", () => {
    const de = (utm_source: string, utm_medium = "referral") => letraDoCanal({ utm_source, utm_medium, entrada: "/", quando: "" });
    // Os motores de pesquisa são orgânico, não «outro site».
    expect(de("bing.com", "organic")).toBe("G");
    expect(de("duckduckgo.com", "organic")).toBe("G");
    expect(de("search.brave.com", "organic")).toBe("G");
    expect(de("ecosia.org", "organic")).toBe("G");
    expect(de("google.com", "organic")).toBe("G");
    expect(de("com.google.android.googlequicksearchbox", "organic")).toBe("G");
    // O email e o WhatsApp são quem já estava em contacto connosco.
    expect(de("com.google.android.gm", "organic")).toBe("D");
    expect(de("mail.google.com", "organic")).toBe("D");
    expect(de("l.wl.co")).toBe("D");
    expect(de("clyonnovo-teste.vercel.app")).toBe("D");
    // Os assistentes de IA são outro site, mesmo com «google» no nome.
    expect(de("chatgpt.com")).toBe("O");
    expect(de("gemini.google.com", "organic")).toBe("O");
    expect(de("perplexity.ai")).toBe("O");
    // As redes não mudam.
    expect(de("l.facebook.com")).toBe("F");
    expect(de("l.instagram.com")).toBe("I");
    expect(de("olx.pt")).toBe("O");
  });

  it("o mesmo toque relido troca o código guardado; um toque mais tardio não", () => {
    const guardada = {
      primeiroEm: new Date("2026-11-28T10:00:00Z"),
      porOnde: "pedido" as const,
      codigo: "D3",
      codigoEm: new Date("2026-11-28T10:00:00Z"),
    };
    const relido = juntarOrigem(guardada, { quando: new Date("2026-11-28T10:00:00.400Z"), codigo: "A3", porOnde: "pedido" });
    expect(relido.codigo).toBe("A3");
    const depois = juntarOrigem(guardada, { quando: new Date("2026-11-29T10:00:00Z"), codigo: "G7", porOnde: "whatsapp" });
    expect(depois.codigo).toBe("D3");
    const antes = juntarOrigem(guardada, { quando: new Date("2026-11-27T10:00:00Z"), codigo: "G7", porOnde: "whatsapp" });
    expect(antes.codigo).toBe("G7");
  });
});

describe("d237 — o código do WhatsApp também sem um «click»", () => {
  it("o botão do meio, o separador novo e o toque longo levam o código", () => {
    const fonte = ler("src/components/OrigemECliques.tsx");
    expect(fonte).toContain('const SEM_CLIQUE = ["pointerdown", "auxclick", "contextmenu"] as const;');
    expect(fonte).toContain("document.addEventListener(e, antesDeAbrir, { passive: true })");
  });
});

describe("d237 — o que o cliente disse à Vitória (d233), à parte do clique", () => {
  const AGORA2 = new Date("2026-12-06T12:00:00Z");
  const INICIO = new Date("2026-11-01T00:00:00Z");
  const contacto = (codigo: string | null) => ({
    primeiroEm: new Date("2026-12-01T10:00:00Z"),
    porOnde: "whatsapp" as const,
    codigo,
    codigoEm: codigo ? new Date("2026-12-01T10:00:00Z") : null,
  });
  const pedido = (chave: string, dito: string | null) => ({
    chave,
    criadoEm: new Date("2026-12-01T11:00:00Z"),
    servico: null,
    aceite: false,
    pago: false,
    dito,
  });

  it("o «sem código» divide-se pelo que disse, e quem não disse fica «Não disse»", () => {
    const contactos = new Map([
      ["a", contacto(null)],
      ["b", contacto(null)],
      ["c", contacto(null)],
      ["d", contacto("G7")],
    ]);
    const b = balancoDasOrigens(contactos, [pedido("a", "instagram"), pedido("b", "recomendacao"), pedido("d", "google")], INICIO, AGORA2);
    const sem = b.canais.find((c) => c.canal === "sem")!;
    expect(sem.contactos).toBe(3);
    expect(sem.paginas.map((p) => [p.nome, p.contactos]).sort()).toEqual(
      [
        [nomeDoDito("instagram"), 1],
        [nomeDoDito("recomendacao"), 1],
        [NAO_DISSE, 1],
      ].sort(),
    );
    // O dito nunca entra nos canais do clique: o G continua com 1 (o código), o I com 0.
    expect(b.canais.find((c) => c.canal === "G")!.contactos).toBe(1);
    expect(b.canais.find((c) => c.canal === "I")!.contactos).toBe(0);
    expect(nomeDoDito("instagram")).toMatch(/Dito pelo cliente/);
    expect(nomeDoDito("inventado")).toBe(NAO_DISSE);
  });

  it("o cartão do pedido mostra-o quando não há clique nem código", () => {
    const dito = JSON.stringify({ origemDita: { canal: "google", palavras: "pelo google", em: "2026-12-06T10:00:00Z" } });
    expect(canalDoPedido(dito)).toBe("Google (dito pelo cliente)");
    const comCodigo = JSON.stringify({ codigoDeOrigem: "A1", origemDita: { canal: "google", palavras: "x", em: "" } });
    expect(canalDoPedido(comCodigo)).toBe("Anúncio do Google");
  });

  it("a base lê o canal dito de cada pedido", () => {
    const fonte = ler("src/lib/origens-dos-clientes-na-base.ts");
    expect(fonte).toContain("'$.origemDita.canal'");
    expect(fonte).toContain("dito: p.dito");
  });
});

describe("d237 — o ecrã diz o que é cada canal", () => {
  it("o orgânico é a pesquisa toda, e o «Outro site» explica-se", () => {
    expect(NOME_DO_CANAL.G).toMatch(/Orgânico/);
    expect(O_QUE_SAO_OS_CANAIS).toMatch(/ChatGPT/);
    expect(O_QUE_SAO_OS_CANAIS).toMatch(/Bing/);
    expect(ler("src/components/admin/OrigensDosClientes.tsx")).toContain("{O_QUE_SAO_OS_CANAIS}");
  });
});
