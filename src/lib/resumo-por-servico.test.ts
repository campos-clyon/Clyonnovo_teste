import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resumoPorServico, type LinhaDoResumo } from "./resumo-por-servico";

// Segunda 30/11/2026, 12:00 em Lisboa (UTC).
const AGORA = new Date("2026-11-30T12:00:00Z");

function linha(p: Partial<LinhaDoResumo>): LinhaDoResumo {
  return {
    id: 1,
    servico: "recolha_moveis",
    status: "novo",
    criadoEm: null,
    propostaEm: null,
    aceiteEm: null,
    fechadoEm: null,
    motivoDoFecho: null,
    feitoEm: null,
    confirmadoEm: null,
    pagoEm: null,
    contratadaEm: null,
    trabalhoEnviadoEm: null,
    clienteDisseQuePagouEm: null,
    valorComIva: null,
    deTeste: false,
    ...p,
  };
}

describe("resumo por serviço (d27)", () => {
  it("conta cada coluna pelo seu dia e agrupa por serviço", () => {
    const r = resumoPorServico(
      [
        linha({ id: 1, criadoEm: "2026-11-25 10:00:00", propostaEm: "2026-11-26 10:00:00", aceiteEm: "2026-11-27 10:00:00" }),
        linha({ id: 2, servico: "mudanca", criadoEm: "2026-11-20 10:00:00", feitoEm: "2026-11-28 10:00:00", pagoEm: "2026-11-29 10:00:00" }),
        linha({ id: 3, criadoEm: "2026-09-01 10:00:00" }),
      ],
      AGORA,
    );
    const m = r.servicos.find((s) => s.servico === "recolha_moveis")!;
    expect([m.pedidos, m.comProposta, m.aceites]).toEqual([1, 1, 1]);
    const d = r.servicos.find((s) => s.servico === "mudanca")!;
    expect([d.pedidos, d.feitos, d.pagos]).toEqual([1, 1, 1]);
    expect(r.total.pedidos).toBe(2);
  });

  it("corta acima de 500 € com IVA e devolve só o n.º do pedido", () => {
    const r = resumoPorServico(
      [linha({ id: 7, criadoEm: "2026-11-25 10:00:00", valorComIva: 500.01 }), linha({ id: 8, criadoEm: "2026-11-25 10:00:00", valorComIva: 500 })],
      AGORA,
    );
    expect(r.total.pedidos).toBe(1);
    expect(r.foraDoCorte).toEqual([7]);
  });

  it("cancelado fica cancelado: não conta como aceite nem feito, e separa «sem resposta»", () => {
    const r = resumoPorServico(
      [
        linha({ id: 1, status: "cancelado", aceiteEm: "2026-11-26 10:00:00", feitoEm: "2026-11-27 10:00:00", fechadoEm: "2026-11-28 10:00:00", motivoDoFecho: "preco" }),
        linha({ id: 2, status: "arquivado", fechadoEm: "2026-11-28 10:00:00", motivoDoFecho: "sem_resposta" }),
      ],
      AGORA,
    );
    expect(r.total).toMatchObject({ aceites: 0, feitos: 0, cancelados: 1, semResposta: 1 });
  });

  it("as semanas começam à segunda, em Lisboa, e as cinco contagens vão por marco", () => {
    const r = resumoPorServico(
      [linha({ contratadaEm: "2026-11-29 23:30:00", pagoEm: "2026-11-30 08:00:00", confirmadoEm: "2026-11-30 08:00:00" })],
      AGORA,
    );
    expect(r.semanas).toHaveLength(4);
    expect(r.semanas[0].inicio).toBe("2026-11-30");
    expect(r.semanas[0].pagos).toBe(1);
    expect(r.semanas[0].confirmados).toBe(1);
    expect(r.semanas[1].contratados).toBe(1);
  });

  it("ignora contas de teste", () => {
    expect(resumoPorServico([linha({ criadoEm: "2026-11-25 10:00:00", deTeste: true })], AGORA).total.pedidos).toBe(0);
  });

  it("a leitura é só leitura: nada de INSERT/UPDATE/DELETE", () => {
    const ler = (f: string) => readFileSync(join(__dirname, f), "utf8");
    const linhasDeCodigo = (ler("resumo-por-servico-na-base.ts") + "\n" + ler("../app/api/admin/resumo/por-servico/route.ts"))
      .split("\n")
      .filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l));
    const codigo = linhasDeCodigo.join("\n");
    expect(codigo).not.toMatch(/\b(INSERT|UPDATE|DELETE|ALTER|DROP)\b\s/i);
    expect(codigo).not.toMatch(/export async function (POST|PUT|PATCH|DELETE)/);
  });

  it("d59: um trabalho feito sem preço aceite registado conta como aceite (fecho pela equipa)", () => {
    const r = resumoPorServico(
      [
        linha({ id: 1, servico: "esvaziamento", status: "concluido", criadoEm: "2026-11-20 10:00:00", feitoEm: "2026-11-27 10:00:00", confirmadoEm: "2026-11-27 10:00:00" }),
        linha({ id: 2, servico: "esvaziamento", status: "concluido", criadoEm: "2026-11-20 10:00:00", feitoEm: "2026-11-28 10:00:00" }),
        linha({ id: 3, servico: "esvaziamento", status: "novo", criadoEm: "2026-11-20 10:00:00", contratadaEm: "2026-11-26 10:00:00" }),
        linha({ id: 4, servico: "esvaziamento", status: "novo", criadoEm: "2026-11-20 10:00:00" }),
      ],
      AGORA,
    );
    const e = r.servicos.find((s) => s.servico === "esvaziamento")!;
    expect([e.pedidos, e.aceites, e.feitos]).toEqual([4, 3, 2]);
  });

  it("d59: cancelado sem trabalho confirmado continua a não contar como aceite", () => {
    const r = resumoPorServico(
      [linha({ id: 1, status: "cancelado", criadoEm: "2026-11-20 10:00:00", feitoEm: "2026-11-27 10:00:00", motivoDoFecho: "preco", fechadoEm: "2026-11-28 10:00:00" })],
      AGORA,
    );
    expect(r.total.aceites).toBe(0);
  });
});
