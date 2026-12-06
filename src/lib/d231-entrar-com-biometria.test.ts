import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BIOMETRIA_MUDOU,
  botaoDeDesbloquear,
  depoisDeActivar,
  depoisDeAgoraNao,
  depoisDeDesligar,
  DIAS_PARA_RENOVAR_O_COFRE,
  DIAS_SEM_PERGUNTAR,
  explicacaoDaBiometria,
  lerEstadoDaBiometria,
  perguntaDaBiometria,
  podePerguntar,
  precisaDeRenovarOCofre,
  resultadoDoCofre,
  rotuloDoInterruptor,
  SEM_BIOMETRIA,
  tipoDeBiometria,
  TIPOS_DO_TELEMOVEL,
} from "./entrar-com-biometria";

/*
 * d231 (06-12-2026, dono): as duas apps entram com a impressão digital ou o
 * rosto do telemóvel. Aqui: as regras (puras) e o que o código das apps tem de
 * ter — a palavra-passe nunca guardada, o cofre protegido, o módulo nativo
 * carregado só se existir, e o pedido ao Face ID no iPhone.
 *
 * relógio: datas explícitas
 */

const RAIZ = join(__dirname, "..", "..");
const ler = (f: string) => readFileSync(join(RAIZ, f), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) => s.replace(/^[ \t]*\/\*[\s\S]*?\*\/\n?/gm, "").replace(/^[ \t]*\/\/.*\n?/gm, "").replace(/^[ \t]*\{\/\*.*\*\/\}\n?/gm, "");
const APPS = ["app-pro", "app-cliente"] as const;

const DIA = 24 * 60 * 60 * 1000;
const HOJE = new Date("2026-12-06T10:00:00.000Z");
const depois = (dias: number) => new Date(HOJE.getTime() + dias * DIA);

describe("d231 — as regras", () => {
  it("o tipo vem da lista do telemóvel; a íris conta como rosto", () => {
    expect(tipoDeBiometria([1])).toBe("digital");
    expect(tipoDeBiometria([2])).toBe("rosto");
    expect(tipoDeBiometria([3])).toBe("rosto");
    expect(tipoDeBiometria([1, 2])).toBe("ambos");
    expect(tipoDeBiometria([])).toBeNull();
  });

  it("os números são os do expo-local-authentication instalado nas duas apps", () => {
    for (const app of APPS) {
      const f = `${app}/node_modules/expo-local-authentication/build/LocalAuthentication.types.js`;
      if (!existsSync(join(RAIZ, f))) continue; // a CI do site não instala as apps neste passo
      const js = ler(f);
      expect(js).toMatch(new RegExp(`AuthenticationType\\["FINGERPRINT"\\] = ${TIPOS_DO_TELEMOVEL.digital}\\]`));
      expect(js).toMatch(new RegExp(`AuthenticationType\\["FACIAL_RECOGNITION"\\] = ${TIPOS_DO_TELEMOVEL.rosto}\\]`));
      expect(js).toMatch(new RegExp(`AuthenticationType\\["IRIS"\\] = ${TIPOS_DO_TELEMOVEL.iris}\\]`));
    }
  });

  it("as frases dizem o tipo do telemóvel, em pt-PT", () => {
    expect(perguntaDaBiometria("digital")).toBe("Entrar da próxima vez com a impressão digital?");
    expect(perguntaDaBiometria("rosto")).toBe("Entrar da próxima vez com o rosto?");
    expect(rotuloDoInterruptor("ambos")).toBe("Entrar com a impressão digital ou o rosto");
    expect(botaoDeDesbloquear("digital")).toBe("Entrar com a impressão digital");
    expect(explicacaoDaBiometria("digital")).toMatch(/palavra-passe nunca fica guardada/);
    expect(BIOMETRIA_MUDOU).toMatch(/palavra-passe/);
  });

  it("«Agora não» não volta a perguntar antes de 30 dias", () => {
    expect(DIAS_SEM_PERGUNTAR).toBe(30);
    expect(podePerguntar(SEM_BIOMETRIA, HOJE)).toBe(true);
    const adiado = depoisDeAgoraNao(SEM_BIOMETRIA, HOJE);
    expect(podePerguntar(adiado, depois(29))).toBe(false);
    expect(podePerguntar(adiado, depois(30))).toBe(true);
    // Activa: não pergunta.
    expect(podePerguntar(depoisDeActivar(HOJE), depois(100))).toBe(false);
    // Desligar (ou sair) guarda o «Agora não».
    expect(depoisDeDesligar(adiado).agoraNaoAte).toBe(adiado.agoraNaoAte);
    expect(depoisDeDesligar(depoisDeActivar(HOJE))).toEqual(SEM_BIOMETRIA);
  });

  it("o token do cofre só se troca de 10 em 10 dias", () => {
    expect(DIAS_PARA_RENOVAR_O_COFRE).toBe(10);
    const activa = depoisDeActivar(HOJE);
    expect(precisaDeRenovarOCofre(activa, depois(9))).toBe(false);
    expect(precisaDeRenovarOCofre(activa, depois(10))).toBe(true);
    expect(precisaDeRenovarOCofre(SEM_BIOMETRIA, depois(100))).toBe(false);
    // Com 30 dias de sessão, fica sempre margem: quem abre a app todas as semanas nunca escreve a palavra-passe.
    expect(DIAS_PARA_RENOVAR_O_COFRE).toBeLessThan(30);
  });

  it("o estado guardado que não se perceber conta como desligado", () => {
    expect(lerEstadoDaBiometria(null)).toEqual(SEM_BIOMETRIA);
    expect(lerEstadoDaBiometria("não é json")).toEqual(SEM_BIOMETRIA);
    expect(lerEstadoDaBiometria(JSON.stringify({ activa: true }))).toMatchObject({ activa: false });
    expect(lerEstadoDaBiometria(JSON.stringify({ activa: "sim", guardadoEm: HOJE.toISOString() }))).toMatchObject({ activa: false });
    const e = depoisDeActivar(HOJE);
    expect(lerEstadoDaBiometria(JSON.stringify(e))).toEqual(e);
  });

  it("o cofre: nulo = já não abre (biometria mudou); erro = cancelou; texto = entra", () => {
    expect(resultadoDoCofre({ valor: "abc" })).toBe("ok");
    expect(resultadoDoCofre({ valor: null })).toBe("invalida");
    expect(resultadoDoCofre({ erro: true })).toBe("cancelado");
  });
});

describe("d231 — o código das duas apps", () => {
  for (const app of APPS) {
    const sessao = semComentarios(ler(`${app}/src/lib/sessao.ts`));
    const biometria = semComentarios(ler(`${app}/src/lib/biometria.ts`));
    const provedor = semComentarios(ler(`${app}/src/estado/Sessao.tsx`));

    it(`${app}: a palavra-passe nunca vai para o telemóvel`, () => {
      expect(sessao).not.toMatch(/palavra|senha|password/i);
      expect(biometria).not.toMatch(/palavra|senha|password/i);
      // Os tokens guardados são os que o site devolve.
      for (const m of provedor.matchAll(/guardarToken\(([^,)]+)/g)) expect(m[1]).toMatch(/token/);
    });

    it(`${app}: o cofre só abre com a biometria, neste telemóvel e desbloqueado`, () => {
      expect(sessao).toMatch(/requireAuthentication: true/);
      expect(sessao).toMatch(/keychainAccessible: SecureStore\.WHEN_UNLOCKED_THIS_DEVICE_ONLY/);
      // Activa e por desbloquear, nenhum pedido sai com sessão.
      expect(sessao).toMatch(/if \(\(await lerEstadoDaBiometria\(\)\)\.activa\) return null;/);
      // Sair apaga o cofre.
      const sair = sessao.slice(sessao.search(/export async function (esquecerToken|esquecerSessao)/));
      expect(sair.slice(0, 600)).toMatch(/naMemoria = null/);
      expect(sair.slice(0, 600)).toMatch(/apagarOCofre/);
      // A biometria que mudou desliga e apaga.
      expect(sessao).toMatch(/if \(r === "invalida"\) await desligarNoCofre\(\);/);
    });

    it(`${app}: abre com a impressão digital antes de usar o token, e renova sem a pedir outra vez`, () => {
      const arranque = provedor.slice(provedor.indexOf("useEffect(() => {\n    (async"));
      expect(arranque.indexOf("passarPelaBiometria()")).toBeGreaterThan(-1);
      expect(arranque.indexOf("passarPelaBiometria()")).toBeLessThan(arranque.indexOf("lerToken()"));
      expect(provedor).toMatch(/guardarToken\(r\.token, "renovacao"\)/);
      expect(provedor).toMatch(/perguntarDepoisDeEntrar\(\)/);
    });

    it(`${app}: o módulo nativo só se carrega se existir (builds antigas não rebentam)`, () => {
      expect(biometria).not.toMatch(/^import (?!type)[^\n]*from "expo-local-authentication"/m);
      expect(biometria).toMatch(/import type \* as AutenticacaoLocal from "expo-local-authentication"/);
      const guarda = biometria.indexOf('requireOptionalNativeModule("ExpoLocalAuthentication")');
      expect(guarda).toBeGreaterThan(-1);
      expect(guarda).toBeLessThan(biometria.indexOf('require("expo-local-authentication")'));
    });

    it(`${app}: pacote, permissões e o texto do Face ID`, () => {
      const pacote = JSON.parse(ler(`${app}/package.json`));
      expect(pacote.dependencies["expo-local-authentication"]).toMatch(/^~57\./);
      const config = JSON.parse(ler(`${app}/app.json`)).expo;
      const plugin = (nome: string) => config.plugins.find((p: unknown) => Array.isArray(p) && p[0] === nome)?.[1];
      // O plugin junta USE_BIOMETRIC (e USE_FINGERPRINT, para Android antigos) e o NSFaceIDUsageDescription.
      expect(plugin("expo-local-authentication")?.faceIDPermission).toMatch(/Face ID.*palavra-passe/);
      expect(plugin("expo-secure-store")?.faceIDPermission).toMatch(/Face ID.*palavra-passe/);
      expect(config.android.blockedPermissions ?? []).not.toContain("android.permission.USE_BIOMETRIC");
      // A runtimeVersion é a fingerprint: com o pacote nativo novo, nenhuma actualização sem loja chega às builds antigas.
      expect(config.runtimeVersion).toEqual({ policy: "fingerprint" });
    });
  }

  it("as duas apps fazem o mesmo (biometria.ts igual, sem os comentários)", () => {
    expect(semComentarios(ler("app-cliente/src/lib/biometria.ts"))).toBe(semComentarios(ler("app-pro/src/lib/biometria.ts")));
  });

  it("o interruptor está na Conta da Pro e no Perfil da de cliente", () => {
    expect(ler("app-pro/src/app/(app)/conta.tsx")).toMatch(/<EntrarComBiometria \/>/);
    expect(ler("app-cliente/src/app/(app)/perfil.tsx")).toMatch(/<InterruptorDaBiometria \/>/);
    expect(ler("app-pro/src/app/entrar.tsx")).toMatch(/botaoDeDesbloquear\(bloqueada\)/);
    expect(ler("app-cliente/src/app/entrar/index.tsx")).toMatch(/<TentarOutraVez \/>/);
  });
});
