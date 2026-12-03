// relógio: datas explícitas
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { buildCustomRoute } from "next/dist/lib/build-custom-route";

import { middleware } from "@/middleware";
import nextConfig from "../../next.config";
import { TALAO_DO_CENTRO_DE_RESIDUOS } from "./guia-no-entulho";
import { mensagemEmCartoes } from "./propostas-em-cartoes";
import { mensagemDeAdjudicacao, type TrabalhoAdjudicado } from "./mensagem-de-adjudicacao";
import { confiancaDoInicio } from "./grupos-da-app";
import { FATURA_UNICA_DESDE } from "./novo-modelo";
import { CIDADES_MUDANCAS } from "./mudancas-cidades";

/**
 * d52b (talão do centro de resíduos) e d54 (redirecção /mudancas-em-<cidade>,
 * grafias, fatura pela data do trabalho) — 03-12-2026.
 */

const ler = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");

describe("d52b — o talão do centro de resíduos", () => {
  it("a frase é a do Jurídico, sem «operador licenciado»", () => {
    expect(TALAO_DO_CENTRO_DE_RESIDUOS).toContain("deve guardar o talão ou recibo de entrega");
    expect(TALAO_DO_CENTRO_DE_RESIDUOS).toContain("peça-o ao parceiro ou diga-nos");
    expect(TALAO_DO_CENTRO_DE_RESIDUOS).not.toMatch(/licenciad/i);
  });

  it("vai no cartão das propostas de entulho, uma vez, e só quando há entulho sem guia", () => {
    const base = { saudacao: "Olá, Ana.", pedidoId: 1, servico: "recolha de entulho" } as never;
    const com = mensagemEmCartoes(
      { ...(base as object), propostas: [{ parceiro: "Empresa A", total: 100, semGuia: true }, { parceiro: "Empresa B", total: 120, semGuia: true }] } as never,
    );
    expect(com.split(TALAO_DO_CENTRO_DE_RESIDUOS).length - 1).toBe(1);
    const sem = mensagemEmCartoes(
      { ...(base as object), propostas: [{ parceiro: "Empresa A", total: 100 }] } as never,
    );
    expect(sem).not.toContain("talão");
  });

  it("vai na adjudicação do entulho e não na dos outros serviços", () => {
    const t = { cliente: "Ana Silva", servico: "recolha_entulho", localidade: "Lisboa", empresa: "Empresa A" } as TrabalhoAdjudicado;
    const agora = new Date("2026-12-04T10:00:00Z");
    expect(mensagemDeAdjudicacao(t, agora)).toContain(TALAO_DO_CENTRO_DE_RESIDUOS);
    expect(mensagemDeAdjudicacao({ ...t, servico: "mudanca" }, agora)).not.toContain("talão");
  });

  it("não aparece em anúncios, posts nem blog", () => {
    for (const f of ["src/lib/marketing-ads.ts", "src/lib/posts-instagram.ts"]) {
      try {
        expect(ler(f)).not.toContain("TALAO_DO_CENTRO_DE_RESIDUOS");
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      }
    }
  });
});

describe("d54 (1) — /mudancas-em-<cidade> vai à página da cidade", () => {
  async function regra(caminho: string) {
    const redirects = await nextConfig.redirects!();
    for (const r of redirects) {
      const feita = buildCustomRoute("redirect", r, ["/_next"]);
      if (new RegExp(feita.regex, "i").test(caminho)) return { destino: r.destination, estado: feita.statusCode };
    }
    return null;
  }

  it.each(["setubal", "cascais", "lisboa"])("/mudancas-em-%s → /mudancas/%s", async (c) => {
    expect(await regra(`/mudancas-em-${c}`)).toEqual({ destino: `/mudancas/${c}`, estado: 308 });
  });

  it("uma terra juntas ao concelho vai à página do concelho", async () => {
    expect((await regra("/mudancas-em-amora"))?.destino).toBe("/mudancas/seixal");
  });

  it("todas as cidades existentes", async () => {
    for (const c of CIDADES_MUDANCAS) {
      const r = await regra(`/mudancas-em-${c.slug}`);
      expect(r?.destino, c.slug).toMatch(/^\/mudancas\/[a-z-]+$/);
    }
  });

  it("o middleware diz o mesmo; uma cidade desconhecida cai no balcão geral", async () => {
    const ir = async (p: string) => {
      const r = await middleware(new NextRequest(`https://clyon.pt${p}`));
      return r.headers.get("location");
    };
    expect(await ir("/mudancas-em-setubal")).toMatch(/\/mudancas\/setubal$/);
    expect(await ir("/mudancas-em-sitio-que-nao-existe")).toMatch(/\/mudancas$/);
  });
});

describe("d54 (2) — grafia", () => {
  it("sem «trajecto» nas mudanças e sem «passo-a-passo» no texto do seguimento", () => {
    expect(ler("src/lib/mudancas-cidades.ts")).not.toMatch(/trajecto/i);
    expect(ler("src/lib/textos-do-seguimento-da-app.ts")).not.toContain("passo-a-passo");
  });
});

describe("d54 (3) — o Início decide as faturas pela data do trabalho", () => {
  const ANTES = new Date(FATURA_UNICA_DESDE.getTime() - 3 * 86400_000);
  const DEPOIS_DO_CORTE = new Date(FATURA_UNICA_DESDE.getTime() + 86400_000);
  const titulos = (a: Date, t?: Date | null) => confiancaDoInicio(a, t).map((f) => f.titulo);

  it("trabalho de antes do corte, app aberta depois dele: continuam duas faturas", () => {
    const t = titulos(DEPOIS_DO_CORTE, ANTES);
    expect(t).toContain("Duas faturas, juntas ao pedido");
    expect(t).not.toContain("Uma só fatura, junta ao pedido");
  });

  it("trabalho de depois do corte: uma só fatura, mesmo se «hoje» fosse antes", () => {
    expect(titulos(ANTES, DEPOIS_DO_CORTE)).toContain("Uma só fatura, junta ao pedido");
  });

  it("sem data do trabalho vale hoje, como antes", () => {
    expect(titulos(ANTES)).toContain("Duas faturas, juntas ao pedido");
    expect(titulos(DEPOIS_DO_CORTE)).toContain("Uma só fatura, junta ao pedido");
    expect(titulos(DEPOIS_DO_CORTE, null)).toContain("Uma só fatura, junta ao pedido");
  });

  it("o corte vem da fonte única, sem 16-12 escrito à mão", () => {
    expect(ler("src/lib/grupos-da-app.ts")).toContain("FATURA_UNICA_DESDE");
  });
});
