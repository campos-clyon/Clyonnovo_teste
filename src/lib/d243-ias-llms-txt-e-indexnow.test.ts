import { describe, it, expect } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

import { textoDoLlmsTxt, PAGINAS_DO_LLMS_TXT } from "./llms-txt";
import { SEM_PARCEIROS, REFERENCIA_DA_MUDANCA } from "./preco-publico-das-mudancas";
import { MOVEIS_POR_PECA, PECA_GRANDE, precoDeReferencia, esvaziamentoComOIvaAoLado } from "./preco-de-referencia";
import { ESVAZIAMENTO_POR_TIPOLOGIA } from "./precos-publicos";
import { PROMESSA_DO_PRAZO } from "./promessas-publicas";
import { TELEFONE_DA_CLYON_LEGIVEL } from "./telefone-da-clyon";
import { letraDoCanal, nomeDoAssistenteDeIA, NOMES_DOS_ASSISTENTES_DE_IA } from "./codigo-de-origem";
import { canalDaOrigem } from "./canal-do-pedido";
import { origemDaEntrada } from "./origem-da-visita";
import { lerOrigemDaCandidatura } from "./origem-da-candidatura";

// relógio: datas explícitas
/*
 * d243 (06-12-2026, CEO e dono): o /llms.txt com os preços das fontes únicas,
 * os assistentes de IA reconhecidos pelo nome, o aviso ao IndexNow depois de
 * cada publicação e a página das mudanças baratas a responder «quanto custa».
 *
 * Os testes que leem código seguem a memória «testes que leem o código-fonte»:
 * CRLF fora antes de procurar.
 */
const RAIZ = join(__dirname, "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8").replace(/\r\n/g, "\n");

const AGORA = new Date("2026-12-06T15:00:00Z");
const QUANDO = AGORA.toISOString();
const TEXTO = textoDoLlmsTxt(SEM_PARCEIROS, AGORA);

describe("d243 — o /llms.txt fala a língua do site", () => {
  it("os preços saem das fontes únicas, pelas frases das páginas", () => {
    expect(TEXTO).toContain(MOVEIS_POR_PECA);
    expect(TEXTO).toContain(PECA_GRANDE);
    expect(TEXTO).toContain(precoDeReferencia("recolha_monos")!);
    expect(TEXTO).toContain(precoDeReferencia("manutencao_casa")!);
    for (const t of ESVAZIAMENTO_POR_TIPOLOGIA) expect(TEXTO).toContain(esvaziamentoComOIvaAoLado(t.chave));
    // Sem parceiros na lista, a referência da tabela das mudanças.
    expect(TEXTO).toContain(REFERENCIA_DA_MUDANCA);
    expect(TEXTO.match(/mínimo de \d+ horas/g)).toHaveLength(1);
    expect(TEXTO).toContain(PROMESSA_DO_PRAZO);
    expect(TEXTO).toContain(TELEFONE_DA_CLYON_LEGIVEL);
    expect(TEXTO).toContain("Atualizado a 06/12/2026");
  });

  it("cada linha com euros diz o IVA, e nunca o «sem IVA» sozinho", () => {
    for (const linha of TEXTO.split("\n").filter((l) => l.includes("€"))) {
      expect(linha, linha).toMatch(/com IVA/);
    }
    expect(TEXTO).not.toMatch(/\bsem IVA\b/i);
  });

  it("não diz o que a CLYON não promete nem o que não se divulga", () => {
    const proibidas: RegExp[] = [
      /entulho/i,
      /contentor/i,
      /big ?bags?/i,
      /pr[óo]prio dia/i,
      /mesmo dia/i,
      /nossa equipa/i,
      /\blevamos\b/i,
      /\d+\s?%/, // nem taxas nem percentagens internas
      /40\s?(–|-|a)\s?70/, // o preço antigo da recolha
      /limpeza de (casas|quintais)/i,
      /montagem de m[óo]veis/i,
      /constru[çc][ãa]o civil/i,
    ];
    for (const r of proibidas) expect(TEXTO, String(r)).not.toMatch(r);
    // Quem faz o trabalho é o parceiro escolhido.
    expect(TEXTO).toMatch(/feito pelo parceiro que o cliente escolhe/);
  });

  it("as páginas que indica estão todas no sitemap", () => {
    const sitemap = ler("src/app/sitemap.ts");
    for (const p of PAGINAS_DO_LLMS_TXT) {
      if (p.caminho === "/") continue;
      expect(sitemap, p.caminho).toContain("${SITE_URL}" + p.caminho + "`");
    }
  });

  it("a rota serve o texto da lib, em texto simples, com o preço das mudanças de hoje", () => {
    const rota = ler("src/app/llms.txt/route.ts");
    expect(rota).toContain("textoDoLlmsTxt(await precoPublicoDasMudancas()");
    expect(rota).toContain("text/plain; charset=utf-8");
  });
});

describe("d243 — os assistentes de IA, cada um pelo nome", () => {
  const CASOS: Array<[string, string]> = [
    ["chatgpt.com", "ChatGPT"],
    ["chat.openai.com", "ChatGPT"],
    ["perplexity.ai", "Perplexity"],
    ["www.perplexity.ai", "Perplexity"],
    ["gemini.google.com", "Gemini"],
    ["bard.google.com", "Gemini"],
    ["copilot.microsoft.com", "Copilot"],
    ["copilot.com", "Copilot"],
    ["claude.ai", "Claude"],
    ["chat.deepseek.com", "DeepSeek"],
    ["deepseek.com", "DeepSeek"],
    ["meta.ai", "Meta AI"],
    ["www.meta.ai", "Meta AI"],
    ["grok.com", "Grok"],
    ["x.ai", "Grok"],
    ["you.com", "You.com"],
    ["phind.com", "Phind"],
    ["poe.com", "Poe"],
    ["chat.mistral.ai", "Mistral"],
  ];

  it.each(CASOS)("%s → «Outro site · %s»", (site, nome) => {
    expect(nomeDoAssistenteDeIA(site)).toBe(nome);
    expect(letraDoCanal({ utm_source: site, utm_medium: "referral", quando: QUANDO })).toBe("O");
    expect(canalDaOrigem({ utm_source: site, utm_medium: "referral" })).toBe(`Outro site · ${nome}`);
  });

  it("a visita que chega de um assistente (pelo referrer) fica com o nome dele", () => {
    const o = origemDaEntrada("", "https://chat.deepseek.com/a/chat/s/abc", "/recolha-de-moveis", AGORA);
    expect(o).not.toBeNull();
    expect(letraDoCanal(o)).toBe("O");
    expect(canalDaOrigem(o)).toBe("Outro site · DeepSeek");
    // O ChatGPT junta «utm_source=chatgpt.com» às ligações.
    const c = origemDaEntrada("?utm_source=chatgpt.com", "", "/precos", AGORA);
    expect(canalDaOrigem(c)).toBe("Outro site · ChatGPT");
  });

  it("na candidatura, «por DeepSeek» em vez do domínio", () => {
    const linha = lerOrigemDaCandidatura({ codigo: "O0", utm_source: "chat.deepseek.com", referrer: "chat.deepseek.com" } as never);
    expect(linha).toContain("por DeepSeek");
  });

  it("o resto não muda: o Google e os motores são pesquisa, um site qualquer fica pelo nome do site", () => {
    expect(nomeDoAssistenteDeIA("google.com")).toBeNull();
    expect(nomeDoAssistenteDeIA("bing.com")).toBeNull();
    expect(nomeDoAssistenteDeIA("youtube.com")).toBeNull();
    expect(nomeDoAssistenteDeIA("notmeta.ai.example.pt")).toBeNull();
    expect(letraDoCanal({ utm_source: "google", utm_medium: "organic", quando: QUANDO })).toBe("G");
    expect(letraDoCanal({ utm_source: "bing.com", utm_medium: "organic", quando: QUANDO })).toBe("G");
    expect(canalDaOrigem({ utm_source: "olx.pt", utm_medium: "referral" })).toBe("olx.pt");
  });

  it("cada domínio da lista é único e tem nome", () => {
    const dominios = NOMES_DOS_ASSISTENTES_DE_IA.map(([d]) => d);
    expect(new Set(dominios).size).toBe(dominios.length);
    for (const [, nome] of NOMES_DOS_ASSISTENTES_DE_IA) expect(nome.trim()).not.toBe("");
  });
});

describe("d243 — o IndexNow corre sozinho depois de cada publicação", () => {
  const wf = ler(".github/workflows/indexnow.yml");

  it("corre quando a publicação da produção fica pronta, com as páginas mudadas", () => {
    expect(wf).toContain("deployment_status:");
    expect(wf).toContain("github.event.deployment_status.state == 'success'");
    expect(wf).toContain("github.event.deployment.environment == 'Production'");
    expect(wf).toContain("node scripts/indexnow.mjs --dias");
  });

  it("sem segredos: a chave é pública, e é a que o site publica", () => {
    expect(wf).not.toMatch(/secrets\./);
    const chave = ler("scripts/indexnow.mjs").match(/const CHAVE = "([0-9a-f]{32})"/)?.[1];
    expect(chave).toBeTruthy();
    expect(existsSync(join(RAIZ, "public", `${chave}.txt`))).toBe(true);
    expect(ler(`public/${chave}.txt`).trim()).toBe(chave);
  });
});

describe("d243 — /mudancas-baratas responde «quanto custa»", () => {
  const pagina = ler("src/app/mudancas-baratas/page.tsx");

  it("o título e o H1 dizem «quanto custa», e a resposta curta vem logo a seguir ao H1", () => {
    expect(pagina).toContain('const titulo = "Mudanças Baratas em Lisboa: quanto custa";');
    expect(pagina).toContain('const H1 = "Mudanças baratas em Lisboa: quanto custa";');
    const h1 = pagina.indexOf("{H1}</h1>");
    const resposta = pagina.indexOf("{resposta.hora}");
    expect(h1).toBeGreaterThan(0);
    expect(resposta).toBeGreaterThan(h1);
    expect(resposta - h1).toBeLessThan(600);
  });

  it("o preço sai das funções do preço público, nunca à mão", () => {
    expect(pagina).toContain("desdeDaListaEmTexto(preco)");
    expect(pagina).toContain("NA_REFERENCIA_DA_MUDANCA");
    expect(pagina).toContain("minimoEmTexto(preco)");
    expect(pagina).not.toMatch(/\b\d{2},\d{2} €/);
  });

  it("tem o que muda o preço, como funciona com os parceiros e a FAQ com FAQPage", () => {
    expect(pagina).toContain("O que muda o preço de uma mudança");
    expect(pagina).toContain("Como funciona com os parceiros");
    expect(pagina).toContain('"@type": "FAQPage"');
  });

  it("liga-se das páginas das mudanças", () => {
    expect(ler("src/app/mudancas/page.tsx")).toContain('href="/mudancas-baratas"');
    expect(ler("src/app/mudancas/[cidade]/page.tsx")).toContain('href: "/mudancas-baratas"');
    expect(ler("src/app/precos/mudancas/page.tsx")).toContain('href: "/mudancas-baratas"');
    expect(ler("src/components/mudancas/PaginaDeTipoDeMudanca.tsx")).toContain('href="/mudancas-baratas"');
  });
});
