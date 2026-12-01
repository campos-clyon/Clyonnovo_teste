import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  balancoDasOrigens,
  codigoDaMensagem,
  codigoDoFormulario,
  codigoDoPedido,
  inicioDoPeriodo,
  juntarOrigem,
  O_QUE_E_SEM_CODIGO,
  origensDosContactos,
  type PedidoDoContacto,
  type Toque,
} from "./origens-dos-clientes";
import { chaveDoContacto } from "./origens-dos-clientes-na-base";

/*
 * «Os códigos que pusemos nas mensagens do WhatsApp estão a funcionar —
 * aparecem-me muitas vezes G7, G5 no fim da mensagem — e temos de os ler e
 * usar como dados.» — o dono, 01-12-2026 (d175).
 */
const OLA = "Olá! Gostava de pedir um orçamento à CLYON.";
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("o código de cada toque", () => {
  it("na mensagem do WhatsApp: o «(A1)» do fim, a frase pronta do anúncio, ou nada", () => {
    expect(codigoDaMensagem(`${OLA} (A1)`)).toBe("A1");
    expect(codigoDaMensagem(`${OLA} (G5)`)).toBe("G5");
    expect(codigoDaMensagem(`${OLA} (G7)`)).toBe("G7");
    expect(codigoDaMensagem("Olá! Encontrei-vos no Google e quero um orçamento.")).toBe("A0");
    expect(codigoDaMensagem("Boa tarde, preciso de levar um sofá")).toBeNull();
    // Um andar ou uma quantidade entre parênteses não é código.
    expect(codigoDaMensagem("Moro no 3º (esq)")).toBeNull();
  });

  it("no pedido: o código que ele guardou ganha; depois a visita; o simulador sem visita é Directo", () => {
    expect(codigoDoPedido({ codigoDeOrigem: "G7", origemPedido: "whatsapp" })).toBe("G7");
    expect(
      codigoDoPedido({
        origemDaVisita: { utm_source: "google.com", utm_medium: "organic", entrada: "/recolha-de-moveis-almada", quando: "x" },
        origemPedido: "simulador",
      }),
    ).toBe("G7");
    // O rawOrderJson devolve a visita como texto JSON quando lida com JSON_EXTRACT.
    expect(
      codigoDoPedido({
        origemDaVisita: JSON.stringify({ gclid: "abc", entrada: "/orcamento-recolha-lisboa", quando: "x" }),
        origemPedido: "simulador",
      }),
    ).toBe("A1");
    expect(codigoDoPedido({ origemDaVisita: { utm_source: "instagram.com", utm_medium: "referral", quando: "x" }, origemPedido: "simulador" })).toBe("I3");
    expect(codigoDoPedido({ origemPedido: "simulador" })).toBe("D3");
    expect(codigoDoPedido({ origemPedido: "formulario_contactos" })).toBe("D5");
    expect(codigoDoPedido({})).toBe("D3");
    expect(codigoDoPedido({ origemPedido: "whatsapp" })).toBeNull();
    expect(codigoDoPedido({ origemPedido: "backoffice" })).toBeNull();
    expect(codigoDoPedido({ origemPedido: "app_cliente" })).toBeNull();
    expect(codigoDoPedido({ codigoDeOrigem: "X9", origemPedido: "whatsapp" })).toBeNull();
  });

  it("no formulário: as UTM e o gclid, e a página onde foi preenchido", () => {
    expect(codigoDoFormulario({ pagePath: "/" })).toBe("D2");
    expect(codigoDoFormulario({ utmSource: "google", utmMedium: "cpc", pagePath: "/orcamento-recolha-lisboa" })).toBe("A1");
    expect(codigoDoFormulario({ utmSource: "google.com", utmMedium: "organic", pagePath: "/contactos" })).toBe("G5");
  });
});

describe("uma pessoa conta uma vez, no primeiro contacto", () => {
  const t = (iso: string) => new Date(iso);

  it("o toque mais antigo diz quando chegou; o primeiro código que trouxe fica com ela", () => {
    let o = juntarOrigem(null, { quando: t("2026-11-10T10:00:00Z"), codigo: null, porOnde: "whatsapp" });
    o = juntarOrigem(o, { quando: t("2026-11-10T10:05:00Z"), codigo: "G7", porOnde: "whatsapp" });
    o = juntarOrigem(o, { quando: t("2026-11-12T09:00:00Z"), codigo: "D3", porOnde: "pedido" });
    expect(o).toEqual({ primeiroEm: t("2026-11-10T10:00:00Z"), porOnde: "whatsapp", codigo: "G7", codigoEm: t("2026-11-10T10:05:00Z") });
    // Um toque mais antigo que chega depois (a leitura da base) passa à frente.
    o = juntarOrigem(o, { quando: t("2026-11-01T08:00:00Z"), codigo: "A1", porOnde: "formulario" });
    expect(o.primeiroEm).toEqual(t("2026-11-01T08:00:00Z"));
    expect(o.porOnde).toBe("formulario");
    expect(o.codigo).toBe("A1");
  });

  it("o que já estava guardado não se perde quando as mensagens se apagam", () => {
    const guardadas = new Map([["k1", { primeiroEm: t("2026-11-02T10:00:00Z"), porOnde: "whatsapp" as const, codigo: "G5", codigoEm: t("2026-11-02T10:00:00Z") }]]);
    const mapa = origensDosContactos([{ chave: "k1", quando: t("2026-12-20T10:00:00Z"), codigo: null, porOnde: "pedido" }], guardadas);
    expect(mapa.get("k1")?.codigo).toBe("G5");
    expect(mapa.get("k1")?.primeiroEm).toEqual(t("2026-11-02T10:00:00Z"));
  });
});

describe("o balanço — A1, G5, G7, sem código, à volta da meia-noite de Lisboa", () => {
  const t = (iso: string) => new Date(iso);
  const agora = t("2026-12-01T12:00:00Z");

  // 1/11 em Lisboa é UTC+0 (Inverno): a meia-noite de lá é 00:00 UTC.
  const toques: Toque[] = [
    // Antes da meia-noite de 31/10 para 1/11 — fica de fora do «desde 1/11».
    { chave: "antes", quando: t("2026-10-31T23:59:00Z"), codigo: "G7", porOnde: "whatsapp" },
    // Logo depois — conta.
    { chave: "g7", quando: t("2026-11-01T00:01:00Z"), codigo: "G7", porOnde: "whatsapp" },
    { chave: "g7", quando: t("2026-11-01T00:30:00Z"), codigo: null, porOnde: "pedido" },
    { chave: "g5", quando: t("2026-11-15T10:00:00Z"), codigo: "G5", porOnde: "whatsapp" },
    { chave: "a1", quando: t("2026-11-20T10:00:00Z"), codigo: "A1", porOnde: "whatsapp" },
    { chave: "mao", quando: t("2026-11-25T10:00:00Z"), codigo: null, porOnde: "whatsapp" },
    { chave: "tel", quando: t("2026-11-26T10:00:00Z"), codigo: null, porOnde: "pedido" },
  ];
  const pedidos: PedidoDoContacto[] = [
    { chave: "g7", criadoEm: t("2026-11-01T00:30:00Z"), servico: "recolha_moveis", aceite: true, pago: true },
    { chave: "a1", criadoEm: t("2026-11-20T11:00:00Z"), servico: "recolha_monos", aceite: true, pago: false },
    { chave: "tel", criadoEm: t("2026-11-26T10:00:00Z"), servico: "mudanca", aceite: false, pago: false },
  ];
  const contactos = origensDosContactos(toques);
  const b = balancoDasOrigens(contactos, pedidos, inicioDoPeriodo("desde-1-11", agora), agora);
  const canal = (c: string) => b.canais.find((x) => x.canal === c)!;

  it("cada pessoa uma vez, e a de 31/10 às 23:59 de Lisboa fica de fora", () => {
    expect(b.total).toEqual({ contactos: 5, comPedido: 3, aceites: 2, pagos: 1 });
    expect(canal("G").contactos).toBe(2);
    expect(canal("A").contactos).toBe(1);
    expect(canal("sem").contactos).toBe(2);
  });

  it("a % do orgânico Google em destaque, e o anúncio e os sem código ao lado", () => {
    expect(b.organicoGoogle).toBe(40);
    expect(b.anuncio).toBe(20);
    expect(b.semCodigo).toBe(40);
  });

  it("de cada canal, o que deu — e por página de entrada", () => {
    expect(canal("G")).toMatchObject({ comPedido: 1, aceites: 1, pagos: 1 });
    expect(canal("A")).toMatchObject({ comPedido: 1, aceites: 1, pagos: 0 });
    // Os mesmos contactos: a que deu um pago vem primeiro.
    expect(canal("G").paginas.map((p) => [p.numero, p.contactos, p.pagos])).toEqual([
      [7, 1, 1],
      [5, 1, 0],
    ]);
    expect(canal("A").paginas[0].nome).toMatch(/^Página do anúncio/);
    expect(b.paginasSemContactos).toContain("Página inicial");
    expect(b.paginasSemContactos).not.toContain("Contactos");
    expect(b.semCodigoPorOnde).toEqual({ whatsapp: 1, pedido: 1, formulario: 0 });
  });

  it("por serviço: o do primeiro pedido; sem pedido, «Sem pedido» no fim", () => {
    const nomes = b.servicos.map((s) => s.servico);
    expect(nomes[nomes.length - 1]).toBe("Sem pedido");
    expect(b.servicos.find((s) => s.servico === "recolha_moveis")).toMatchObject({ contactos: 1, pagos: 1, organicoGoogle: 100 });
  });

  it("7 dias no Verão: a meia-noite de Lisboa é às 23:00 UTC da véspera", () => {
    const agoraVerao = t("2026-10-20T10:00:00Z");
    const inicio = inicioDoPeriodo("7d", agoraVerao);
    expect(inicio.toISOString()).toBe("2026-10-12T23:00:00.000Z");
    const m = origensDosContactos([
      { chave: "depois", quando: t("2026-10-12T23:30:00Z"), codigo: "G2", porOnde: "whatsapp" },
      { chave: "antes", quando: t("2026-10-12T22:30:00Z"), codigo: "G2", porOnde: "whatsapp" },
    ]);
    expect(balancoDasOrigens(m, [], inicio, agoraVerao).total.contactos).toBe(1);
  });

  it("a linha do «sem código» diz o que conta como tal", () => {
    expect(O_QUE_E_SEM_CODIGO).toMatch(/à mão no WhatsApp/);
    expect(O_QUE_E_SEM_CODIGO).toMatch(/Maps/);
  });
});

describe("a origem fica guardada sem o número", () => {
  it("a chave é a mesma pessoa em qualquer formato, e não mostra os dígitos", () => {
    const a = chaveDoContacto("+351 912 345 678", "segredo-de-teste");
    expect(a).toBe(chaveDoContacto("912345678", "segredo-de-teste"));
    expect(a).not.toContain("912345678");
    expect(chaveDoContacto("912345678", "outro")).not.toBe(a);
    expect(chaveDoContacto("912345678", "")).toBeNull();
    expect(chaveDoContacto("1234", "segredo-de-teste")).toBeNull();
  });

  it("a tabela não tem coluna de telefone, e cada mensagem que entra regista a origem", () => {
    const base = ler("src/lib/origens-dos-clientes-na-base.ts");
    const tabela = base.slice(base.indexOf("CREATE TABLE IF NOT EXISTS origensDosContactos"), base.indexOf("ENGINE=InnoDB"));
    expect(tabela.length).toBeGreaterThan(50);
    expect(tabela).not.toMatch(/telefone|phone/i);
    // Nada se apaga nem se reescreve: sem DELETE, e o mais antigo ganha.
    expect(base).not.toMatch(/DELETE\s+FROM\s+origensDosContactos/i);
    expect(base).toContain("primeiroEm = LEAST(primeiroEm, VALUES(primeiroEm))");

    const db = ler("src/lib/db.ts");
    const registar = db.slice(db.indexOf("export async function registarMensagemWhatsApp("), db.indexOf("DELETE FROM whatsappMensagens WHERE criadoEm"));
    expect(registar).toMatch(/if \(direccao === "in"\) \{[\s\S]*registarOrigemDaMensagem\(digitos, texto\)/);
  });

  it("a rota só dá números a quem vê os Leads, e o bloco está na secção", () => {
    const rota = ler("src/app/api/admin/origens-dos-clientes/route.ts");
    expect(rota).toContain("await requireAdmin(req)");
    const legacy = ler("src/components/admin/LegacyAdminClient.tsx");
    const leads = legacy.slice(legacy.indexOf('{activeSection === "leads" && ('));
    expect(leads.indexOf("<OrigensDosClientes token={token} />")).toBeGreaterThan(0);
    expect(leads.indexOf("<OrigensDosClientes token={token} />")).toBeLessThan(leads.indexOf("Tabs leads / eventos"));
    // A paleta do backoffice, sem cores em hexadecimal.
    expect(ler("src/components/admin/OrigensDosClientes.tsx")).not.toMatch(/\[#[0-9A-Fa-f]{3,6}\]/);
  });

  it("a secção Leads tem selo: os formulários desde que se abriu", () => {
    const db = ler("src/lib/db.ts");
    const novidades = db.slice(db.indexOf("export async function contarNovidades("));
    expect(novidades).toContain('await um("leads", "SELECT COUNT(*) AS n FROM leads WHERE createdAt > ?", [desde.leads]);');
  });
});
