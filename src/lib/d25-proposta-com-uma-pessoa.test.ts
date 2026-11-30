import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { correrOsAvisosDaEquipa, type AvisoAEquipa, type DependenciasDosAvisos } from "./avisos-a-equipa";
import { estadoDoEnvio, type PedidoParaOEnvio } from "./envio-das-propostas-ao-cliente";
import {
  avisosDasPropostasComUmaPessoa,
  passouANoite,
  propostaComUmaPessoa,
  seloDaPropostaComUmaPessoa,
  TEXTO_POR_MOTIVO,
  type PropostaComUmaPessoa,
} from "./proposta-com-uma-pessoa";

/**
 * d25 (30-11-2026): selo às 3 h na Mesa e aviso das 9h para as propostas que a
 * rotina não envia. A 29/30 de Novembro Lisboa está em UTC+0, e a máquina dos
 * testes não está em Lisboa: as horas escrevem-se em UTC.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const em = (iso: string) => new Date(iso);

function pedido(sobre: Partial<PedidoParaOEnvio> = {}): PedidoParaOEnvio {
  return {
    pedidoId: 901,
    parceiros: 1,
    primeiraEm: em("2026-11-29T20:00:00Z"),
    ultimaMudancaEm: em("2026-11-29T20:00:00Z"),
    jaEnviado: false,
    melhorComIva: 200,
    temTelemovel: true,
    ...sobre,
  };
}

describe("d25 — que pedidos têm relógio", () => {
  const agora = em("2026-11-30T12:00:00Z");
  it.each([
    ["acima_de_500", { melhorComIva: 640 }],
    ["a_hora", { base: "hora" }],
    ["valor_unico", { valorUnico: true }],
    ["trabalho_clyon", { trabalhoClyon: true }],
  ] as const)("o motivo %s tem relógio", (motivo, sobre) => {
    const p = pedido(sobre);
    const r = propostaComUmaPessoa(p.pedidoId, estadoDoEnvio(p, agora), p.primeiraEm);
    expect(r?.motivo).toBe(motivo);
    expect(r?.desde.getTime()).toBe(p.primeiraEm.getTime());
  });

  it("o que a rotina envia, ou fica por outro motivo, não tem selo", () => {
    const sai = pedido();
    expect(propostaComUmaPessoa(1, estadoDoEnvio(sai, agora), sai.primeiraEm)).toBeNull();
    const semTelemovel = pedido({ temTelemovel: false });
    expect(propostaComUmaPessoa(1, estadoDoEnvio(semTelemovel, agora), semTelemovel.primeiraEm)).toBeNull();
    const jaDitas = pedido({ trabalhoClyon: true, novas: 0 });
    expect(propostaComUmaPessoa(1, estadoDoEnvio(jaDitas, agora), jaDitas.primeiraEm)).toBeNull();
  });
});

describe("d25 — o selo às 3 h", () => {
  const desde = em("2026-11-30T10:00:00Z");
  it("antes das 3 h não há selo", () => {
    expect(seloDaPropostaComUmaPessoa("trabalho_clyon", desde, em("2026-11-30T12:59:00Z"))).toBeNull();
  });
  it("às 3 h há selo, com as horas e o motivo", () => {
    expect(seloDaPropostaComUmaPessoa("trabalho_clyon", desde, em("2026-11-30T13:00:00Z"))).toBe(
      "propostas por enviar há 3 h",
    );
    expect(seloDaPropostaComUmaPessoa("acima_de_500", desde, em("2026-11-30T16:30:00Z"))).toContain("há 6 h");
    expect(seloDaPropostaComUmaPessoa("acima_de_500", desde, em("2026-11-30T16:30:00Z"))).not.toContain(":");
    expect(TEXTO_POR_MOTIVO.acima_de_500).toContain("500 € com IVA");
  });
  it("um motivo desconhecido não dá selo", () => {
    expect(seloDaPropostaComUmaPessoa("sem_telemovel", desde, em("2026-12-01T10:00:00Z"))).toBeNull();
  });
});

describe("d25 — passou a noite (hora de Lisboa)", () => {
  it("antes das 9h não há aviso, mesmo com a espera de ontem", () => {
    expect(passouANoite(em("2026-11-29T21:30:00Z"), em("2026-11-30T08:30:00Z"))).toBe(false);
  });
  it("às 9h, a espera de ontem à noite ou da madrugada passou a noite", () => {
    expect(passouANoite(em("2026-11-29T21:30:00Z"), em("2026-11-30T09:10:00Z"))).toBe(true);
    expect(passouANoite(em("2026-11-30T07:00:00Z"), em("2026-11-30T09:10:00Z"))).toBe(true);
  });
  it("o que chegou depois das 9h de hoje não passou a noite", () => {
    expect(passouANoite(em("2026-11-30T09:05:00Z"), em("2026-11-30T14:00:00Z"))).toBe(false);
  });
  it("no verão, as 9h são de Lisboa (UTC+1), não as da máquina", () => {
    expect(passouANoite(em("2026-07-15T07:30:00Z"), em("2026-07-15T07:50:00Z"))).toBe(false); // 08h50 em Lisboa
    expect(passouANoite(em("2026-07-14T20:00:00Z"), em("2026-07-15T08:10:00Z"))).toBe(true); // 09h10 em Lisboa
  });
});

describe("d25 — o aviso das 9h pelos avisos à equipa", () => {
  const linha: PropostaComUmaPessoa = { pedidoId: 902, motivo: "valor_unico", desde: em("2026-11-29T22:00:00Z") };

  function deps(linhas: PropostaComUmaPessoa[]) {
    const guardados = new Map<string, { enviado: boolean }>();
    const enviados: AvisoAEquipa[] = [];
    const d: DependenciasDosAvisos = {
      lerDoNossoLado: async () => [],
      lerPorDecidir: async () => [],
      lerPropostasComUmaPessoa: async () => linhas,
      reservar: async (a) => {
        const g = guardados.get(a.chave);
        if (g) return !g.enviado;
        guardados.set(a.chave, { enviado: false });
        return true;
      },
      entregasPorEnviar: async () => [],
      aindaEntregue: async () => false,
      marcarEnviado: async (chave) => {
        guardados.set(chave, { enviado: true });
      },
      enviar: async (a) => {
        enviados.push(a);
        return 1;
      },
    };
    return { d, enviados };
  }

  it("às 9h avisa a equipa da Mesa, uma vez, sem dados de pessoas", async () => {
    const { d, enviados } = deps([linha]);
    const r = await correrOsAvisosDaEquipa(d, em("2026-11-30T09:05:00Z"));
    expect(r.enviados).toBe(1);
    expect(enviados[0].tipo).toBe("proposta_pessoa");
    expect(enviados[0].seccao).toBe("mesa");
    expect(enviados[0].corpo).toContain("#902");
    expect(enviados[0].corpo).toContain("valor único");
    expect(enviados[0].telefone).toBeNull();
    // A passagem seguinte não repete a mesma espera.
    await correrOsAvisosDaEquipa(d, em("2026-11-30T09:20:00Z"));
    expect(enviados).toHaveLength(1);
  });

  it("antes das 9h não avisa (a passagem das 8h fica calada sobre isto)", async () => {
    const { d, enviados } = deps([linha]);
    await correrOsAvisosDaEquipa(d, em("2026-11-30T08:10:00Z"));
    expect(enviados).toHaveLength(0);
  });

  it("uma espera de hoje, depois das 9h, não avisa", () => {
    const hoje: PropostaComUmaPessoa = { ...linha, desde: em("2026-11-30T09:30:00Z") };
    expect(avisosDasPropostasComUmaPessoa([hoje], em("2026-11-30T15:00:00Z"))).toHaveLength(0);
  });

  it("uma falha a ler não cala o resto dos avisos", async () => {
    const { d } = deps([]);
    d.lerPropostasComUmaPessoa = async () => {
      throw new Error("base em baixo");
    };
    const r = await correrOsAvisosDaEquipa(d, em("2026-11-30T09:05:00Z"));
    expect(r.falhas.join(" ")).toContain("propostas com uma pessoa");
  });
});

describe("d25 — só para dentro e ligado à Mesa", () => {
  it("o módulo nunca fala com o cliente", () => {
    const src = ler("src/lib/proposta-com-uma-pessoa.ts");
    expect(src).not.toMatch(/whatsapp|enviarTexto|sendMail|fetch\(/i);
  });
  it("a rota da Mesa leva o selo e o painel mostra-o", () => {
    expect(ler("src/app/api/admin/negociacoes/route.ts")).toContain("propostaComUmaPessoa");
    const painel = ler("src/components/admin/AdminNegociacoesPanel.tsx");
    expect(painel).toContain("seloDaPropostaComUmaPessoa");
    expect(painel).toContain("propostaComUmaPessoa");
  });
  it("o aviso entra na passagem dos avisos à equipa da base", () => {
    expect(ler("src/lib/avisos-a-equipa-na-base.ts")).toContain("lerPropostasComUmaPessoa");
  });
});
