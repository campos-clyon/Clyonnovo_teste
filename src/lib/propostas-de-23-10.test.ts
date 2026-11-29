import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
 * As propostas de 23-10-2026, aprovadas pelo CEO e pelo dono.
 */
const ler = (f: string) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");

describe("propostas de 23/10", () => {
  it("p1: o Next.js está na versão corrigida", () => {
    const pkg = JSON.parse(ler("package.json"));
    expect(pkg.dependencies.next).toBe("15.5.29");
    expect(pkg.pnpm.overrides["source-map-js@<1.2.2"]).toBe("^1.2.2");
  });

  it("p3 (desde d156): o convite para a app aparece a quem não a usa, fora do iPhone", () => {
    const convite = ler("src/app/profissionais/painel/ConviteDaAppPro.tsx");
    // O link do teste vem da fonte única (links-da-app.ts), via passos-da-app-pro.ts.
    expect(ler("src/lib/passos-da-app-pro.ts")).toContain("export const LINK_PARA_INSTALAR = LINK_DO_TESTE_DA_APP_PRO;");
    expect(convite).toContain("href={LINK_PARA_INSTALAR}");
    expect(convite).toContain("const iPhone = eIPhone(navigator.userAgent);");
    expect(convite).toContain("const usaAApp = d.usaAApp === true;");
    expect(convite).toContain("{JANELA_DA_APP_PRO.maisTarde}");
    expect(ler("src/app/profissionais/painel/PainelDoProfissional.tsx")).toContain("<ConviteDaAppPro />");
    const rota = ler("src/app/api/profissionais/dispositivo/route.ts");
    expect(rota).toContain("export async function GET(");
    // Só a CLYON Pro conta como «já tem a app» (25-10-2026, d12).
    expect(rota).toContain('temApp: aparelhosDaApp(subs, "pro").length > 0');
  });

  it("p6: /privacidade e /cookies estão no sitemap", () => {
    const s = ler("src/app/sitemap.ts");
    expect(s).toContain("${SITE_URL}/privacidade`");
    expect(s).toContain("${SITE_URL}/cookies`");
  });
});
