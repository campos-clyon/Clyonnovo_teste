// relógio: datas explícitas em todas as chamadas — nada aqui lê o dia de hoje.
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { bloqueioDoPedido } from "../../app-pro/src/lib/pode-propor";
import { podeProporDoParceiro } from "./pronto-para-receber";
import { oQueMudou, type TrabalhoParaOsAvisos } from "./avisos-do-profissional";
import { SEPARADORES, validadeDaPropostaDe } from "../../app-cliente/src/lib/pedidos";
import { SEPARADOR_DOS_CANCELADOS, estaPropostaEValidaAte } from "./frases-do-pedido";

/**
 * As APPS das d41, d42 e d46 (CEO e dono, 02-12-2026): o ecrã do pedido da app
 * Pro lê `podePropor` do servidor; os avisos usam `ivaDaTaxa`; as datas da
 * fatura única são 16-12; a app de cliente diz a validade da proposta e o
 * separador «Cancelados e arquivados». Os ecrãs (React Native) lêem-se.
 */
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const ficheiros = (d: string): string[] =>
  readdirSync(join(process.cwd(), d)).flatMap((n) => {
    const c = `${d}/${n}`;
    return statSync(join(process.cwd(), c)).isDirectory() ? ficheiros(c) : /\.(ts|tsx)$/.test(n) ? [c] : [];
  });
const ID = "app-pro/src/app/trabalho/[id].tsx";

const base = { iban: "PT50000000000000000000000", ibanTitular: "Parceiro de teste", mbway: "", estado: "aprovado", aprovadoEm: "2026-10-01" };

describe("d41 — o ecrã do pedido da app Pro", () => {
  it("sem `podePropor` (site antigo) ou com `pode: true`, nada se impede", () => {
    expect(bloqueioDoPedido({})).toBeNull();
    expect(bloqueioDoPedido({ podePropor: null })).toBeNull();
    expect(bloqueioDoPedido({ podePropor: { pode: true, motivo: null, falta: [], atalho: null } })).toBeNull();
  });

  it("com `pode: false`: o motivo e o atalho do servidor, tal como vêm", () => {
    const impede = podeProporDoParceiro({ ...base, regimeIva: "", regimeIvaConfirmadoEm: null }, new Date("2026-12-16T00:00:01Z"));
    expect(impede.pode).toBe(false);
    const b = bloqueioDoPedido({ podePropor: impede });
    expect(b?.motivo).toBe(impede.motivo);
    expect(b?.atalho).toEqual({ rotulo: impede.atalho!.rotulo, destino: "/conta/faturacao" });
  });

  it("o atalho sem ecrã na app (`app: null`) não vira botão; sem motivo, há uma frase", () => {
    const b = bloqueioDoPedido({ podePropor: { pode: false, motivo: null, falta: ["iban"], atalho: { rotulo: "Dados para receber", caminho: "banco", app: null } } });
    expect(b?.atalho).toBeNull();
    expect(b?.motivo.length).toBeGreaterThan(10);
  });

  it("o ecrã mostra o impedimento no topo, antes do preço, e desliga Aceitar e Enviar proposta", () => {
    const f = ler(ID);
    expect(f).toContain("bloqueioDoPedido(t)");
    // o aviso vem antes do campo do preço
    expect(f.indexOf("<ImpedimentoDoPedido b={bloqueio} />")).toBeLessThan(f.indexOf('accessibilityLabel="Valor a propor, sem IVA"'));
    expect(f).toContain('titulo="Aceitar o trabalho" ocupado={aEnviar} desactivado={impedido}');
    expect(f).toContain("desactivado={impedido || faltaResponderAosMateriais(t.serviceType, materiais)}");
    expect(f).toContain("desactivado={impedido || valorProposto == null");
    expect(f).toContain("editable={!impedido}");
    const h = ler("app-pro/src/componentes/ConfirmarAHora.tsx");
    expect(h).toContain("desactivado={impedido}");
    expect(h).toContain("desactivado={impedido || numero == null}");
  });
});

describe("d42 — IVA da taxa e datas nas apps", () => {
  const confirmado = (extra: Partial<TrabalhoParaOsAvisos>): TrabalhoParaOsAvisos => ({
    negociacaoId: 1, pedidoId: 700, fase: "confirmado", recebeSeFechado: 100, noNovoModelo: true, aPassarAClyon: 12, clientePagou: null, ...extra,
  });
  const texto = (t: TrabalhoParaOsAvisos) => oQueMudou(new Map([[1, "a_executar"]]), [t], new Date("2026-12-17T10:00:00Z")).avisos[0]?.texto ?? "";

  it("o Trabalho da app leva `ivaDaTaxa` e os avisos dizem «só a taxa» quando o IVA é 0", () => {
    expect(ler("app-pro/src/lib/trabalhos.ts")).toMatch(/ivaDaTaxa\?: number \| null/);
    expect(texto(confirmado({ ivaDaTaxa: 0 }))).toContain("só a taxa");
    expect(texto(confirmado({ ivaDaTaxa: 0 }))).not.toContain("e o IVA dela");
    expect(texto(confirmado({ ivaDaTaxa: 2.76 }))).toContain("e o IVA dela");
  });

  it("as datas da fatura única na app Pro são 16-12 (nunca 15-12), e a chave interna não é tocada", () => {
    for (const f of ficheiros("app-pro/src")) expect(ler(f), f).not.toMatch(/\b15-12\b|\b14\/15-12/);
    expect(ler("src/lib/aviso-aos-profissionais.ts")).toContain("faturacao-15-12");
  });
});

describe("d46 — a app de cliente", () => {
  const pedido = (validade: string | null | undefined) => ({ pedido: { validadeDaProposta: validade }, negociacoes: [{ estado: "aberta" }] }) as never;
  it("o separador chama-se «Cancelados e arquivados», com o mesmo ?status=", () => {
    const s = SEPARADORES.find((x) => x.id === "cancelados");
    expect(s?.nome).toBe(SEPARADOR_DOS_CANCELADOS);
    expect(s?.nome).toBe("Cancelados e arquivados");
  });
  it("a validade da proposta é a frase do site, só com propostas por decidir", () => {
    const frase = estaPropostaEValidaAte("12/12/2026");
    expect(validadeDaPropostaDe(pedido(frase))).toBe(frase);
    expect(validadeDaPropostaDe(pedido(null))).toBeNull();
    expect(validadeDaPropostaDe(pedido(undefined))).toBeNull();
    expect(validadeDaPropostaDe({ pedido: { validadeDaProposta: frase }, negociacoes: [{ estado: "acordada" }] } as never)).toBeNull();
  });
  it("o ecrã do pedido mostra-a", () => {
    expect(ler("app-cliente/src/componentes/VistaDoPedido.tsx")).toContain("validadeDaPropostaDe(r)");
  });
});
