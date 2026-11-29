import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  criarLeituras,
  leituraDoTexto,
  LEITURA_ESQUECIDA,
  nomeDoFicheiro,
  textoDaLeitura,
  type DiscoDasLeituras,
} from "./leituras-guardadas";
import { resumoDoPerfil, type PerfilParaCompletar } from "./perfil-por-completar";
import { prontoParaReceber } from "./pronto-para-receber";

/**
 * d153 (CEO e dono, 29-11-2026) — DADOS GUARDADOS NO TELEMÓVEL E ACTUALIZADOS
 * DEPOIS DE GRAVAR, nas duas apps. A camada é `src/lib/leituras-guardadas.ts`;
 * a app Pro liga-a em `app-pro/src/lib/leituras.ts` e `estado/Conta.tsx`.
 *
 * O caso do dono: numa conta de teste sem MB WAY e sem NIF, gravou o MB WAY e
 * depois o NIF; as duas vezes viu «Guardado», mas o aviso «falta completar o
 * perfil» e o cartão do Início só saíram ao reabrir a app (a Faturação só relia
 * o perfil, e o cartão vem da carteira).
 */

const cru = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\r\n/g, "\n");
const semNotas = (f: string) =>
  cru(f)
    .replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s+/g, " ");

/** Um disco de faz de conta: um mapa nome → texto, e o que se apagou. */
function discoDeFazDeConta(inicial: Record<string, string> = {}) {
  const ficheiros = new Map(Object.entries(inicial));
  let apagado = 0;
  const disco: DiscoDasLeituras = {
    ler: async (nome) => ficheiros.get(nome) ?? null,
    escrever: (nome, texto) => void ficheiros.set(nome, texto),
    apagarTudo: () => {
      ficheiros.clear();
      apagado += 1;
    },
  };
  return { disco, ficheiros, apagado: () => apagado };
}

/** Uma promessa que se resolve à mão — a resposta do site que ainda não chegou. */
function aEspera<T>() {
  let resolver!: (v: T) => void;
  const p = new Promise<T>((r) => (resolver = r));
  return { p, resolver };
}

// relógio: datas explícitas — o cartão e o modelo correm sempre a 29-11-2026 (AGORA).
const AGORA = new Date("2026-11-29T12:00:00Z");

describe("d153 — a camada das leituras", () => {
  it("guarda a última resposta, em memória e no ficheiro, e devolve-a logo", async () => {
    const d = discoDeFazDeConta();
    const l = criarLeituras({ disco: d.disco, agora: () => AGORA });
    expect(l.ultima("perfil")).toBeNull();
    await l.ler("perfil", async () => ({ nome: "Conta A" }));
    expect(l.ultima("perfil")).toEqual({ valor: { nome: "Conta A" }, lidaEm: AGORA.toISOString(), doSite: true });
    expect(leituraDoTexto(d.ficheiros.get("perfil.json") ?? null)).toEqual({ valor: { nome: "Conta A" }, lidaEm: AGORA.toISOString() });
  });

  it("ao abrir a app traz do telemóvel a da última vez, marcada como do telemóvel", async () => {
    const d = discoDeFazDeConta({ "perfil.json": textoDaLeitura({ nome: "Conta A" }, "2026-11-28T10:00:00.000Z") });
    const l = criarLeituras({ disco: d.disco });
    await l.doTelemovel(["perfil", "carteira"]);
    expect(l.ultima("perfil")).toEqual({ valor: { nome: "Conta A" }, lidaEm: "2026-11-28T10:00:00.000Z", doSite: false });
    expect(l.ultima("carteira")).toBeNull();
  });

  it("a do telemóvel nunca passa por cima de uma leitura do site que já chegou", async () => {
    let lerDoDisco!: (t: string) => void;
    const disco: DiscoDasLeituras = {
      ler: () => new Promise((r) => (lerDoDisco = r)),
      escrever: () => {},
      apagarTudo: () => {},
    };
    const l = criarLeituras({ disco });
    const aLer = l.doTelemovel(["perfil"]);
    await l.ler("perfil", async () => ({ nome: "novo" }));
    lerDoDisco(textoDaLeitura({ nome: "antigo" }, "2026-11-28T10:00:00.000Z"));
    await aLer;
    expect(l.ultima<{ nome: string }>("perfil")?.valor.nome).toBe("novo");
  });

  it("um ficheiro estragado ou de outra versão conta como nenhum", () => {
    expect(leituraDoTexto("{não é json")).toBeNull();
    expect(leituraDoTexto(JSON.stringify({ v: 99, lidaEm: AGORA.toISOString(), valor: 1 }))).toBeNull();
    expect(leituraDoTexto(JSON.stringify({ v: 1, lidaEm: "ontem", valor: 1 }))).toBeNull();
    expect(leituraDoTexto(JSON.stringify({ v: 1, lidaEm: AGORA.toISOString(), valor: null }))).toBeNull();
    expect(leituraDoTexto(null)).toBeNull();
  });

  it("os nomes dos ficheiros só têm letras, algarismos e hífens", () => {
    expect(nomeDoFicheiro("perfil")).toBe("perfil.json");
    expect(nomeDoFicheiro("pedido-812")).toBe("pedido-812.json");
    expect(nomeDoFicheiro("../../segredo")).toBe("segredo.json");
    expect(nomeDoFicheiro("")).toBe("leitura.json");
  });

  it("avisa todos os ecrãs que ouvem a chave, e só esses", async () => {
    const l = criarLeituras({ disco: null });
    const vistos: string[] = [];
    const deixar = l.ouvir("perfil", () => vistos.push("conta"));
    l.ouvir("perfil", () => vistos.push("inicio"));
    l.ouvir("carteira", () => vistos.push("carteira"));
    l.pousar("perfil", { nome: "Conta A" });
    expect(vistos).toEqual(["conta", "inicio"]);
    deixar();
    l.pousar("perfil", { nome: "Conta B" });
    expect(vistos).toEqual(["conta", "inicio", "inicio"]);
  });

  it("uma leitura que falha não apaga a última boa", async () => {
    const l = criarLeituras({ disco: null });
    l.pousar("carteira", { saldo: 10 });
    await expect(l.ler("carteira", async () => Promise.reject(new Error("sem rede")))).rejects.toThrow("sem rede");
    expect(l.ultima<{ saldo: number }>("carteira")?.valor.saldo).toBe(10);
  });

  it("a releitura pedida durante uma leitura a meio não se perde: espera e lê outra vez", async () => {
    const l = criarLeituras({ disco: null });
    const site = { mbway: "" };
    const primeira = aEspera<void>();
    let chamadas = 0;
    const buscar = async () => {
      chamadas += 1;
      const visto = { ...site };
      if (chamadas === 1) await primeira.p;
      return visto;
    };
    // A leitura do foco começa (com o perfil de antes de gravar)…
    const doFoco = l.ler("perfil", buscar);
    // …ele grava o MB WAY, e o ecrã pede a releitura enquanto a primeira está a meio.
    site.mbway = "912345678";
    const depoisDeGravar = l.ler("perfil", buscar);
    const outraAoMesmoTempo = l.ler("perfil", buscar);
    primeira.resolver();
    await doFoco;
    await depoisDeGravar;
    await outraAoMesmoTempo;
    expect(chamadas).toBe(2);
    expect(l.ultima<{ mbway: string }>("perfil")?.valor.mbway).toBe("912345678");
  });

  it("ao sair esquece tudo — memória e ficheiros — e uma resposta atrasada da conta antiga deita-se fora", async () => {
    const d = discoDeFazDeConta();
    const l = criarLeituras({ disco: d.disco });
    l.pousar("perfil", { nome: "Conta A" });
    const atrasada = aEspera<{ nome: string }>();
    const aMeio = l.ler("carteira", () => atrasada.p);
    const aSeguir = l.ler("carteira", async () => ({ nome: "não devia ler" }));
    let avisado = 0;
    l.ouvir("perfil", () => (avisado += 1));
    l.esquecerTudo();
    expect(avisado).toBe(1);
    expect(l.ultima("perfil")).toBeNull();
    expect(d.apagado()).toBe(1);
    atrasada.resolver({ nome: "Conta A" });
    await aMeio;
    await expect(aSeguir).rejects.toThrow(LEITURA_ESQUECIDA);
    expect(l.ultima("carteira")).toBeNull();
    expect(d.ficheiros.size).toBe(0);
  });
});

/**
 * O CASO DO DONO, ponta a ponta com as regras verdadeiras: o aviso do topo da
 * Conta é `resumoDoPerfil` (o `PorCompletar`, pelo perfil) e o cartão do Início
 * é `prontoParaReceber` (que o site manda na carteira). O «site» de faz de
 * conta guarda o que se grava e responde às duas leituras; a app relê pela
 * mesma conta do `depoisDeGravar` de `Conta.tsx`: o perfil E a carteira.
 */
describe("d153 — o caso do dono: grava o MB WAY, depois o NIF, e os avisos mudam sem reabrir", () => {
  type Servidor = PerfilParaCompletar & { regimeIva?: string | null; regimeIvaConfirmadoEm?: string | null; iban?: string | null };
  const completoMenosMbwayENif: Servidor = {
    nome: "Parceiro de exemplo",
    telefone: "912345678",
    cidade: "Lisboa",
    baseLat: 38.7,
    baseLng: -9.1,
    nif: null,
    moradaFiscal: "Rua de Exemplo 1",
    codigoPostalFiscal: "1000-001",
    localidadeFiscal: "Lisboa",
    categorias: ["recolhas"],
    raioKm: 100,
    custoKm: 0.4,
    custoHoraPessoa: 10,
    pessoasNaEquipa: 2,
    horasPorTrabalho: 2,
    custosFixosAnuais: { seguro: 300 },
    trabalhosPorMes: 20,
    margemPercent: 20,
    riscoPercent: 5,
    emiteGuiaTransporte: false,
    temIban: false,
    ibanTitular: null,
    mbway: null,
    fotosViatura: ["https://exemplo.invalid/carrinha.jpg"],
    regimeIva: null,
    regimeIvaConfirmadoEm: null,
    iban: null,
  };

  function montar() {
    const site: Servidor = { ...completoMenosMbwayENif };
    const getPerfil = async () => ({ ...site });
    const getCarteira = async () => ({
      novoModelo: { prontoParaReceber: prontoParaReceber({ ...site, estado: "aprovado", aprovadoEm: "2026-11-20T10:00:00Z" }, AGORA) },
    });
    const l = criarLeituras({ disco: discoDeFazDeConta().disco, agora: () => AGORA });
    const depoisDeGravar = () => Promise.all([l.ler("perfil", getPerfil), l.ler("carteira", getCarteira)]);
    // Os dois ecrãs: o aviso do topo da Conta e o cartão do Início, sempre pela última leitura.
    const avisoDaConta = () => {
      const p = l.ultima<Servidor>("perfil")?.valor;
      return p ? resumoDoPerfil(p).essenciais.map((f) => f.chave) : null;
    };
    const cartaoDoInicio = () => {
      const c = l.ultima<Awaited<ReturnType<typeof getCarteira>>>("carteira")?.valor.novoModelo.prontoParaReceber;
      return c && !c.pronto ? c.linhas.filter((x) => x.estado === "falta").map((x) => x.id) : [];
    };
    return { site, l, depoisDeGravar, avisoDaConta, cartaoDoInicio };
  }

  it("antes: o aviso fala do MB WAY e do NIF, e o cartão do Início do MB WAY", async () => {
    const m = montar();
    await m.depoisDeGravar();
    expect(m.avisoDaConta()).toEqual(["onde-receber", "nif"]);
    expect(m.cartaoDoInicio()).toContain("mbway");
  });

  it("grava o MB WAY: o aviso fala só do NIF; grava o NIF: o aviso e o cartão desaparecem — sem reabrir", async () => {
    const m = montar();
    await m.depoisDeGravar();
    let avisosDosEcras = 0;
    m.l.ouvir("perfil", () => (avisosDosEcras += 1));
    m.l.ouvir("carteira", () => (avisosDosEcras += 1));

    // Conta bancária › Guardar (o PUT do perfil) e a releitura.
    m.site.mbway = "912345678";
    await m.depoisDeGravar();
    expect(m.avisoDaConta()).toEqual(["nif"]);
    expect(m.cartaoDoInicio()).not.toContain("mbway");
    expect(avisosDosEcras).toBe(2);

    // Faturação e IVA › Guardar (o NIF e o regime confirmado) e a releitura.
    m.site.nif = "123456789";
    m.site.regimeIva = "isento";
    m.site.regimeIvaConfirmadoEm = "2026-11-29T12:00:00Z";
    await m.depoisDeGravar();
    expect(m.avisoDaConta()).toEqual([]);
    expect(resumoDoPerfil(m.l.ultima<Servidor>("perfil")!.valor).completo).toBe(true);
    expect(m.cartaoDoInicio()).toEqual([]);
    expect(m.l.ultima<{ novoModelo: { prontoParaReceber: { pronto: boolean } } }>("carteira")?.valor.novoModelo.prontoParaReceber.pronto).toBe(true);
    expect(avisosDosEcras).toBe(4);
  });

  it("com a releitura de antes (só o perfil), o cartão do Início ficava — é por isso que se relê a carteira", async () => {
    const m = montar();
    await m.depoisDeGravar();
    m.site.mbway = "912345678";
    m.site.nif = "123456789";
    m.site.regimeIva = "isento";
    m.site.regimeIvaConfirmadoEm = "2026-11-29T12:00:00Z";
    await m.l.ler("perfil", async () => ({ ...m.site }));
    expect(m.avisoDaConta()).toEqual([]);
    expect(m.cartaoDoInicio()).not.toEqual([]);
  });
});

describe("d153 — a app Pro usa a camada", () => {
  it("o perfil e a carteira vêm da camada, e depois de gravar relê-se os dois", () => {
    const conta = semNotas("app-pro/src/estado/Conta.tsx");
    expect(conta).toContain("useLeitura<Perfil>(CHAVES.perfil)");
    expect(conta).toContain("useLeitura<RespostaDaCarteira>(CHAVES.carteira)");
    expect(conta).toMatch(/const depoisDeGravar = useCallback\(async \(\) => \{ await Promise\.all\(\[recarregarPerfil\(\), recarregarCarteira\(\)\]\);/);
    // Já não há o «já estou a ler, ignoro» que deitava fora a releitura depois de gravar.
    expect(conta).not.toContain("aLer.current");
  });

  it("todos os ecrãs que gravam a conta chamam depoisDeGravar", () => {
    const ecras = [
      "app-pro/src/app/conta/perfil.tsx",
      "app-pro/src/app/conta/faturacao.tsx",
      "app-pro/src/app/conta/servicos.tsx",
      "app-pro/src/app/conta/banco.tsx",
      "app-pro/src/app/conta/mudancas.tsx",
      "app-pro/src/componentes/AceitarOsTermos.tsx",
      "app-pro/src/app/(app)/conta.tsx",
    ];
    for (const f of ecras) {
      const s = semNotas(f);
      expect(s, f).toContain("depoisDeGravar");
      expect(s, f).not.toMatch(/aoGravar=\{recarregarPerfil\}/);
    }
    expect(semNotas("app-pro/src/app/(app)/conta.tsx")).toContain("<AvisosNoWhatsApp perfil={perfil} aoMudar={depoisDeGravar} />");
  });

  it("os formulários recomeçam uma vez quando chega o perfil do site (o guardado pode estar velho)", () => {
    for (const f of ["perfil", "faturacao", "servicos", "banco"]) {
      expect(semNotas(`app-pro/src/app/conta/${f}.tsx`), f).toContain('key={perfilDoSite ? "site" : "telemovel"}');
    }
  });

  it("na primeira vez, contornos em vez de «A carregar…»", () => {
    for (const f of ["conta/perfil", "conta/faturacao", "conta/servicos", "conta/banco", "conta/mudancas", "(app)/carteira"]) {
      const s = semNotas(`app-pro/src/app/${f}.tsx`);
      expect(s, f).toContain("<ContornosDoFormulario");
      expect(s, f).not.toContain("A carregar…");
    }
  });

  it("ao sair, a camada esquece tudo; ao entrar com outra conta, começa vazia", () => {
    const s = semNotas("app-pro/src/estado/Sessao.tsx");
    const sair = s.slice(s.indexOf("const sair = useCallback"), s.indexOf("useEffect(() => { quandoPerderASessao"));
    expect(sair).toContain("leituras.esquecerTudo();");
    expect(s.match(/leituras\.esquecerTudo\(\);/g)?.length).toBeGreaterThanOrEqual(4);
  });

  it("ao abrir com sessão, traz do telemóvel e entra logo; a renovação corre por trás", () => {
    const s = semNotas("app-pro/src/estado/Sessao.tsx");
    const i = s.indexOf("await leituras.doTelemovel(CHAVES_DO_ARRANQUE);");
    expect(i).toBeGreaterThan(-1);
    const resto = s.slice(i);
    expect(resto.indexOf("setLigado(true);")).toBeGreaterThan(-1);
    expect(resto.indexOf("setLigado(true);")).toBeLessThan(resto.indexOf('"/api/profissionais/sessao"'));
  });

  it("o logotipo fica até haver dados, no máximo 1 s", () => {
    const s = semNotas("app-pro/src/app/_layout.tsx");
    expect(s).toContain("SplashScreen.preventAutoHideAsync()");
    expect(s).toContain("const LOGOTIPO_NO_MAXIMO_MS = 1000;");
    expect(s).toContain("setTimeout(esconderOLogotipo, Math.max(0, LOGOTIPO_NO_MAXIMO_MS - (Date.now() - ARRANQUE)))");
    expect(s).toContain("<LogotipoAteHaverDados ligado={ligado} />");
  });

  it("a camada nunca toca no cofre nem em tokens", () => {
    for (const f of ["app-pro/src/lib/leituras.ts", "src/lib/leituras-guardadas.ts"]) {
      const s = semNotas(f);
      expect(s, f).not.toMatch(/secure-store|SecureStore|lerToken|guardarToken/);
    }
  });

  it("não acrescenta pacotes à app (a fingerprint da build fica a mesma)", () => {
    const pacote = JSON.parse(cru("app-pro/package.json")) as { dependencies: Record<string, string> };
    expect(Object.keys(pacote.dependencies)).toContain("expo-file-system");
    expect(Object.keys(pacote.dependencies)).toContain("expo-splash-screen");
    expect(cru("app-pro/src/lib/leituras.ts")).toMatch(/from "expo-file-system"/);
  });
});
