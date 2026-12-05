import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

/**
 * d221 (05-12-2026) — a rota de pagar ao parceiro já não aceita o token no
 * endereço (`?token=`): só no cabeçalho (e no corpo, no POST). Dados de teste.
 *
 * relógio: datas explícitas — nenhum caso chega a ler o dia: o acesso ao
 * pagamento é fingido e recusa (403) antes de a rota fazer contas com datas.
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

import { GET, POST } from "@/app/api/pagamentos/ao-parceiro/route";
import { trabalhoQueSePodePagar } from "@/lib/acesso-ao-pagamento";
import { CABECALHO_DO_TOKEN_DO_PAGAMENTO } from "./cabecalho-do-pagamento";

const tokenRecebido = () => (vi.mocked(trabalhoQueSePodePagar).mock.calls[0][2] as { token?: string }).token;
const URL_BASE = "https://clyon.pt/api/pagamentos/ao-parceiro?pedidoId=800&negociacaoId=900";

beforeEach(() => vi.clearAllMocks());

describe("o token na rota de pagar ao parceiro", () => {
  it("lê-se do cabeçalho", async () => {
    await GET(new NextRequest(URL_BASE, { headers: { [CABECALHO_DO_TOKEN_DO_PAGAMENTO]: "token-de-teste" } }));
    expect(tokenRecebido()).toBe("token-de-teste");
  });

  it("o ?token= no endereço já não conta", async () => {
    await GET(new NextRequest(`${URL_BASE}&token=token-antigo`));
    expect(tokenRecebido()).toBeUndefined();
  });

  it("no POST, o corpo continua a valer e o endereço não", async () => {
    await POST(
      new NextRequest(`${URL_BASE}&token=token-antigo`, {
        method: "POST",
        body: JSON.stringify({ pedidoId: 800, negociacaoId: 900, token: "token-do-corpo", comoPagar: "mbway" }),
      }),
    );
    expect(tokenRecebido()).toBe("token-do-corpo");
  });
});
