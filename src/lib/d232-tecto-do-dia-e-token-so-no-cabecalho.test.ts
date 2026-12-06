import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";

/**
 * d232 (06-12-2026) — (1) tecto diário à análise de fotografias do simulador;
 * (2) /api/pagamentos (e a fatura do trabalho) já não aceitam o token no
 * endereço. Dados de teste.
 *
 * relógio: datas explícitas (instantes UTC fixos) — o tecto conta por dia de Lisboa.
 */

vi.mock("@/lib/db", async (original) => ({
  ...(await original<typeof import("@/lib/db")>()),
  registarSemFalhar: vi.fn(async () => {}),
}));
vi.mock("@/lib/acesso-ao-pagamento", () => ({
  trabalhoQueSePodePagar: vi.fn(async () => ({ ok: false, erro: "Sem acesso (teste).", estado: 403 })),
}));
vi.mock("@/lib/cliente-auth", () => ({ sessaoDoCliente: vi.fn(async () => null) }));
vi.mock("@/lib/limite-rota-publica", () => ({
  limitarRotaPublica: vi.fn(async () => ({ erro: null })),
  limitarPorConta: vi.fn(async () => ({ erro: null })),
}));
vi.mock("@/auth", () => ({ authOptions: {} }));
vi.mock("next-auth", () => ({ getServerSession: vi.fn(async () => null) }));

import { GET } from "@/app/api/pagamentos/route";
import { trabalhoQueSePodePagar } from "@/lib/acesso-ao-pagamento";
import { CABECALHO_DO_TOKEN_DO_PAGAMENTO } from "./cabecalho-do-pagamento";
import {
  AVISO_DO_DIA_GLOBAL,
  TECTO_DO_DIA_GLOBAL,
  TECTO_DO_DIA_POR_IP,
  podeAnalisarComOModelo,
} from "./tecto-da-analise-de-fotos";

const ler = (c: string) => readFileSync(join(process.cwd(), c), "utf8");
const tokenRecebido = () => (vi.mocked(trabalhoQueSePodePagar).mock.calls[0][2] as { token?: string }).token;
const URL_BASE = "https://clyon.pt/api/pagamentos?pedidoId=800&negociacaoId=900";

beforeEach(() => vi.clearAllMocks());

describe("o tecto do dia da análise de fotografias", () => {
  const meioDia = new Date("2026-12-06T12:00:00Z");

  it("chumba o 21.º pedido do dia do mesmo endereço, e o 20.º passa", async () => {
    const avisar = vi.fn(async () => {});
    const ip = "ip-de-teste-1";
    for (let i = 1; i <= TECTO_DO_DIA_POR_IP; i++) {
      expect((await podeAnalisarComOModelo(ip, meioDia, avisar)).pode).toBe(true);
    }
    const vinteEUm = await podeAnalisarComOModelo(ip, meioDia, avisar);
    expect(vinteEUm).toEqual({ pode: false, motivo: "ip" });
    // outro endereço não é afectado
    expect((await podeAnalisarComOModelo("ip-de-teste-2", meioDia, avisar)).pode).toBe(true);
  });

  it("no dia seguinte (Lisboa) recomeça", async () => {
    const ip = "ip-de-teste-3";
    for (let i = 0; i <= TECTO_DO_DIA_POR_IP; i++) await podeAnalisarComOModelo(ip, meioDia, async () => {});
    expect((await podeAnalisarComOModelo(ip, new Date("2026-12-07T12:00:00Z"), async () => {})).pode).toBe(true);
  });

  it("o tecto global corta todos e avisa a equipa a 80 % e ao chegar, uma vez cada", async () => {
    const avisar = vi.fn(async (_a: { chave: string; titulo: string; corpo: string }) => {});
    const dia = new Date("2026-12-10T12:00:00Z");
    let cortado = 0;
    for (let i = 1; i <= TECTO_DO_DIA_GLOBAL + 5; i++) {
      const r = await podeAnalisarComOModelo(`maquina-${i}`, dia, avisar);
      if (!r.pode) cortado++;
    }
    expect(cortado).toBe(5);
    const chaves = avisar.mock.calls.map((c) => c[0].chave);
    expect(chaves).toEqual(["tecto-ia-80:2026-12-10", "tecto-ia-100:2026-12-10"]);
    expect(AVISO_DO_DIA_GLOBAL).toBeLessThan(TECTO_DO_DIA_GLOBAL);
  });

  it("quem já passou o seu tecto não gasta o de todos", async () => {
    const dia = new Date("2026-12-11T12:00:00Z");
    for (let i = 0; i < TECTO_DO_DIA_POR_IP + 50; i++) await podeAnalisarComOModelo("abusador", dia, async () => {});
    for (let i = 1; i <= 100; i++) expect((await podeAnalisarComOModelo(`m-${i}`, dia, async () => {})).pode).toBe(true);
  });

  it("a rota cai na estimativa local sem partir o caminho", () => {
    const rota = ler("src/app/api/simulator/analyze/route.ts");
    expect(rota).toContain("podeAnalisarComOModelo(ip)");
    expect(rota).toMatch(/if \(!comChave \|\| !tecto\.pode\) \{[\s\S]*?return responder\(/);
  });
});

describe("o token no endereço", () => {
  it("/api/pagamentos lê o token do cabeçalho", async () => {
    await GET(new NextRequest(URL_BASE, { headers: { [CABECALHO_DO_TOKEN_DO_PAGAMENTO]: "token-de-teste" } }));
    expect(tokenRecebido()).toBe("token-de-teste");
  });

  it("/api/pagamentos já não lê o ?token=", async () => {
    await GET(new NextRequest(`${URL_BASE}&token=token-antigo`));
    expect(tokenRecebido()).toBeUndefined();
  });

  it("nenhuma rota do site aceita o token no endereço", () => {
    const sujas: string[] = [];
    const ver = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) ver(p);
        else if (/route\.tsx?$/.test(n) && /searchParams\.get\(["']token["']\)|\bp\.get\(["']token["']\)/.test(readFileSync(p, "utf8"))) sujas.push(p);
      }
    };
    ver(join(process.cwd(), "src/app/api"));
    expect(sujas).toEqual([]);
  });
});
