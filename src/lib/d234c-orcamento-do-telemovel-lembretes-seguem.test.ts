import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  aEntregaTravaOAutomatico,
  entregaSoPorEscrever,
  eOrcamentoAMao,
  oAutomaticoPodeSair,
  PARADO_COM_UMA_PESSOA,
  ultimaNossa,
} from "./conversa-numa-pessoa";
import { MOTIVO_DA_RESPOSTA_A_MAO } from "./prazo-da-volta-a-vitoria";
import { MOTIVO_DA_PAUSA } from "./sinais-da-equipa";
import { guardaOMotivoDeAntes } from "./volta-a-vitoria";
import { agendaDoCiclo, validadeDoPedidoNaMesa } from "./validade-do-orcamento";
import { comORelogioEm } from "./relogio-dos-testes";

/*
 * d234c (06-12-2026, dono: «Não, lembretes seguem»). A d234b travou tudo o que
 * é automático com a conversa numa pessoa — também quando a equipa só mandou
 * um orçamento pelo telemóvel (a ponte marca a conversa ao ver uma mensagem
 * nossa que não é da Vitória). Nesse caso os lembretes seguem; com a entrega a
 * sério (a Vitória passou-a, ou alguém a assumiu), continuam parados.
 */
const SEGUNDA_10H = new Date("2026-12-07T10:00:00Z");
comORelogioEm(SEGUNDA_10H);

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

describe("o orçamento mandado do telemóvel não trava os lembretes", () => {
  it("a resposta à mão e o «*» solto (a pausa) são entregas de quem só escreveu: o automático sai", () => {
    for (const motivo of [MOTIVO_DA_RESPOSTA_A_MAO, MOTIVO_DA_PAUSA]) {
      expect(entregaSoPorEscrever({ motivo, quem: "pessoa" })).toBe(true);
      expect(aEntregaTravaOAutomatico({ motivo, quem: "pessoa" })).toBe(false);
      expect(oAutomaticoPodeSair(aEntregaTravaOAutomatico({ motivo, quem: "pessoa" }))).toBe(true);
    }
    // As antigas, sem quem, lêem-se pelo motivo.
    expect(aEntregaTravaOAutomatico({ motivo: MOTIVO_DA_PAUSA, quem: null })).toBe(false);
    expect(aEntregaTravaOAutomatico(null)).toBe(false);
  });

  it("a Vitória passou a conversa à equipa (pediu uma pessoa, desistiu, queixa): nada automático sai", () => {
    for (const motivo of ["Pediu para falar com uma pessoa", "Disse que já contratou outra empresa", "Queixa", null]) {
      expect(aEntregaTravaOAutomatico({ motivo, quem: "vitoria" })).toBe(true);
    }
    // Mesmo que o motivo fosse igual ao de uma resposta à mão, quem a fez foi a Vitória.
    expect(aEntregaTravaOAutomatico({ motivo: MOTIVO_DA_PAUSA, quem: "vitoria" })).toBe(true);
  });

  it("o «Assumir» do backoffice e as outras razões de uma pessoa travam", () => {
    expect(aEntregaTravaOAutomatico({ motivo: "Pelo backoffice", quem: "pessoa" })).toBe(true);
    expect(aEntregaTravaOAutomatico({ motivo: "Fecho desfeito - fale com o cliente", quem: "pessoa" })).toBe(true);
  });

  it("as antigas sem motivo: só um orçamento mandado à mão como última palavra nossa as solta", () => {
    const fio = (texto: string) => [
      { direccao: "in", texto: "Bom dia" },
      { direccao: "out", texto },
      { direccao: "in", texto: "Obrigado" },
    ];
    const orcamento = "[à mão] Bom dia, o valor da recolha fica em 120 € com IVA incluído.";
    expect(eOrcamentoAMao(orcamento)).toBe(true);
    expect(eOrcamentoAMao("[à mão] Já vejo e digo-lhe")).toBe(false);
    expect(eOrcamentoAMao("Fica em 120 €")).toBe(false); // não foi à mão
    expect(ultimaNossa(fio(orcamento))).toBe(orcamento);
    expect(aEntregaTravaOAutomatico({ motivo: null, quem: null, ultimaNossa: ultimaNossa(fio(orcamento)) })).toBe(false);
    expect(aEntregaTravaOAutomatico({ motivo: null, quem: null, ultimaNossa: "[à mão] Já vejo e digo-lhe" })).toBe(true);
    expect(aEntregaTravaOAutomatico({ motivo: "", quem: null, ultimaNossa: null })).toBe(true);
  });

  it("um «*» da equipa por cima de uma entrega a sério não a troca pela pausa", () => {
    const pausa = { motivo: MOTIVO_DA_PAUSA, quem: "pessoa" as const };
    expect(guardaOMotivoDeAntes({ motivo: "Pediu para falar com uma pessoa", quem: "vitoria", emVigor: true }, pausa)).toBe(true);
    expect(guardaOMotivoDeAntes({ motivo: "Pelo backoffice", quem: "pessoa", emVigor: true }, pausa)).toBe(true);
    // Por cima de outra pausa, de uma resposta à mão, ou de uma que já não vale: escreve-se.
    expect(guardaOMotivoDeAntes({ motivo: MOTIVO_DA_PAUSA, quem: "pessoa", emVigor: true }, pausa)).toBe(false);
    expect(guardaOMotivoDeAntes({ motivo: MOTIVO_DA_RESPOSTA_A_MAO, quem: "pessoa", emVigor: true }, pausa)).toBe(false);
    expect(guardaOMotivoDeAntes({ motivo: "Pediu para falar com uma pessoa", quem: "vitoria", emVigor: false }, pausa)).toBe(false);
  });
});

describe("a Mesa: sem datas de lembretes que não vão sair", () => {
  const ciclo = () => ({
    desde: new Date("2026-12-04T15:00:00Z"),
    lembrete1Em: new Date("2026-12-05T10:00:00Z"),
    lembrete2Em: null,
    ultimoAvisoEm: null,
    fechadoEm: null,
    paradoEm: null,
  });

  it("com a conversa com uma pessoa a sério: «parado: conversa com uma pessoa», só o que já saiu", () => {
    const r = validadeDoPedidoNaMesa(ciclo(), null, true, SEGUNDA_10H, { tres: true }, { comUmaPessoa: true });
    expect(r.linha).toContain(PARADO_COM_UMA_PESSOA);
    expect(r.linha).toContain("lembrete 1 enviado a 05/12");
    expect(r.linha).not.toMatch(/último aviso a|lembrete 2 a|fecha a/);
    // O «Lembrar agora» de uma pessoa continua.
    expect(r.lembrar).not.toBeNull();
    expect(agendaDoCiclo({ ...ciclo(), comUmaPessoa: true }, SEGUNDA_10H)).toEqual([]);
  });

  it("sem a entrega a sério (o orçamento do telemóvel), as datas continuam", () => {
    const r = validadeDoPedidoNaMesa(ciclo(), null, true, SEGUNDA_10H, { tres: true });
    expect(r.linha).not.toContain(PARADO_COM_UMA_PESSOA);
    expect(r.linha).toMatch(/fecha a/);
    expect(agendaDoCiclo(ciclo(), SEGUNDA_10H).length).toBeGreaterThan(0);
  });
});

describe("as rotinas lêem a entrega pela mesma regra", () => {
  it("a base: a entrega em vigor, o motivo e quem; na dúvida, trava", () => {
    const s = semComentarios(ler("src/lib/conversa-numa-pessoa-na-base.ts"));
    expect(s).toContain("aEntregaTravaOAutomatico({ motivo, quem: vigor.quem, ultimaNossa: ultimaNossa(fio) })");
    expect(s).toContain("return true;");
  });

  it("validade, seguimento e propostas usam conversaTravaOAutomatico", () => {
    const v = semComentarios(ler("src/lib/validade-do-orcamento-na-base.ts"));
    expect(v).toContain("conversaTravaOAutomatico(telefone).catch(() => true)");
    expect(v).toContain("comUmaPessoa: comUmaPessoa.get(p.id) === true");
    expect(v).toContain("porque: PARADO_COM_UMA_PESSOA");
    const s = semComentarios(ler("src/lib/seguimento-do-cliente-na-base.ts"));
    expect(s.split("conversaTravaOAutomatico(").length - 1).toBeGreaterThanOrEqual(2);
    expect(s).not.toContain("numeroInterrompidoWhatsApp(String(");
    const p = semComentarios(ler("src/lib/envio-das-propostas-ao-cliente-na-base.ts"));
    expect(p).toContain("const prende = interrompido ? await conversaTravaOAutomatico(telefone).catch(() => true) : false;");
  });
});
