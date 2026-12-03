/**
 * O CAMINHO DO PEDIDO, COM RELÓGIO — d197-F0, 03-12-2026.
 *
 * Painel só de leitura no Início do backoffice: dos pedidos que entraram nos
 * últimos N dias, quantos chegaram a cada passo, quanto tempo levou (mediana,
 * desde a entrada) e — para as conversas do WhatsApp — quantas passagens à
 * equipa houve, por motivo (`motivos-de-passagem.ts`).
 *
 * Passos: entrada → parceiros → 1.ª proposta → ao cliente → aceite →
 * adjudicado → dia marcado → feito → pago → avaliado. Lê-se das datas que já
 * existem nas tabelas; onde não há data (proposta, ao cliente, aceite), conta
 * mas não mede o tempo. Pura, para os testes; a base em
 * `caminho-do-pedido-na-base.ts`.
 */

export const PASSOS_DO_CAMINHO = [
  { id: "entrada", rotulo: "Entrada" },
  { id: "parceiros", rotulo: "Aos parceiros" },
  { id: "proposta", rotulo: "1.ª proposta" },
  { id: "aoCliente", rotulo: "Ao cliente" },
  { id: "aceite", rotulo: "Aceite" },
  { id: "adjudicado", rotulo: "Adjudicado" },
  { id: "dia", rotulo: "Dia marcado" },
  { id: "feito", rotulo: "Feito" },
  { id: "pago", rotulo: "Pago" },
  { id: "avaliado", rotulo: "Avaliado" },
] as const;

export type PassoDoCaminho = (typeof PASSOS_DO_CAMINHO)[number]["id"];

/** Um pedido, com a data de cada passo (null = não chegou, ou chegou sem data: `chegou` manda). */
export type LinhaDoCaminho = {
  id: number;
  criadoEm: Date | null;
  origem: string;
  deTeste: boolean;
  /** Os passos a que chegou (a entrada está sempre). */
  chegou: Partial<Record<PassoDoCaminho, boolean>>;
  /** Quando chegou, se há data. */
  em: Partial<Record<PassoDoCaminho, Date | null>>;
  /** Passagens à equipa na conversa deste cliente, desde que o pedido entrou. */
  passagens: number;
};

export type PassoContado = {
  id: PassoDoCaminho;
  rotulo: string;
  n: number;
  /** % da entrada. */
  daEntrada: number;
  /** Mediana, em horas, desde a entrada (só os que têm data). */
  medianaHoras: number | null;
};

export type CaminhoDoPedido = {
  dias: number;
  pedidos: number;
  passos: PassoContado[];
  porOrigem: Array<{ origem: string; pedidos: number; adjudicados: number }>;
  /** Adjudicados sem nenhuma passagem à equipa na conversa (conta só desde 03/12/2026, quando o diário começou). */
  adjudicadosSemPassagem: number;
};

export function mediana(valores: readonly number[]): number | null {
  if (valores.length === 0) return null;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export function caminhoDoPedido(linhas: readonly LinhaDoCaminho[], dias: number): CaminhoDoPedido {
  const reais = linhas.filter((l) => !l.deTeste);
  const total = reais.length;
  const passos: PassoContado[] = PASSOS_DO_CAMINHO.map((p) => {
    const chegaram = reais.filter((l) => p.id === "entrada" || l.chegou[p.id]);
    const horas: number[] = [];
    for (const l of chegaram) {
      const em = p.id === "entrada" ? null : l.em[p.id];
      if (em && l.criadoEm) {
        const h = (em.getTime() - l.criadoEm.getTime()) / 3_600_000;
        if (Number.isFinite(h) && h >= 0) horas.push(h);
      }
    }
    const med = mediana(horas);
    return {
      id: p.id,
      rotulo: p.rotulo,
      n: chegaram.length,
      daEntrada: total ? Math.round((chegaram.length / total) * 100) : 0,
      medianaHoras: med == null ? null : Math.round(med * 10) / 10,
    };
  });
  const origens = new Map<string, { pedidos: number; adjudicados: number }>();
  for (const l of reais) {
    const o = origens.get(l.origem) ?? { pedidos: 0, adjudicados: 0 };
    o.pedidos += 1;
    if (l.chegou.adjudicado) o.adjudicados += 1;
    origens.set(l.origem, o);
  }
  return {
    dias,
    pedidos: total,
    passos,
    porOrigem: [...origens.entries()].map(([origem, v]) => ({ origem, ...v })).sort((a, b) => b.pedidos - a.pedidos),
    adjudicadosSemPassagem: reais.filter((l) => l.chegou.adjudicado && l.passagens === 0).length,
  };
}

/** «3,5 h», «2 d» — para o painel. */
export function tempoCurto(horas: number | null): string {
  if (horas == null) return "—";
  if (horas < 1) return `${Math.round(horas * 60)} min`;
  if (horas < 48) return `${String(Math.round(horas * 10) / 10).replace(".", ",")} h`;
  return `${String(Math.round((horas / 24) * 10) / 10).replace(".", ",")} d`;
}
