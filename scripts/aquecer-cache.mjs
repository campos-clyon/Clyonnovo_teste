#!/usr/bin/env node
/*
 * AQUECER A CACHE DEPOIS DE CADA PUBLICAÇÃO — d177 (01-12-2026).
 *
 * Cada publicação na Vercel deixa a cache das páginas vazia, e o primeiro
 * pedido a cada página é gerado de novo (medido a 01-12: / 4,4 s,
 * /recolha-monos-lisboa 3,1 s; com a cache cheia, 0,1 s). Quem apanha esse
 * primeiro pedido é muitas vezes o Googlebot. Este script pede, uma a uma e
 * espaçadas, as páginas do sitemap com prioridade de 0,9 para cima — as que
 * mais contam —, para a cache já estar cheia quando chegar alguém.
 *
 * Regras:
 *   · um pedido de cada vez, com pelo menos 1 s entre eles (rajadas disparam o
 *     «Vercel Security Checkpoint»);
 *   · um user-agent que diz quem é (a CLYON);
 *   · a primeira resposta 403 ou 429 pára tudo — não se insiste;
 *   · nunca falha a acção por uma página lenta: o resultado é para ler.
 *
 * Uso: node scripts/aquecer-cache.mjs [--site https://clyon.pt] [--minimo 0.9] [--intervalo 1200] [--maximo 80]
 * Corre no GitHub Actions (.github/workflows/aquecer-cache.yml) quando a Vercel
 * dá a publicação da produção como pronta. Sem segredos.
 */

const arg = (nome, omissao) => {
  const i = process.argv.indexOf(`--${nome}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : omissao;
};

const SITE = arg("site", "https://clyon.pt").replace(/\/$/, "");
const PRIORIDADE_MINIMA = Number(arg("minimo", "0.9"));
const INTERVALO_MS = Math.max(1000, Number(arg("intervalo", "1200")));
const MAXIMO = Number(arg("maximo", "80"));
export const USER_AGENT = "CLYON-aquecer-cache/1.0 (+https://clyon.pt; publicacao da CLYON)";

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** As páginas do sitemap com prioridade ≥ mínimo, da maior para a menor (a inicial primeiro). */
export function paginasDoSitemap(xml, minimo = PRIORIDADE_MINIMA) {
  const paginas = [];
  for (const bloco of xml.match(/<url>[\s\S]*?<\/url>/g) ?? []) {
    const loc = bloco.match(/<loc>\s*([^<\s]+)\s*<\/loc>/)?.[1];
    const prioridade = Number(bloco.match(/<priority>\s*([\d.]+)\s*<\/priority>/)?.[1] ?? "0");
    if (loc && prioridade >= minimo) paginas.push({ loc, prioridade });
  }
  return paginas.sort((a, b) => b.prioridade - a.prioridade);
}

async function pedir(url) {
  const inicio = Date.now();
  try {
    const r = await fetch(url, { headers: { "user-agent": USER_AGENT, accept: "text/html" }, redirect: "manual" });
    // Ler o corpo todo: é assim que a página fica gerada e guardada.
    await r.arrayBuffer();
    return { estado: r.status, ms: Date.now() - inicio, cache: r.headers.get("x-vercel-cache") ?? "-" };
  } catch (e) {
    return { estado: 0, ms: Date.now() - inicio, cache: "-", erro: String(e?.message ?? e) };
  }
}

async function main() {
  const sm = await fetch(`${SITE}/sitemap.xml`, { headers: { "user-agent": USER_AGENT } });
  if (sm.status !== 200) {
    console.log(`sitemap: ${sm.status} — nada a aquecer.`);
    return;
  }
  const xml = await sm.text();
  const paginas = paginasDoSitemap(xml).slice(0, MAXIMO);
  console.log(`${paginas.length} páginas com prioridade ≥ ${PRIORIDADE_MINIMA}, uma a cada ${INTERVALO_MS} ms.`);

  const primeiro = new Map();
  let lentas = 0;
  for (const { loc } of paginas) {
    await esperar(INTERVALO_MS);
    const r = await pedir(loc);
    primeiro.set(loc, r);
    if (r.ms > 1500) lentas++;
    console.log(`${String(r.estado).padStart(3)}  ${String(r.ms).padStart(5)} ms  ${r.cache.padEnd(5)}  ${loc}${r.erro ? `  (${r.erro})` : ""}`);
    if (r.estado === 403 || r.estado === 429) {
      console.log("A Vercel recusou o pedido (403/429): pára aqui, sem insistir.");
      break;
    }
  }

  // O antes e o depois das duas páginas medidas no relatório de 01-12.
  console.log("\nAntes (o primeiro pedido, a frio) e depois (outra vez, com a cache cheia):");
  for (const caminho of ["", "/recolha-monos-lisboa"]) {
    const url = `${SITE}${caminho}`;
    const antes = primeiro.get(url);
    if (!antes || antes.estado !== 200) continue;
    await esperar(INTERVALO_MS);
    const depois = await pedir(url);
    console.log(`${caminho || "/"}: ${antes.ms} ms → ${depois.ms} ms (${depois.cache})`);
  }
  console.log(`\n${primeiro.size} pedidas; ${lentas} acima de 1,5 s no primeiro pedido.`);
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith("aquecer-cache.mjs")) {
  main().catch((e) => {
    // Nunca chumbar a acção: aquecer é uma ajuda, não uma verificação.
    console.log(`Erro a aquecer: ${String(e?.message ?? e)}`);
  });
}
