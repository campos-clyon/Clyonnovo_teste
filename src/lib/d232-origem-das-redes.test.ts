import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  CODIGO_DO_FACEBOOK,
  CODIGO_DO_INSTAGRAM,
  LINKS_DAS_REDES,
  PERSONAS,
  codigoDeOrigem,
  comCodigoDeOrigem,
  lerCodigoDeOrigem,
  linkDoSiteParaAsRedes,
  mensagemProntaDasRedes,
  origemDaConversa,
  personaDaCampanha,
  personaDoCodigo,
  separarCodigoDeOrigem,
} from "./codigo-de-origem";
import { canalCurtoDoPedido, canalDoCodigo, canalDoPedido } from "./canal-do-pedido";
import { balancoDasOrigens, codigoDoPedido, codigoValido, nomeDaPagina, type OrigemDoContacto } from "./origens-dos-clientes";
import { origemDaEntrada } from "./origem-da-visita";
import { WHATSAPP_DA_CLYON } from "./telefone-da-clyon";

/*
 * d232 — 06-12-2026 (o CEO e o dono). As redes sociais
 * passam a ter código próprio: «(I0)» do Instagram e «(F0)» do Facebook, com
 * um dígito de persona opcional — «(I0.1)» sofá novo, «(I0.2)» mudança de
 * Janeiro, «(I0.3)» casa do familiar, «(I0.4)» senhorio ou AL. No site, a
 * campanha das UTM («sofa-dez26») dá a persona ao botão do WhatsApp.
 */
const agora = "2026-12-06T12:00:00.000Z";
const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8");

describe("d232) os códigos das redes sociais", () => {
  it("as quatro personas, pela ordem combinada", () => {
    expect(Object.keys(PERSONAS).map(Number)).toEqual([1, 2, 3, 4]);
    expect(PERSONAS[1]).toMatch(/sofá/i);
    expect(PERSONAS[2]).toMatch(/mudança/i);
    expect(PERSONAS[3]).toMatch(/familiar/i);
    expect(PERSONAS[4]).toMatch(/senhorio|alojamento/i);
  });

  it("a mensagem pronta de cada rede acaba no código dela, com ou sem persona", () => {
    expect(CODIGO_DO_INSTAGRAM).toBe("I0");
    expect(CODIGO_DO_FACEBOOK).toBe("F0");
    expect(mensagemProntaDasRedes("instagram")).toMatch(/Instagram.*\(I0\)$/);
    expect(mensagemProntaDasRedes("facebook")).toMatch(/Facebook.*\(F0\)$/);
    expect(mensagemProntaDasRedes("instagram", 2)).toMatch(/\(I0\.2\)$/);
    // Curta, e sem prometer nada que a CLYON não faça.
    for (const m of [mensagemProntaDasRedes("instagram"), mensagemProntaDasRedes("facebook", 4)]) {
      expect(m.length).toBeLessThanOrEqual(90);
      expect(m).not.toMatch(/próprio dia|hoje|grátis|contentor|big ?bag/i);
    }
  });

  it("os links prontos: wa.me do número da CLYON e o site com as UTM", () => {
    expect(LINKS_DAS_REDES.whatsappInstagram.startsWith(`${WHATSAPP_DA_CLYON}?text=`)).toBe(true);
    expect(new URL(LINKS_DAS_REDES.whatsappInstagram).searchParams.get("text")).toBe(mensagemProntaDasRedes("instagram"));
    expect(new URL(LINKS_DAS_REDES.whatsappFacebook).searchParams.get("text")).toMatch(/\(F0\)$/);
    expect(new URL(LINKS_DAS_REDES.whatsappInstagramPorPersona[3]).searchParams.get("text")).toMatch(/\(I0\.3\)$/);
    expect(new URL(LINKS_DAS_REDES.whatsappFacebookPorPersona[1]).searchParams.get("text")).toMatch(/\(F0\.1\)$/);

    const bio = new URL(LINKS_DAS_REDES.siteBioInstagram);
    expect(bio.origin + bio.pathname).toBe("https://clyon.pt/simulador");
    expect(bio.searchParams.get("utm_source")).toBe("instagram");
    expect(bio.searchParams.get("utm_medium")).toBe("social");
    expect(new URL(LINKS_DAS_REDES.siteBotaoFacebook).searchParams.get("utm_source")).toBe("facebook");

    const post = new URL(linkDoSiteParaAsRedes({ rede: "instagram", persona: 1, mes: "dez26", data: "2026-12-09" }));
    expect(post.searchParams.get("utm_campaign")).toBe("sofa-dez26");
    expect(post.searchParams.get("utm_content")).toBe("2026-12-09");
  });

  it("separa e lê o código com persona — a Vitória lê só o que a pessoa escreveu", () => {
    const { texto, codigo } = separarCodigoDeOrigem(mensagemProntaDasRedes("instagram", 2));
    expect(codigo).toBe("I0.2");
    expect(texto).not.toMatch(/\(/);
    expect(separarCodigoDeOrigem("Olá (F0)").codigo).toBe("F0");
    expect(separarCodigoDeOrigem("Olá (A1)").codigo).toBe("A1");
    expect(comCodigoDeOrigem("Olá (I0.1)", "G3")).toBe("Olá (G3)");
    expect(origemDaConversa([{ direccao: "in", texto: mensagemProntaDasRedes("facebook", 4) }])).toBe("F0.4");

    expect(lerCodigoDeOrigem("I0")).toMatch(/^Instagram · Ligação da conta/);
    expect(lerCodigoDeOrigem("F0.3")).toMatch(/^Facebook · Ligação da conta.*Casa do familiar/);
    expect(lerCodigoDeOrigem("I3.1")).toMatch(/^Instagram · Simulador · Sofá novo/);
    expect(lerCodigoDeOrigem("A0")).toMatch(/Google Ads/);
    expect(personaDoCodigo("I0.2")).toBe(2);
    expect(personaDoCodigo("I0")).toBeNull();
  });

  it("no site, a campanha das UTM dá a persona ao código do botão (só nas redes)", () => {
    const entrada = origemDaEntrada("?utm_source=instagram&utm_medium=social&utm_campaign=sofa-dez26&utm_content=2026-12-09", "", "/simulador", new Date(agora))!;
    expect(entrada.utm_campaign).toBe("sofa-dez26");
    expect(entrada.utm_content).toBe("2026-12-09");
    expect(codigoDeOrigem(entrada, "/simulador")).toBe("I3.1");
    expect(codigoDeOrigem({ utm_source: "facebook", utm_medium: "social", utm_campaign: "mudanca-jan27", quando: agora }, "/")).toBe("F2.2");
    expect(codigoDeOrigem({ utm_source: "facebook", utm_medium: "social", utm_campaign: "bio", quando: agora }, "/")).toBe("F2");
    // O anúncio do Google não leva persona, mesmo com uma campanha parecida.
    expect(codigoDeOrigem({ utm_source: "google", utm_medium: "cpc", utm_campaign: "sofa-dez26", quando: agora }, "/")).toBe("A2");
    expect(personaDaCampanha("familiar-dez26")).toBe(3);
    expect(personaDaCampanha("senhorio-jan27")).toBe(4);
    expect(personaDaCampanha("empresas-jan27")).toBe(4);
    expect(personaDaCampanha("recolhas-lisboa")).toBeNull();
  });

  it("o pedido do simulador guarda a campanha e lê-se como Instagram (com a persona)", () => {
    const visita = { utm_source: "instagram", utm_medium: "social", utm_campaign: "sofa-dez26", entrada: "/simulador", quando: agora };
    expect(codigoDoPedido({ origemDaVisita: visita, origemPedido: "simulador" })).toBe("I3.1");
    expect(canalDoPedido(JSON.stringify({ origemDaVisita: visita }))).toBe("instagram · social · sofa-dez26");
    expect(canalCurtoDoPedido({ origemDaVisita: visita })).toBe("Instagram");
    expect(canalCurtoDoPedido({ origemDaVisita: { utm_source: "l.facebook.com", utm_medium: "referral" } })).toBe("Facebook");
    expect(canalCurtoDoPedido({ codigoDeOrigem: "F0.2" })).toBe("Facebook");
    expect(canalDoCodigo("I0.1")).toBe("Instagram");
    expect(codigoValido("I0.4")).toBe("I0.4");
    expect(codigoValido("I0.")).toBeNull();
  });

  it("«De onde vêm os clientes»: Instagram e Facebook separados, e a persona por baixo", () => {
    const d = new Date(agora);
    const contactos = new Map<string, OrigemDoContacto>([
      ["a", { primeiroEm: d, porOnde: "whatsapp", codigo: "I0.1", codigoEm: d }],
      ["b", { primeiroEm: d, porOnde: "whatsapp", codigo: "I0.1", codigoEm: d }],
      ["c", { primeiroEm: d, porOnde: "whatsapp", codigo: "I0", codigoEm: d }],
      ["e", { primeiroEm: d, porOnde: "whatsapp", codigo: "F0.3", codigoEm: d }],
      ["f", { primeiroEm: d, porOnde: "pedido", codigo: "G6", codigoEm: d }],
    ]);
    const b = balancoDasOrigens(contactos, [], new Date("2026-12-01T00:00:00Z"), new Date("2026-12-07T00:00:00Z"));
    const ig = b.canais.find((c) => c.canal === "I")!;
    const fb = b.canais.find((c) => c.canal === "F")!;
    expect(ig.contactos).toBe(3);
    expect(fb.contactos).toBe(1);
    expect(ig.personas).toEqual([expect.objectContaining({ persona: 1, contactos: 2, nome: PERSONAS[1] })]);
    expect(fb.personas[0]).toMatchObject({ persona: 3, contactos: 1 });
    expect(ig.paginas[0].nome).toBe(nomeDaPagina("I0"));
    expect(b.canais.find((c) => c.canal === "G")!.personas).toEqual([]);
  });

  it("a base aceita o código com persona (coluna larga e filtro com o ponto)", () => {
    const base = ler("src/lib/origens-dos-clientes-na-base.ts");
    expect(base).toContain("codigo     VARCHAR(8)  NULL");
    expect(base).toContain("MODIFY codigo VARCHAR(8) NULL");
    expect(base).toContain("[(][AGFIOD][0-9]([.][0-9])?[)]");
    expect(ler("src/components/admin/OrigensDosClientes.tsx")).toContain("c.personas ?? []");
  });

  it("não mexe na Vitória (o I&D está lá, d230)", () => {
    const codigo = ler("src/lib/codigo-de-origem.ts");
    expect(codigo).not.toMatch(/vitoria-agente|avaliacao-pelo-whatsapp/);
  });
});
