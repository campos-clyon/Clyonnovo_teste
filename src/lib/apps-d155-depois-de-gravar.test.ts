import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  criarAvisosDoGuardado,
  depoisDeGravarComSucesso,
  GUARDADO_DURA_MS,
  TEXTO_DO_GUARDADO,
} from "./depois-de-gravar";

/**
 * d155 (29-11-2026) — DEPOIS DE GRAVAR, FECHA O TECLADO, MOSTRA «GUARDADO» E VOLTA.
 *
 * O caso do dono: na app Pro, em Conta › «Preços das mudanças», carregou em
 * «Gravar os preços»; apareceu «Guardado. Aparece na lista das mudanças com
 * estes preços.» e ficou no mesmo ecrã com o teclado do Android aberto.
 * Agora todos os ecrãs que gravam passam pela mesma função
 * (`depoisDeGravarComSucesso`, ligada em `componentes/Guardado.tsx` de cada app).
 */

const cru = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const semNotas = (f: string) =>
  cru(f)
    .replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s+/g, " ");

describe("d155 — a função de depois de gravar (src/lib/depois-de-gravar.ts)", () => {
  it("só «Guardado», durante 2,5 s", () => {
    expect(TEXTO_DO_GUARDADO).toBe("Guardado");
    expect(GUARDADO_DURA_MS).toBe(2500);
  });

  it("a ordem: fecha o teclado, relê por trás, mostra «Guardado» e volta", () => {
    const passos: string[] = [];
    depoisDeGravarComSucesso({
      fecharTeclado: () => passos.push("teclado"),
      reler: () => {
        passos.push("reler");
        return new Promise(() => {}); // nunca acaba: não se espera por ela
      },
      mostrar: (texto, duraMs) => passos.push(`mostrar ${texto} ${duraMs}`),
      voltar: () => passos.push("voltar"),
    });
    expect(passos).toEqual(["teclado", "reler", "mostrar Guardado 2500", "voltar"]);
  });

  it("sem `voltar`, o ecrã fica (o Perfil da app de cliente)", () => {
    const passos: string[] = [];
    depoisDeGravarComSucesso({ fecharTeclado: () => passos.push("teclado"), mostrar: () => passos.push("mostrar") });
    expect(passos).toEqual(["teclado", "mostrar"]);
  });

  it("um passo que falha não impede os outros, e uma releitura que falha não rebenta", async () => {
    const passos: string[] = [];
    depoisDeGravarComSucesso({
      fecharTeclado: () => {
        throw new Error("sem teclado");
      },
      reler: () => Promise.reject(new Error("sem rede")),
      mostrar: () => {
        throw new Error("sem faixa");
      },
      voltar: () => passos.push("voltar"),
    });
    await new Promise((r) => setTimeout(r, 0));
    expect(passos).toEqual(["voltar"]);
  });

  it("a faixa ouve os avisos, cada um com a sua vez, e deixa de ouvir", () => {
    const avisos = criarAvisosDoGuardado();
    const vistos: string[] = [];
    const parar = avisos.ouvir((a) => vistos.push(`${a.texto}/${a.duraMs}/${a.vez}`));
    avisos.ouvir(() => {
      throw new Error("uma faixa partida não estraga a gravação");
    });
    avisos.mostrar();
    avisos.mostrar();
    parar();
    avisos.mostrar();
    expect(vistos).toEqual(["Guardado/2500/1", "Guardado/2500/2"]);
  });

  it("é pura: sem imports (as duas apps importam-na por caminho relativo)", () => {
    expect(cru("src/lib/depois-de-gravar.ts")).not.toMatch(/^\s*import\s/m);
    expect(cru("src/lib/depois-de-gravar.ts")).not.toContain("process.env");
  });
});

/** Os ecrãs que gravam e voltam (true) e os que gravam no próprio ecrã (false). */
const ECRAS_DA_PRO: Record<string, boolean> = {
  "app-pro/src/app/conta/perfil.tsx": true,
  "app-pro/src/app/conta/servicos.tsx": true,
  "app-pro/src/app/conta/mudancas.tsx": true,
  "app-pro/src/app/conta/faturacao.tsx": true,
  "app-pro/src/app/conta/banco.tsx": true,
  "app-pro/src/app/conta/palavra-passe.tsx": true,
  "app-pro/src/app/conta/google.tsx": true,
  "app-pro/src/app/(app)/conta.tsx": false,
};

/** O pedaço de cada chamada: do `try {` antes dela até ao `} catch`. */
function pedacosDasChamadas(s: string): { tentativa: string; apanha: string }[] {
  const saida: { tentativa: string; apanha: string }[] = [];
  let i = s.indexOf("gravouComSucesso({");
  while (i >= 0) {
    const inicio = s.lastIndexOf("try {", i);
    const catchEm = s.indexOf("} catch", i);
    const fim = s.indexOf("} finally", catchEm);
    saida.push({ tentativa: s.slice(inicio, catchEm), apanha: s.slice(catchEm, fim < 0 ? undefined : fim) });
    i = s.indexOf("gravouComSucesso({", i + 1);
  }
  return saida;
}

describe("d155 — todos os ecrãs da Pro que gravam usam a mesma função", () => {
  it("cada ecrã que grava (PUT ou a palavra-passe) chama gravouComSucesso, uma vez por gravação", () => {
    const pastas = ["app-pro/src/app/conta", "app-pro/src/app/(app)"];
    const gravam: string[] = [];
    for (const p of pastas) {
      for (const n of readdirSync(join(process.cwd(), p)).filter((x) => x.endsWith(".tsx"))) {
        const f = `${p}/${n}`;
        const s = semNotas(f);
        const gravacoes = (s.match(/metodo: "PUT"/g) ?? []).length + (s.match(/pedirComSessaoNova</g) ?? []).length;
        if (gravacoes === 0) continue;
        gravam.push(f);
        expect((s.match(/gravouComSucesso\(\{/g) ?? []).length, f).toBe(gravacoes);
      }
    }
    // Nenhum ecrã que grava fica fora da lista (e a lista não tem ecrãs a mais).
    expect(gravam.sort()).toEqual(Object.keys(ECRAS_DA_PRO).sort());
  });

  it("só depois de o site responder, e nunca no erro (aí o ecrã fica e o erro aparece junto ao campo)", () => {
    for (const [f, volta] of Object.entries(ECRAS_DA_PRO)) {
      const s = semNotas(f);
      expect(s, f).toContain("const gravouComSucesso = useGravouComSucesso();");
      expect(s, f).toContain('import { useGravouComSucesso } from "../../componentes/Guardado";');
      const pedacos = pedacosDasChamadas(s);
      expect(pedacos.length, f).toBeGreaterThan(0);
      for (const { tentativa, apanha } of pedacos) {
        expect(tentativa, f).toMatch(/await (pedir|pedirComSessaoNova)[<(]/);
        expect(tentativa.indexOf("gravouComSucesso({"), f).toBeGreaterThan(tentativa.search(/await (pedir|pedirComSessaoNova)[<(]/));
        expect(tentativa, f).toContain(`voltar: ${volta}`);
        expect(apanha, f).not.toContain("gravouComSucesso");
      }
      // Ninguém fecha o teclado, volta ou diz «Guardado» por conta própria.
      expect(s, f).not.toContain("Keyboard.dismiss");
      expect(s, f).not.toContain("router.back()");
      expect(s, f).not.toMatch(/Guardado às|setGravadoAs|setGravado\(|setFeito\(true\)/);
    }
  });

  it("os formulários da conta relêem o perfil e a carteira pela mesma função (d153)", () => {
    for (const f of ["perfil", "servicos", "faturacao", "banco"]) {
      expect(semNotas(`app-pro/src/app/conta/${f}.tsx`), f).toContain("gravouComSucesso({ reler: aoGravar, voltar: true });");
    }
    expect(semNotas("app-pro/src/app/conta/mudancas.tsx")).toContain("gravouComSucesso({ reler: depoisDeGravar, voltar: true });");
    // Nos avisos no WhatsApp o interruptor muda antes do «Guardado»: relê-se e só depois se avisa.
    const conta = semNotas("app-pro/src/app/(app)/conta.tsx");
    expect(conta).toMatch(/await aoMudar\(\); gravouComSucesso\(\{ voltar: false \}\);/);
  });

  it("nos Preços das mudanças sai a frase longa da mensagem; o estado da lista fica no interruptor e a última gravação em letra pequena", () => {
    const s = semNotas("app-pro/src/app/conta/mudancas.tsx");
    expect(s).not.toContain("mensagemDeGravado");
    expect(s).toContain("dica={dicaDoInterruptor(podeAparecer && naLista, podeAparecer)}");
    expect(s).toContain("Última gravação: {dataEHoraEmLisboa(new Date(actualizadoEm))}");
  });

  it("a Pro liga a função ao teclado, ao router e à faixa; a faixa vive na raiz", () => {
    const g = semNotas("app-pro/src/componentes/Guardado.tsx");
    expect(g).toContain('from "../../../src/lib/depois-de-gravar"');
    expect(g).toContain("depoisDeGravarComSucesso({");
    expect(g).toContain("fecharTeclado: () => Keyboard.dismiss()");
    expect(g).toContain("router.canGoBack() ? router.back() : undefined");
    expect(g).toContain('pointerEvents="none"');
    expect(g).toContain("backgroundColor: c.bom");
    const raiz = semNotas("app-pro/src/app/_layout.tsx");
    expect(raiz).toContain('import { FaixaDoGuardado } from "../componentes/Guardado";');
    expect(raiz.indexOf("<FaixaDoGuardado />")).toBeGreaterThan(raiz.indexOf("</Stack>"));
  });
});

describe("d155 — app de cliente: o Perfil", () => {
  it("depois de «Guardar»: a mesma função, sem voltar (o Perfil é o separador), e relê a conta", () => {
    const s = semNotas("app-cliente/src/app/(app)/perfil.tsx");
    const guardar = s.slice(s.indexOf("async function guardar()"), s.indexOf("async function mudarNotificacao"));
    expect(s).toContain("const gravouComSucesso = useGravouComSucesso();");
    expect(guardar).toMatch(/await pedir\("\/api\/users\/me"[\s\S]*sujo\.current = false; gravouComSucesso\(\{ reler: lerConta, voltar: false \}\);/);
    expect(guardar.slice(guardar.indexOf("} catch"))).not.toContain("gravouComSucesso");
    expect(guardar).not.toContain('"Guardado."');
    expect(s).not.toContain("Keyboard.dismiss");
  });

  it("a faixa da app de cliente usa a mesma função e vive na raiz, por cima da barra de baixo", () => {
    const g = semNotas("app-cliente/src/componentes/Guardado.tsx");
    expect(g).toContain('from "../../../src/lib/depois-de-gravar"');
    expect(g).toContain("depoisDeGravarComSucesso({");
    expect(g).toContain("fecharTeclado: () => Keyboard.dismiss()");
    expect(g).toContain("backgroundColor: CORES.bom");
    const raiz = semNotas("app-cliente/src/app/_layout.tsx");
    expect(raiz).toContain('import { FaixaDoGuardado } from "../componentes/Guardado";');
    expect(raiz.indexOf("<FaixaDoGuardado />")).toBeGreaterThan(raiz.indexOf("</Stack>"));
  });

  it("a Action da app de cliente sabe que a app leva este ficheiro do site", () => {
    expect(cru(".github/workflows/atualizar-app-cliente.yml")).toMatch(/DO_SITE_NA_APP: >-\n(?: +src\/lib\/\S+\n)*? +src\/lib\/depois-de-gravar\.ts\n/);
  });
});
