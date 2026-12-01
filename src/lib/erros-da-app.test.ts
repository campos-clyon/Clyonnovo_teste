import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * OS ERROS DA APP CLYON PRO CHEGAM À EQUIPA — 25-10-2026.
 *
 * A rota grava a versão, o ecrã, uma mensagem curta e quando — e mais nada:
 * nem a conta, nem o endereço de quem mandou. A mensagem perde emails,
 * telefones e tokens antes de gravar. O backoffice conta os últimos 7 dias
 * na secção Profissionais, e os novos acendem o selo dela.
 */

vi.mock("@/lib/db", () => ({ registarErroDaApp: vi.fn(async () => {}) }));
vi.mock("@/lib/limite-rota-publica", () => ({ limitarRotaPublica: vi.fn(async () => ({ erro: null })) }));

import * as db from "@/lib/db";
import { limitarRotaPublica } from "@/lib/limite-rota-publica";
import { POST as erroDaApp } from "@/app/api/profissionais/erro-da-app/route";
import { DIAS_DOS_ERROS, MAXIMO_DA_MENSAGEM, lerErroDaApp, quandoDoErro, semDadosDePessoas, ultimoDosErros } from "./erros-da-app";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const pedido = (corpo: unknown) =>
  new NextRequest("http://localhost/api/profissionais/erro-da-app", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
  });

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("a mensagem do erro não leva dados de pessoas", () => {
  it("tira emails, telefones, tokens, IBAN e o que vem depois do «?»", () => {
    const t = semDadosDePessoas(
      "Falhou para alguem@exemplo.pt (912 345 678) com Bearer eyJhbGciOi.abc.def e ExponentPushToken[AbCdEf123456] em https://clyon.pt/pedido/x?t=segredo IBAN PT50000000000000000000000",
    );
    expect(t).not.toContain("@");
    expect(t).not.toMatch(/912/);
    expect(t).not.toContain("eyJ");
    expect(t).not.toContain("ExponentPushToken[");
    expect(t).not.toContain("segredo");
    expect(t).not.toMatch(/PT50\d/);
    expect(t).toContain("[email]");
    expect(t).toContain("[número]");
  });

  it("os códigos compridos dos links também saem", () => {
    expect(semDadosDePessoas("definir-senha/AbCdEfGhIjKlMnOpQrStUvWxYz0123")).toBe("definir-senha/[código]");
  });

  it("uma mensagem normal fica como está", () => {
    expect(semDadosDePessoas("TypeError: Cannot read property 'id' of undefined")).toBe(
      "TypeError: Cannot read property 'id' of undefined",
    );
  });
});

describe("o que a app manda, lido", () => {
  const agora = new Date("2026-10-25T12:00:00Z");

  it("fica só com a versão, o ecrã, a mensagem e quando — o resto não passa", () => {
    const e = lerErroDaApp(
      { versao: "1.0.11", ecra: "trabalhos/[id]", mensagem: "Falhou", quando: "2026-10-25T11:59:00Z", email: "x@y.pt", providerId: 7 },
      agora,
    )!;
    expect(Object.keys(e).sort()).toEqual(["ecra", "mensagem", "quando", "versao"]);
    expect(e).toMatchObject({ versao: "1.0.11", ecra: "trabalhos/[id]", mensagem: "Falhou" });
    expect(e.quando.toISOString()).toBe("2026-10-25T11:59:00.000Z");
  });

  it("sem mensagem não há erro; a mensagem é curta", () => {
    expect(lerErroDaApp({ versao: "1.0.11" }, agora)).toBeNull();
    expect(lerErroDaApp(null, agora)).toBeNull();
    const longa = lerErroDaApp({ mensagem: "a ".repeat(400) }, agora)!;
    expect([...longa.mensagem].length).toBeLessThanOrEqual(MAXIMO_DA_MENSAGEM);
  });

  it("uma versão estranha fica «?», e uma data do futuro ou de há mais de 7 dias fica agora", () => {
    expect(lerErroDaApp({ mensagem: "x", versao: "<script>" }, agora)!.versao).toBe("?");
    expect(quandoDoErro("2026-11-30T00:00:00Z", agora)).toEqual(agora);
    expect(quandoDoErro(new Date(agora.getTime() - (DIAS_DOS_ERROS + 1) * 86400000).toISOString(), agora)).toEqual(agora);
    expect(quandoDoErro("lixo", agora)).toEqual(agora);
  });
});

describe("a rota POST /api/profissionais/erro-da-app", () => {
  it("grava o erro limpo, como sendo da app Pro, sem sessão", async () => {
    const r = await erroDaApp(pedido({ versao: "1.0.11", ecra: "entrar", mensagem: "Falhou para alguem@exemplo.pt" }));
    expect(r.status).toBe(200);
    expect(db.registarErroDaApp).toHaveBeenCalledTimes(1);
    const gravado = vi.mocked(db.registarErroDaApp).mock.calls[0][0];
    expect(gravado).toMatchObject({ app: "pro", versao: "1.0.11", ecra: "entrar", mensagem: "Falhou para [email]" });
  });

  it("tem limite de pedidos", async () => {
    await erroDaApp(pedido({ mensagem: "x" }));
    expect(limitarRotaPublica).toHaveBeenCalledWith(expect.anything(), "app-pro-erro", expect.any(Number), expect.any(Number));
  });

  it("recusa o que não é um erro: sem mensagem, JSON partido ou um corpo enorme", async () => {
    expect((await erroDaApp(pedido({ versao: "1" }))).status).toBe(400);
    expect((await erroDaApp(pedido("{partido"))).status).toBe(400);
    expect((await erroDaApp(pedido({ mensagem: "x".repeat(5000) }))).status).toBe(413);
    expect(db.registarErroDaApp).not.toHaveBeenCalled();
  });
});

describe("a tabela e a equipa", () => {
  const DB = ler("src/lib/db.ts");

  it("a tabela não tem colunas de pessoas", () => {
    const i = DB.indexOf("CREATE TABLE IF NOT EXISTS errosDaApp");
    expect(i).toBeGreaterThan(-1);
    const tabela = DB.slice(i, DB.indexOf(") ENGINE=InnoDB", i)).toLowerCase();
    for (const proibida of ["email", "nome", "telefone", "provider", "ip ", "morada", "token"]) {
      expect(tabela, proibida).not.toContain(proibida);
    }
    for (const coluna of ["versao", "ecra", "mensagem", "quando"]) expect(tabela).toContain(coluna);
  });

  /*
   * d172 (30-11-2026): os erros saíram da secção Profissionais para o Suporte.
   * Já não acendem o selo dos Profissionais (que apontava para um sítio onde
   * eles deixaram de estar); o bloco do Suporte diz quantos houve em 7 dias.
   */
  it("os erros já não acendem o selo dos Profissionais", () => {
    const i = DB.indexOf("export async function contarNovidades");
    expect(i).toBeGreaterThan(-1);
    const contar = DB.slice(i, DB.indexOf("\nexport async function", i + 10));
    expect(contar).not.toMatch(/FROM errosDaApp/);
  });

  it("estão no Suporte, com o número dos 7 dias, e saíram dos Profissionais", () => {
    const casca = ler("src/components/admin/LegacyAdminClient.tsx");
    const suporte = casca.slice(casca.indexOf('activeSection === "suporte" && ('));
    expect(suporte.slice(0, suporte.indexOf("</section>"))).toContain("<AdminErrosDaAppPanel");
    const seccao = ler("src/components/admin/AdminProfissionaisSeccao.tsx");
    expect(seccao).not.toContain("<AdminErrosDaAppPanel");
    expect(seccao).not.toMatch(/rotulo: "Erros da app"/);
    const painel = ler("src/components/admin/AdminErrosDaAppPanel.tsx");
    expect(painel).toContain('fetch("/api/admin/profissionais/erros-da-app"');
    expect(ler("src/app/api/admin/profissionais/erros-da-app/route.ts")).toContain("requireAdmin(req)");
    // A rota abre-se a quem tem o Suporte, antes da regra geral dos Profissionais.
    const papel = ler("src/lib/papel-do-painel.ts");
    const regra = papel.indexOf('{ prefixo: "/api/admin/profissionais/erros-da-app", seccoes: ["suporte", "profissionais"] }');
    expect(regra).toBeGreaterThan(-1);
    expect(regra).toBeLessThan(papel.indexOf('{ prefixo: "/api/admin/profissionais", seccoes: ["profissionais"] }'));
  });

  /**
   * d37 (01-12-2026): uma linha no topo do Suporte («N erros das apps nos
   * últimos 7 dias · Pro X · Cliente Y») que leva ao bloco, um selo quando há
   * erros novos, e os «Algo não funciona?» do cliente como segunda linha.
   */
  it("o Suporte tem a linha do topo, o selo dos erros novos e a segunda linha do cliente", () => {
    const casca = ler("src/components/admin/LegacyAdminClient.tsx");
    expect(casca).toContain('href="#erros-das-apps"');
    expect(casca).toContain('id="erros-das-apps"');
    expect(casca).toContain("das apps nos últimos 7 dias · Pro");
    expect(casca).toContain("das apps desde a última vez que abriu o Suporte");
    expect(casca).toContain("onTotal={(total, r) =>");
    const painel = ler("src/components/admin/AdminErrosDaAppPanel.tsx");
    // Vem na mesma rota dos erros, para quem só tem o Suporte também a ver.
    expect(ler("src/app/api/admin/profissionais/erros-da-app/route.ts")).toContain("algoNaoFunciona");
    expect(painel).toContain("algoNaoFunciona");
    expect(painel).not.toContain("/api/admin/app-cliente-sinais");
    expect(painel).toContain("«Algo não funciona?» escritos na app de");
    // Sem emails das contas no bloco do Suporte.
    expect(painel).not.toContain("p.email");
  });

  it("ultimoDosErros devolve o erro mais recente", () => {
    const g = (ultimo: string) => ({ ultimo });
    expect(ultimoDosErros([])).toBeNull();
    expect(ultimoDosErros([g("2026-11-30T10:00:00Z"), g("2026-12-01T09:00:00Z"), g("2026-11-29T10:00:00Z")])).toBe("2026-12-01T09:00:00Z");
  });
});
