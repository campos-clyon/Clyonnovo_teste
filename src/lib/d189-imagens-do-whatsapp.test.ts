/**
 * d189 (02-12-2026): as imagens que saem pelo WhatsApp só vêm de sítios da
 * CLYON — o site (clyon.pt) e o Vercel Blob público. Dos dois lados: o site
 * não as põe na fila nem as manda à Meta, e a ponte não as vai buscar.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ANFITRIOES_DAS_IMAGENS_DO_WHATSAPP,
  SUFIXOS_DAS_IMAGENS_DO_WHATSAPP,
  urlDeImagemDoWhatsApp,
} from "./imagens-do-whatsapp";
import { SITE_DAS_IMAGENS, VIATURAS, urlDaImagemDaViatura } from "./viaturas";

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const ACEITES = [
  "https://clyon.pt/viaturas/carrinha-10m3.png",
  "https://www.clyon.pt/viaturas/carrinha-16m3.png",
  "https://abc123.public.blob.vercel-storage.com/pedidos/foto.jpg",
  "https://CLYON.PT/viaturas/x.png",
  "https://clyon.pt:443/x.png",
];

const RECUSADOS = [
  "http://clyon.pt/viaturas/carrinha-10m3.png",
  "https://clyon.pt.exemplo.com/x.png",
  "https://exemploclyon.pt/x.png",
  "https://exemplo.pt/a.jpg",
  "https://public.blob.vercel-storage.com/x.png",
  "https://abc.blob.vercel-storage.com/x.png",
  "https://evil.com/.public.blob.vercel-storage.com/x.png",
  "https://utilizador:senha@clyon.pt/x.png",
  "https://clyon.pt:8443/x.png",
  "https://127.0.0.1/x.png",
  "https://localhost/x.png",
  "javascript:alert(1)",
  "data:image/png;base64,AAAA",
  "",
  "não é endereço",
];

describe("d189 — a lista do site", () => {
  it("aceita só https do site e do Vercel Blob público", () => {
    for (const u of ACEITES) expect(urlDeImagemDoWhatsApp(u), u).not.toBeNull();
    for (const u of RECUSADOS) expect(urlDeImagemDoWhatsApp(u), u).toBeNull();
    expect(urlDeImagemDoWhatsApp(undefined)).toBeNull();
    expect(urlDeImagemDoWhatsApp(42)).toBeNull();
  });

  it("a lista é exactamente esta (mudar é decisão, não acidente)", () => {
    expect([...ANFITRIOES_DAS_IMAGENS_DO_WHATSAPP]).toEqual(["clyon.pt", "www.clyon.pt"]);
    expect([...SUFIXOS_DAS_IMAGENS_DO_WHATSAPP]).toEqual([".public.blob.vercel-storage.com"]);
  });

  it("as imagens das viaturas (o único envio de hoje) passam", () => {
    expect(urlDeImagemDoWhatsApp(SITE_DAS_IMAGENS + "/x.png")).not.toBeNull();
    for (const v of VIATURAS) expect(urlDeImagemDoWhatsApp(urlDaImagemDaViatura(v))).not.toBeNull();
  });

  it("o envio de imagem do site passa pela lista antes da Meta e da fila", () => {
    const f = ler("src/lib/whatsapp-cloud.ts");
    const i = f.indexOf("export async function enviarImagemManualWhatsApp(");
    expect(i).toBeGreaterThan(-1);
    const bloco = f.slice(i, f.indexOf("export function assinaturaValida(", i));
    const guarda = bloco.indexOf("urlDeImagemDoWhatsApp(url)");
    expect(guarda).toBeGreaterThan(-1);
    expect(guarda).toBeLessThan(bloco.indexOf("enviarPelaMeta()"));
    expect(guarda).toBeLessThan(bloco.indexOf("guardarImagemNaFilaWhatsApp("));
  });
});

describe("d189 — a ponte", () => {
  const ponte = ler("ponte-whatsapp/index.js");

  const lista = (nome: string): string[] => {
    const m = ponte.match(new RegExp(`const ${nome} = \\[([^\\]]*)\\];`));
    expect(m, nome).not.toBeNull();
    return [...m![1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  };

  it("tem a MESMA lista do site", () => {
    expect(lista("ANFITRIOES_DAS_IMAGENS")).toEqual([...ANFITRIOES_DAS_IMAGENS_DO_WHATSAPP]);
    expect(lista("SUFIXOS_DAS_IMAGENS")).toEqual([...SUFIXOS_DAS_IMAGENS_DO_WHATSAPP]);
  });

  it("a função da ponte decide como a do site", () => {
    const i = ponte.indexOf("function imagemDeSitioPermitido(");
    expect(i).toBeGreaterThan(-1);
    const fim = ponte.indexOf("async function buscarImagem(", i);
    expect(fim).toBeGreaterThan(i);
    const fonte = ponte.slice(i, fim);
    const decide = new Function(
      "ANFITRIOES_DAS_IMAGENS",
      "SUFIXOS_DAS_IMAGENS",
      `${fonte}; return imagemDeSitioPermitido;`,
    )(lista("ANFITRIOES_DAS_IMAGENS"), lista("SUFIXOS_DAS_IMAGENS")) as (u: string) => boolean;
    for (const u of ACEITES) expect(decide(u), u).toBe(true);
    for (const u of RECUSADOS) expect(decide(u), u).toBe(false);
  });

  it("buscarImagem recusa antes de ir buscar, e não segue redireccionamentos", () => {
    const i = ponte.indexOf("async function buscarImagem(");
    const bloco = ponte.slice(i, ponte.indexOf("async function enviarImagem(", i));
    const guarda = bloco.indexOf("imagemDeSitioPermitido(url)");
    expect(guarda).toBeGreaterThan(-1);
    expect(guarda).toBeLessThan(bloco.indexOf("await fetch("));
    expect(bloco).toMatch(/redirect:\s*"error"/);
  });
});
