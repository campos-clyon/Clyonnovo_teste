import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CAMINHO_DOS_PASSOS,
  JANELA_DA_APP_PRO,
  LIGACAO_FIXA,
  LINK_PARA_INSTALAR,
  NAO_DISPONIVEL_NO_PAIS,
  PASSOS_DA_APP_PRO,
  TEXTO_DO_PEDIDO_DE_AJUDA,
  WHATSAPP_DA_AJUDA,
  deveMostrarAJanela,
  eIPhone,
  idDaSessao,
  lerMarcaDaJanela,
  marcaDaJanela,
  mostraALigacaoFixa,
  textoDoEmailDosPassos,
  usaAAppPro,
} from "./passos-da-app-pro";
import { LINK_DO_TESTE_DA_APP_PRO } from "./links-da-app";

/**
 * d156 (29-11-2026): a janela «A CLYON Pro passa a ser só na app» no painel e
 * o passo a passo para instalar a app, para os parceiros que ainda usam o site.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semNotas = (s: string) =>
  s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^[ \t]*\/\/.*$/gm, "");

const CONVITE = semNotas(ler("src/app/profissionais/painel/ConviteDaAppPro.tsx"));
const PAGINA = semNotas(ler("src/app/app-pro/passo-a-passo/page.tsx"));
const BOTOES = semNotas(ler("src/app/app-pro/passo-a-passo/BotoesDosPassos.tsx"));
const ROTA_DO_EMAIL = semNotas(ler("src/app/api/profissionais/passos-da-app/route.ts"));
const ROTA_DO_DISPOSITIVO = semNotas(ler("src/app/api/profissionais/dispositivo/route.ts"));

const HOJE = new Date("2026-11-29T10:00:00Z");
const AMANHA = new Date("2026-11-30T10:00:00Z");

describe("a janela aparece numa entrada nova e não a quem usa a app", () => {
  const agora = marcaDaJanela(1764400000, HOJE);

  it("primeira vez: aparece", () => {
    expect(deveMostrarAJanela({ usaAApp: false, iPhone: false, agora, guardada: null })).toBe(true);
  });

  it("a mesma sessão, no mesmo dia: não volta", () => {
    expect(deveMostrarAJanela({ usaAApp: false, iPhone: false, agora, guardada: agora })).toBe(false);
  });

  it("uma sessão nova (entrou outra vez): volta", () => {
    const nova = marcaDaJanela(1764409999, HOJE);
    expect(deveMostrarAJanela({ usaAApp: false, iPhone: false, agora: nova, guardada: agora })).toBe(true);
  });

  it("com a sessão aberta, no dia seguinte (de Lisboa): volta, uma vez", () => {
    const amanha = marcaDaJanela(1764400000, AMANHA);
    expect(deveMostrarAJanela({ usaAApp: false, iPhone: false, agora: amanha, guardada: agora })).toBe(true);
    expect(deveMostrarAJanela({ usaAApp: false, iPhone: false, agora: amanha, guardada: amanha })).toBe(false);
  });

  it("o dia conta-se em Lisboa: 23h30 e 00h30 de Lisboa são dias diferentes", () => {
    expect(marcaDaJanela(1, new Date("2026-11-29T23:30:00Z")).dia).toBe("2026-11-29");
    expect(marcaDaJanela(1, new Date("2026-11-30T00:30:00Z")).dia).toBe("2026-11-30");
  });

  it("quem usa a app (abriu-a nos últimos 14 dias) não a vê, nem a ligação fixa", () => {
    expect(deveMostrarAJanela({ usaAApp: true, iPhone: false, agora, guardada: null })).toBe(false);
    expect(mostraALigacaoFixa({ usaAApp: true, iPhone: false })).toBe(false);
    expect(usaAAppPro(new Date("2026-11-20T10:00:00Z"), HOJE)).toBe(true);
    expect(usaAAppPro(new Date("2026-10-01T10:00:00Z"), HOJE)).toBe(false);
    expect(usaAAppPro(null, HOJE)).toBe(false);
  });

  it("no iPhone (onde a app não existe) não se pede para instalar", () => {
    expect(eIPhone("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(true);
    expect(eIPhone("Mozilla/5.0 (Linux; Android 10; SM-A105FN)")).toBe(false);
    expect(deveMostrarAJanela({ usaAApp: false, iPhone: true, agora, guardada: null })).toBe(false);
    expect(mostraALigacaoFixa({ usaAApp: false, iPhone: true })).toBe(false);
    expect(mostraALigacaoFixa({ usaAApp: false, iPhone: false })).toBe(true);
  });

  it("tokens antigos sem data e marcas estragadas não partem nada", () => {
    expect(idDaSessao(null)).toBe("sem");
    expect(lerMarcaDaJanela("lixo")).toBeNull();
    expect(lerMarcaDaJanela(null)).toBeNull();
    expect(lerMarcaDaJanela(JSON.stringify(agora))).toEqual(agora);
  });

  it("o servidor diz se usa a app (appAbertaEm) e de quando é a sessão, sem tokens", () => {
    expect(ROTA_DO_DISPOSITIVO).toContain("usaAApp = usaAAppPro(await appAbertaEmDe(sessao.providerId), new Date());");
    expect(ROTA_DO_DISPOSITIVO).toContain("sessao: sessao.emitidoEm ?? null");
    expect(ROTA_DO_DISPOSITIVO).toContain('temApp: aparelhosDaApp(subs, "pro").length > 0');
  });

  it("o painel guarda a marca quando a mostra e lê a regra pura", () => {
    expect(CONVITE).toContain("deveMostrarAJanela({ usaAApp, iPhone, agora, guardada })");
    expect(CONVITE).toContain("localStorage.setItem(CHAVE_DA_JANELA, JSON.stringify(agora));");
  });
});

describe("os botões da janela", () => {
  it("o texto é o aprovado", () => {
    expect(JANELA_DA_APP_PRO.titulo).toBe("A CLYON Pro passa a ser só na app");
    expect(JANELA_DA_APP_PRO.texto).toBe(
      "Por pouco tempo ainda pode usar o site. No próximo ano, os pedidos só chegam pela app CLYON Pro. Instale-a hoje: é grátis e demora poucos minutos.",
    );
    expect(JANELA_DA_APP_PRO.instalar).toBe("Instalar a app agora");
    expect(JANELA_DA_APP_PRO.passoAPasso).toBe("Como instalar, passo a passo");
    expect(JANELA_DA_APP_PRO.maisTarde).toBe("Lembrar mais tarde");
    expect(LIGACAO_FIXA).toBe("Como instalar a app");
  });

  it("«Instalar» é a Play no navegador (https, nunca market://), numa aba nova", () => {
    expect(LINK_PARA_INSTALAR).toBe(LINK_DO_TESTE_DA_APP_PRO);
    expect(LINK_PARA_INSTALAR.startsWith("https://play.google.com/")).toBe(true);
    expect(CONVITE).not.toContain("market://");
    expect(PAGINA).not.toContain("market://");
    const instalar = CONVITE.slice(CONVITE.indexOf("href={LINK_PARA_INSTALAR}"), CONVITE.indexOf("{JANELA_DA_APP_PRO.instalar}"));
    expect(instalar).toContain('target="_blank"');
    expect(instalar).toContain('rel="noopener noreferrer"');
  });

  it("o passo a passo e a ligação fixa vão à mesma página", () => {
    expect(CAMINHO_DOS_PASSOS).toBe("/app-pro/passo-a-passo");
    expect(CONVITE.match(/href=\{CAMINHO_DOS_PASSOS\}/g)?.length).toBe(2);
  });

  it("fica por baixo da aceitação dos Termos (z-50 < z-[60])", () => {
    expect(CONVITE).toContain("fixed inset-0 z-50");
    expect(ler("src/app/profissionais/painel/AceitarOsTermos.tsx")).toContain("z-[60]");
  });
});

describe("a página dos passos", () => {
  it("cinco passos, pela ordem pedida, e o «não disponível no seu país»", () => {
    expect(PASSOS_DA_APP_PRO.map((p) => p.titulo)).toEqual([
      "Pegue no seu telemóvel Android",
      "Veja qual é o Gmail da Play Store",
      "Carregue em «Tornar-se testador»",
      "Instale a app",
      "Abra a app e entre",
    ]);
    expect(PASSOS_DA_APP_PRO[3].frases.join(" ")).toContain("«Transferir da Google Play»");
    expect(PASSOS_DA_APP_PRO[3].frases.join(" ")).toContain("«Instalar»");
    expect(PASSOS_DA_APP_PRO[4].frases.join(" ")).toContain("o mesmo email e a mesma palavra-passe do site");
    expect(NAO_DISPONIVEL_NO_PAIS.titulo).toContain("«Este item não está disponível no seu país»");
  });

  it("o botão da Play abre noutra aba; o Gmail manda-se pela /app-pro", () => {
    expect(PASSOS_DA_APP_PRO[2].botao).toEqual({ rotulo: "Abrir a página da app", href: LINK_DO_TESTE_DA_APP_PRO, foraDoSite: true });
    expect(PASSOS_DA_APP_PRO[1].botao?.href).toBe("/app-pro?passo=2");
    expect(PAGINA).toContain('target="_blank"');
    expect(PAGINA).toContain('rel="noopener noreferrer"');
  });

  it("fora do Google e sem o cabeçalho do site", () => {
    expect(PAGINA).toContain("robots: { index: false, follow: false }");
    expect(ler("src/components/SiteChrome.tsx")).toContain('pathname.startsWith(`${route}/`)');
  });

  it("PDF pela impressão, email da conta e WhatsApp da CLYON", () => {
    expect(BOTOES).toContain("window.print()");
    expect(BOTOES).toContain("Guardar estes passos (PDF)");
    expect(BOTOES).toContain("Enviar estes passos para o meu email");
    expect(BOTOES).toContain("Pedir ajuda pelo WhatsApp");
    expect(TEXTO_DO_PEDIDO_DE_AJUDA).toBe("Olá! Preciso de ajuda para instalar a app CLYON Pro.");
    expect(WHATSAPP_DA_AJUDA).toBe(
      `https://wa.me/351931632622?text=${encodeURIComponent("Olá! Preciso de ajuda para instalar a app CLYON Pro.")}`,
    );
  });

  it("o email vai só para a conta da sessão, quando ele carrega, com limite", () => {
    expect(ROTA_DO_EMAIL).toContain("sessaoActivaDoProfissional(tokenDoProfissional(req))");
    expect(ROTA_DO_EMAIL).toContain("const para = conta?.emailDaConta ?? null;");
    expect(ROTA_DO_EMAIL).not.toContain("req.json()");
    expect(ROTA_DO_EMAIL).toContain('limitarPorConta("passos-da-app-pro"');
  });

  it("o email leva os mesmos passos, o link da Play e o caminho de volta", () => {
    const t = textoDoEmailDosPassos();
    for (const p of PASSOS_DA_APP_PRO) expect(t).toContain(p.titulo);
    expect(t).toContain(LINK_DO_TESTE_DA_APP_PRO);
    expect(t).toContain("https://clyon.pt/app-pro/passo-a-passo");
    expect(t).toContain(WHATSAPP_DA_AJUDA);
  });
});

describe("a língua", () => {
  const tudo = [
    JSON.stringify(JANELA_DA_APP_PRO),
    JSON.stringify(PASSOS_DA_APP_PRO),
    JSON.stringify(NAO_DISPONIVEL_NO_PAIS),
    textoDoEmailDosPassos(),
    PAGINA,
    BOTOES,
  ].join("\n");

  it("sem Black Friday, sem datas inventadas, sem promessas novas", () => {
    expect(tudo).not.toMatch(/black\s*friday|sexta-feira negra/i);
    expect(tudo).not.toMatch(/\b(janeiro|fevereiro|março|1 de|31 de)\b/i);
    expect(tudo).not.toMatch(/\b20(26|27)\b/);
    expect(tudo).not.toMatch(/próprio dia|garantid/i);
  });

  it("ao parceiro não se diz «profissional» nos textos que ele lê", () => {
    const textos = [JSON.stringify(JANELA_DA_APP_PRO), JSON.stringify(PASSOS_DA_APP_PRO), textoDoEmailDosPassos()].join("\n");
    expect(textos).not.toMatch(/profissional/i);
  });
});
