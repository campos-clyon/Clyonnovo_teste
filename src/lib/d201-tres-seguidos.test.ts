import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  agendaDoCiclo,
  aUltimaSaidaE,
  datasDoCiclo,
  inicioDaEscuta,
  jaFalouHoje,
  linhaDaMesa,
  proximoPasso,
  textoDoLembrete2,
  type CicloDoOrcamento,
} from "./validade-do-orcamento";
import { podeRetomar } from "./validade-do-orcamento-na-base";

const ler = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8").replace(/\r\n/g, "\n");
// 10h de Lisboa (inverno: UTC+0) de um dia.
const as10 = (dia: string) => new Date(`${dia}T10:00:00Z`);
const TRES = { tres: true };

describe("d201 — três mensagens em três dias seguidos, depois o arquivo", () => {
  const c: CicloDoOrcamento = { desde: new Date("2026-12-01T12:00:00Z") }; // terça-feira

  it("D+1, D+2, D+3 e o fecho no D+4 às 18h", () => {
    const d = datasDoCiclo(c, TRES);
    expect(d.diaDoLembrete).toBe("2026-12-02");
    expect(d.diaDoLembrete2).toBe("2026-12-03");
    expect(d.diaDoUltimoAviso).toBe("2026-12-04");
    expect(d.fecho.toISOString()).toBe("2026-12-05T18:00:00.000Z");
    // Sem a regra, a d62 de sempre (sem o 2.º).
    expect(datasDoCiclo(c).diaDoLembrete2).toBeNull();
  });

  it("um passo por dia, pela ordem, e o fecho só depois do último", () => {
    expect(proximoPasso(c, as10("2026-12-02"), TRES)).toBe("lembrete1");
    const c1 = { ...c, lembrete1Em: as10("2026-12-02") };
    expect(proximoPasso(c1, new Date("2026-12-02T15:00:00Z"), TRES)).toBeNull();
    expect(proximoPasso(c1, as10("2026-12-03"), TRES)).toBe("lembrete2");
    const c2 = { ...c1, lembrete2Em: as10("2026-12-03") };
    expect(proximoPasso(c2, as10("2026-12-04"), TRES)).toBe("ultimo_aviso");
    const c3 = { ...c2, ultimoAvisoEm: as10("2026-12-04") };
    expect(proximoPasso(c3, new Date("2026-12-05T17:00:00Z"), TRES)).toBeNull();
    expect(proximoPasso(c3, new Date("2026-12-05T18:30:00Z"), TRES)).toBe("fechar");
    expect(jaFalouHoje([c2], as10("2026-12-03"))).toBe(true);
  });

  it("quem já ia no 1.º continua no 2.º; quem já teve o último aviso não volta atrás", () => {
    const velho = { desde: new Date("2026-11-29T12:00:00Z"), lembrete1Em: as10("2026-11-30") };
    expect(proximoPasso(velho, as10("2026-12-03"), TRES)).toBe("lembrete2");
    const noFim = { ...velho, ultimoAvisoEm: as10("2026-12-02") };
    expect(datasDoCiclo(noFim, TRES).diaDoLembrete2).toBeNull();
    expect(proximoPasso(noFim, new Date("2026-12-03T18:30:00Z"), TRES)).toBe("fechar");
  });

  it("a agenda do ensaio: um passo por dia, nunca ao domingo, nunca antes de hoje", () => {
    // Um orçamento de 29/11 sem nenhum lembrete, visto a quinta 03/12 às 10h.
    const a = agendaDoCiclo({ desde: new Date("2026-11-29T12:00:00Z") }, as10("2026-12-03"));
    expect(a).toEqual([
      { passo: "lembrete1", dia: "2026-12-03" },
      { passo: "lembrete2", dia: "2026-12-04" },
      { passo: "ultimo_aviso", dia: "2026-12-05" },
      // 06/12 é domingo: o fecho passa para segunda.
      { passo: "fechar", dia: "2026-12-07" },
    ]);
    // Depois das 20h, nada sai hoje.
    expect(agendaDoCiclo({ desde: new Date("2026-11-29T12:00:00Z") }, new Date("2026-12-03T21:00:00Z"))[0].dia).toBe("2026-12-04");
    // Um ciclo parado ou fechado não tem agenda.
    expect(agendaDoCiclo({ desde: new Date("2026-11-29T12:00:00Z"), paradoEm: as10("2026-11-30") }, as10("2026-12-03"))).toEqual([]);
  });

  it("o retomar: só depois de o cliente escrever e nós lhe respondermos; nada se repete; fala no dia seguinte", () => {
    const parado = { paradoEm: as10("2026-11-30"), paradoPorque: "o cliente respondeu", fechadoEm: null, ultimoAvisoEm: null };
    const base = { ultimaDoClienteEm: as10("2026-11-30"), seguimentoACorrer: false };
    expect(podeRetomar(parado, { ...base, ultimaNossaEm: new Date("2026-11-30T11:00:00Z") })).toBe(true);
    // A última é dele: é connosco.
    expect(podeRetomar(parado, { ...base, ultimaNossaEm: new Date("2026-11-30T09:00:00Z") })).toBe(false);
    // Com o seguimento a correr, é ele que fala.
    expect(podeRetomar(parado, { ...base, seguimentoACorrer: true, ultimaNossaEm: new Date("2026-11-30T11:00:00Z") })).toBe(false);
    // Uma decisão («1», cancelar) não retoma; o último aviso já saiu, também não.
    expect(podeRetomar({ ...parado, paradoPorque: "o cliente avançou («1»)" }, { ...base, ultimaNossaEm: new Date("2026-11-30T11:00:00Z") })).toBe(false);
    expect(podeRetomar({ ...parado, ultimoAvisoEm: as10("2026-11-29") }, { ...base, ultimaNossaEm: new Date("2026-11-30T11:00:00Z") })).toBe(false);

    const retomado: CicloDoOrcamento = { desde: new Date("2026-11-29T12:00:00Z"), lembrete1Em: as10("2026-11-30"), retomadoEm: new Date("2026-12-03T09:30:00Z") };
    expect(inicioDaEscuta(retomado).toISOString()).toBe("2026-12-03T09:30:00.000Z");
    expect(proximoPasso(retomado, as10("2026-12-03"), TRES)).toBeNull();
    expect(proximoPasso(retomado, as10("2026-12-04"), TRES)).toBe("lembrete2");
    expect(linhaDaMesa(retomado, true, TRES)).toContain("retomado a 03/12");
  });

  it("o 2.º lembrete: mais prioridade, as três opções (o «1/2/3» lê-se), sem promessas que não se fazem", () => {
    const t = textoDoLembrete2({ pedidoId: 701, nome: "ana", servico: "recolha de monos", semIva: 100, total: 123, parceiro: "Rui", validaAte: "2026-12-04" });
    expect(t).toContain("#701");
    // d238: sem anunciar o «último»; uma dica útil e as propostas «quando lhe der jeito».
    expect(t).toContain("Quando lhe der jeito, as propostas do pedido #701 (recolha de monos) estão aqui.");
    expect(t).not.toMatch(/último/);
    expect(t).toContain("O parceiro Rui faz por");
    expect(aUltimaSaidaE(t, 701)).toBe("lembrete");
    expect(t).not.toMatch(/próprio dia|assistente online|virtual/i);
  });
});

describe("d201 — todos os pedidos à espera do cliente entram", () => {
  const base = ler("./validade-do-orcamento-na-base.ts");

  it("o cliente com email e propostas entra sem o orçamento pela CLYON (conta da 1.ª proposta)", () => {
    expect(base).toMatch(/o\.propostaEnviadaEm IS NOT NULL\s*OR \(COALESCE\(TRIM\(o\.contactEmail\), ''\) <> ''/);
    expect(base).toMatch(/if \(doCliente && !p\.enviadoPelaClyon\)/);
  });

  it("uma proposta que chegou depois do orçamento só tira da contagem quando é a CLYON que responde (#670, #702)", () => {
    expect(base).toMatch(/if \(depois && !doCliente\) return null;/);
  });

  it("a regra lê-se de um interruptor, com o ensaio só de leitura", () => {
    expect(base).toMatch(/export const CHAVE_DA_REGRA_D201 = "validade_tres_seguidos_d201";/);
    const ensaio = base.slice(base.indexOf("export async function ensaioDosTresSeguidos"));
    expect(ensaio).not.toMatch(/\b(INSERT|UPDATE|DELETE)\b|cicloEmDia\(|appendOrderHistory|enviar/);
    expect(ler("../app/api/admin/validade-dos-orcamentos/route.ts")).toMatch(/searchParams\.get\("ensaio"\) === "d201"/);
  });
});
