import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * d153 (CEO e dono, 29-11-2026) — A APP DE CLIENTE NA MESMA CAMADA DAS
 * LEITURAS (`src/lib/leituras-guardadas.ts`, testada em
 * `app-pro-d153-leituras-guardadas.test.ts`). O Perfil abria com os campos
 * vazios e enchia-se 1–2 s depois: agora abre com a conta da última vez, e
 * depois de «Guardar» a conta relê-se para todos os ecrãs.
 */

const cru = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const semNotas = (f: string) =>
  cru(f)
    .replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s+/g, " ");

describe("d153 — app de cliente: dados guardados e actualizados depois de gravar", () => {
  it("o Perfil lê a conta e a carteira pela camada, sem começar vazio", () => {
    const s = semNotas("app-cliente/src/app/(app)/perfil.tsx");
    expect(s).toContain("useLeitura<Conta>(CHAVES.conta)");
    expect(s).toContain("useLeitura<Carteira>(CHAVES.carteira)");
    expect(s).toContain("useState<Record<string, string>>(() => camposDaConta(conta))");
    expect(s).not.toContain('pedir<{ user?: Conta }>("/api/users/me")');
    expect(s).not.toContain("useState<Conta | null>(null)");
  });

  it("depois de «Guardar», a conta relê-se (d155: pela função de depois de gravar, com o «Guardado»)", () => {
    const s = semNotas("app-cliente/src/app/(app)/perfil.tsx");
    const guardar = s.slice(s.indexOf("async function guardar()"), s.indexOf("async function mudarNotificacao"));
    // Os campos deixam de estar «sujos» antes de a conta relida chegar, para a seguirem.
    expect(guardar.indexOf("sujo.current = false;")).toBeGreaterThan(-1);
    expect(guardar.indexOf("sujo.current = false;")).toBeLessThan(guardar.indexOf("gravouComSucesso({ reler: lerConta, voltar: false });"));
  });

  it("os campos seguem a conta enquanto ele não escreve", () => {
    const s = semNotas("app-cliente/src/app/(app)/perfil.tsx");
    expect(s).toContain("if (!sujo.current) setF(camposDaConta(conta));");
    expect(s).toMatch(/const campo = \(k: string\) => \(v: string\) => \{ sujo\.current = true;/);
  });

  it("na primeira vez, os contornos dos campos em vez de nada", () => {
    expect(semNotas("app-cliente/src/app/(app)/perfil.tsx")).toContain("<ContornosDaConta />");
    expect(semNotas("app-cliente/src/componentes/ui.tsx")).toContain("export function ContornoDoCampo()");
  });

  it("o novo pedido usa a mesma conta da camada", () => {
    const s = semNotas("app-cliente/src/componentes/NovoPedido.tsx");
    expect(s).toContain("leituras.ultima<Conta>(CHAVES.conta)");
    expect(s).toContain("lerConta()");
  });

  it("um pedido aberto guarda-se (com conta, nunca do convidado) e abre cheio", () => {
    const s = semNotas("app-cliente/src/componentes/VistaDoPedido.tsx");
    expect(s).toContain("if (!convidado) leituras.pousar(CHAVES.pedido(pedidoId), lido);");
    expect(s).toMatch(/const guardado = convidado \|\| !Number\.isInteger\(pedidoId\) \? null :/);
  });

  it("a lista dos pedidos aparece logo, e a do site substitui-a", () => {
    const s = semNotas("app-cliente/src/estado/Pedidos.tsx");
    expect(s).toContain("if (!vivo || !guardada || anterior.current) return;");
  });

  it("sair ou trocar de conta esquece as leituras", () => {
    const g = semNotas("app-cliente/src/lib/guardado.ts");
    const apagar = g.slice(g.indexOf("export function apagarTudoDaConta()"));
    expect(apagar.slice(0, apagar.indexOf("}") + 1)).toContain("leituras.esquecerTudo();");
    expect(semNotas("app-cliente/src/estado/Sessao.tsx")).toContain("apagarTudoDaConta();");
  });

  it("ao abrir com sessão, traz do telemóvel e começa a ler a conta com o logotipo no ecrã (no máximo 1 s)", () => {
    const s = semNotas("app-cliente/src/estado/Sessao.tsx");
    expect(s).toContain("await leituras.doTelemovel(CHAVES_DO_ARRANQUE); lerAContaAoArrancar();");
    const l = semNotas("app-cliente/src/app/_layout.tsx");
    expect(l).toContain("SplashScreen.preventAutoHideAsync()");
    expect(l).toContain("const LOGOTIPO_NO_MAXIMO_MS = 1000;");
    expect(l).toContain("<LogotipoAteHaverDados ligado={ligado} />");
  });

  it("a camada não toca no cofre, e a app não ganha pacotes", () => {
    expect(semNotas("app-cliente/src/lib/leituras.ts")).not.toMatch(/secure-store|SecureStore|lerToken|guardarToken/);
    const pacote = JSON.parse(cru("app-cliente/package.json")) as { dependencies: Record<string, string> };
    expect(Object.keys(pacote.dependencies)).toEqual(expect.arrayContaining(["expo-file-system", "expo-splash-screen"]));
  });
});
