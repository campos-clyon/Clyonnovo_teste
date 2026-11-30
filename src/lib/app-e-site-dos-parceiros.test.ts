import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  arrumarPorUso,
  entradaFoiNoSite,
  grupoDoParceiro,
  linhaDeUso,
  MARGEM_DA_ENTRADA_PELA_APP_MS,
  type SinaisDoParceiro,
} from "./app-e-site-dos-parceiros";

/*
 * «APP E SITE» — d171 (30-11-2026). Quem usa a app CLYON Pro, quem só usa o
 * site e quem ainda não usou nenhum, com os sinais que a base já guarda.
 * Dados inventados.
 */

const ler = (p: string) =>
  readFileSync(join(process.cwd(), p), "utf8")
    .replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "")
    .replace(/^\s*\/\/.*$/gm, "");

const AGORA = new Date("2026-11-30T12:00:00Z");
const d = (iso: string) => new Date(iso);

function parceiro(id: number, extra: Partial<SinaisDoParceiro> = {}): SinaisDoParceiro {
  return {
    id,
    nome: `Empresa ${id}`,
    inscritoEm: d("2026-10-01T10:00:00Z"),
    appAbertaEm: null,
    aparelhoDaAppEm: null,
    ultimoAcesso: null,
    avisosDoNavegadorEm: null,
    ...extra,
  };
}

describe("a entrada com palavra-passe só conta como site quando a app não a explica", () => {
  it("quem nunca usou a app: a entrada é do site", () => {
    expect(entradaFoiNoSite({ ultimoAcesso: d("2026-11-02T09:00:00Z"), appAbertaEm: null, aparelhoDaAppEm: null })).toBe(true);
  });

  it("entrar pela app grava as duas ao mesmo tempo: não é site", () => {
    const t = d("2026-11-25T09:00:00Z");
    expect(entradaFoiNoSite({ ultimoAcesso: t, appAbertaEm: new Date(t.getTime() + 1000), aparelhoDaAppEm: null })).toBe(false);
    expect(entradaFoiNoSite({ ultimoAcesso: new Date(t.getTime() + 60_000), appAbertaEm: t, aparelhoDaAppEm: null })).toBe(false);
  });

  it("uma entrada mais de 5 min depois da última abertura da app é do site", () => {
    const app = d("2026-11-25T09:00:00Z");
    const depois = new Date(app.getTime() + MARGEM_DA_ENTRADA_PELA_APP_MS + 60_000);
    expect(entradaFoiNoSite({ ultimoAcesso: depois, appAbertaEm: app, aparelhoDaAppEm: null })).toBe(true);
  });

  it("antes do d60 (a entrada pela app não gravava a abertura) não se sabe: não conta", () => {
    expect(
      entradaFoiNoSite({ ultimoAcesso: d("2026-11-10T09:00:00Z"), appAbertaEm: d("2026-11-01T09:00:00Z"), aparelhoDaAppEm: null }),
    ).toBe(false);
  });

  it("uma entrada antes da última abertura da app fica tapada", () => {
    expect(
      entradaFoiNoSite({ ultimoAcesso: d("2026-11-20T09:00:00Z"), appAbertaEm: d("2026-11-28T09:00:00Z"), aparelhoDaAppEm: null }),
    ).toBe(false);
  });
});

describe("os três grupos", () => {
  it("app: abriu a app, ou tem o aparelho da app nos avisos (instalou antes de 27-10)", () => {
    expect(grupoDoParceiro(parceiro(1, { appAbertaEm: d("2026-11-29T08:00:00Z") }))).toBe("app");
    expect(grupoDoParceiro(parceiro(2, { aparelhoDaAppEm: d("2026-10-20T08:00:00Z") }))).toBe("app");
  });

  it("site: sem app, com entrada no painel ou avisos do navegador", () => {
    expect(grupoDoParceiro(parceiro(3, { ultimoAcesso: d("2026-11-20T08:00:00Z") }))).toBe("site");
    expect(grupoDoParceiro(parceiro(4, { avisosDoNavegadorEm: d("2026-11-01T08:00:00Z") }))).toBe("site");
  });

  it("nenhum: sem sinal", () => {
    expect(grupoDoParceiro(parceiro(5))).toBe("nenhum");
  });

  it("app e também site: os avisos do navegador ou uma entrada depois da app", () => {
    const l = linhaDeUso(
      parceiro(6, { appAbertaEm: d("2026-11-26T08:00:00Z"), ultimoAcesso: d("2026-11-28T08:00:00Z") }),
      AGORA,
    );
    expect(l.grupo).toBe("app");
    expect(l.ultimoUsoDoSite).toBe("2026-11-28T08:00:00.000Z");
  });

  it("app parada: mais de 14 dias sem abrir", () => {
    expect(linhaDeUso(parceiro(7, { appAbertaEm: d("2026-11-01T08:00:00Z") }), AGORA).appParada).toBe(true);
    expect(linhaDeUso(parceiro(8, { appAbertaEm: d("2026-11-29T08:00:00Z") }), AGORA).appParada).toBe(false);
  });
});

describe("arrumar: contagem e ordem pelo uso mais recente", () => {
  const r = arrumarPorUso(
    [
      parceiro(10, { appAbertaEm: d("2026-11-20T08:00:00Z") }),
      parceiro(11, { appAbertaEm: d("2026-11-29T08:00:00Z"), avisosDoNavegadorEm: d("2026-11-02T08:00:00Z") }),
      parceiro(12, { ultimoAcesso: d("2026-11-05T08:00:00Z") }),
      parceiro(13, { ultimoAcesso: d("2026-11-27T08:00:00Z") }),
      parceiro(14, { inscritoEm: d("2026-09-01T08:00:00Z") }),
      parceiro(15, { inscritoEm: d("2026-11-15T08:00:00Z") }),
    ],
    AGORA,
  );

  it("conta cada grupo", () => {
    expect(r.totais).toEqual({ app: 2, site: 2, nenhum: 2 });
    expect(r.appETambemSite).toBe(1);
  });

  it("o mais recente primeiro em cada grupo (os sem uso: a inscrição mais recente)", () => {
    expect(r.grupos.app.map((l) => l.id)).toEqual([11, 10]);
    expect(r.grupos.site.map((l) => l.id)).toEqual([13, 12]);
    expect(r.grupos.nenhum.map((l) => l.id)).toEqual([15, 14]);
  });
});

describe("a base, a rota e o separador", () => {
  const BASE = ler("src/lib/app-e-site-dos-parceiros-na-base.ts");
  const ROTA = ler("src/app/api/admin/profissionais/app-e-site/route.ts");
  const SECCAO = ler("src/components/admin/AdminProfissionaisSeccao.tsx");
  // d172 (30-11-2026): o separador «App e site» juntou-se aos Inscritos.
  const PAINEL = ler("src/components/admin/AdminProfissionaisPanel.tsx");
  const i = PAINEL.indexOf("const extrasDoPerfil");
  const EXTRAS = PAINEL.slice(i, PAINEL.indexOf("const cartao = ", i));

  it("só aprovados e activos, sem a conta da CLYON nem contas de teste", () => {
    expect(BASE).toContain("isClyon = 0 AND isActive = 1 AND estado = 'aprovado'");
    expect(BASE).toContain("COALESCE(contaDeTeste, 0) = 0");
    expect(BASE).toContain("eContaDeTeste(");
  });

  it("só lê", () => {
    expect(BASE).not.toMatch(/\b(UPDATE|INSERT|DELETE)\b/);
  });

  it("a rota é de admin (requireAdmin) e não devolve telefones nem emails", () => {
    expect(ROTA).toContain("await requireAdmin(req)");
    expect(BASE).not.toMatch(/telefone:\s*p\.phone|email:\s*p\.email/);
  });

  it("d172: já não é um separador — o rótulo app/site/nenhum vai em cada linha dos Inscritos, e os totais no resumo", () => {
    expect(SECCAO).not.toContain('rotulo: "App e site"');
    expect(PAINEL).toContain('fetch("/api/admin/profissionais/app-e-site"');
    expect(PAINEL).toContain("ROTULO_DO_USO[u.grupo].texto");
    expect(PAINEL).toContain("uso.totais.app");
  });

  it("as horas são de Lisboa, e o aviso só sai ao carregar em «Enviar» (no perfil aberto)", () => {
    expect(i).toBeGreaterThan(-1);
    expect(PAINEL).toContain("return d ? dataEHoraEmLisboa(d) : \"—\";");
    expect(EXTRAS).toContain("quandoEmLisboa(");
    expect(EXTRAS).not.toMatch(/toLocale(Date|Time)?String/);
    expect(EXTRAS).toContain("onClick={() => void enviarAviso()}");
    // Só o administrador avisa (a rota do aviso é dele), e só a quem só usa o site.
    expect(EXTRAS).toMatch(/eAdministrador &&\s+u\?\.grupo === "site"/);
  });
});
