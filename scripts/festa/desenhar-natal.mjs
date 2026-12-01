// As imagens do Natal (d173c): desenha-as no Chrome sem janela (desenhar-natal.html)
// e grava-as em WebP em public/festa/, em dois tamanhos (computador e telemóvel).
// Uso: node scripts/festa/desenhar-natal.mjs [pasta-dos-png]
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const raiz = resolve(aqui, "../..");
const require = createRequire(join(raiz, "package.json"));
// O sharp vem com o Next (não é dependência directa).
const sharp = require(require.resolve("sharp", { paths: [dirname(require.resolve("next/package.json"))] }));

const pastaPng = resolve(process.argv[2] || join(tmpdir(), "clyon-festa-png"));
mkdirSync(pastaPng, { recursive: true });
const destino = join(raiz, "public", "festa");
mkdirSync(destino, { recursive: true });

const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const perfil = join(tmpdir(), `chrome-desenho-${process.pid}`);
const porta = 9700 + (process.pid % 200);
const chrome = spawn(CHROME, ["--headless=new", `--remote-debugging-port=${porta}`, `--user-data-dir=${perfil}`, "--no-first-run", "about:blank"]);
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
let lista = [];
for (let i = 0; i < 60 && !lista.find((t) => t.type === "page"); i++) {
  try {
    lista = await (await fetch(`http://127.0.0.1:${porta}/json/list`)).json();
  } catch {}
  await espera(200);
}
const ws = new WebSocket(lista.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pend = new Map();
ws.addEventListener("message", (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pend.has(d.id)) {
    pend.get(d.id)(d);
    pend.delete(d.id);
  }
});
const cdp = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const avaliar = async (expr) => (await cdp("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true })).result?.result?.value;

await cdp("Page.navigate", { url: pathToFileURL(join(aqui, "desenhar-natal.html")).href });
for (let i = 0; i < 240; i++) {
  if ((await avaliar("document.title")) === "pronto") break;
  await espera(500);
}
const erro = await avaliar("window.__saidas ? '' : String(window.__erro || 'sem saídas')");
if (erro) throw new Error(erro);
console.log("desenhado em", await avaliar("window.__tempo"), "ms");
const nomes = await avaliar("Object.keys(window.__saidas)");
for (const n of nomes) {
  const url = await avaliar(`window.__saidas[${JSON.stringify(n)}]`);
  writeFileSync(join(pastaPng, `${n}.png`), Buffer.from(url.split(",")[1], "base64"));
}
ws.close();
chrome.kill();
await espera(400);
try { rmSync(perfil, { recursive: true, force: true }); } catch {}

/* Os tamanhos: o maior para o computador (ecrãs de alta densidade), o menor para o telemóvel. */
const TAMANHOS = {
  "ramo-canto": [880, 440],
  "ramo-canto-alto": [400, 200],
  "ramo-baixo": [880, 440],
  "ramo-baixo-alto": [400, 200],
  "arvore-presentes": [800, 400],
};
for (const [nome, larguras] of Object.entries(TAMANHOS)) {
  for (const l of larguras) {
    const f = join(destino, `${nome}-${l}.webp`);
    // As grandes um pouco mais comprimidas: cada ficheiro fica abaixo dos 120 KB (teste d173c).
    const qualidade = Number(process.env.QUALIDADE || (l >= 800 ? 56 : 76));
    await sharp(join(pastaPng, `${nome}.png`)).resize({ width: l }).webp({ quality: qualidade, alphaQuality: 80, effort: 6, smartSubsample: true }).toFile(f);
    console.log(`${nome}-${l}.webp`, Math.round(statSync(f).size / 1024), "KB");
  }
}
console.log("PNG em", pastaPng);
