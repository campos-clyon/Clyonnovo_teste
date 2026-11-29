/**
 * AS LEITURAS GUARDADAS NO TELEMÓVEL — d153 (CEO e dono, 29-11-2026).
 *
 * O dono abria o Perfil e via os campos vazios; 1–2 s depois enchiam-se e o
 * ecrã mudava de forma. E depois de gravar o MB WAY e o NIF, o aviso «falta
 * completar o perfil» e o cartão do Início só desapareciam ao reabrir a app:
 * cada ecrã lia por si e ninguém avisava os outros.
 *
 * Esta é a camada única das duas apps (CLYON Pro e app de cliente):
 *
 *   · guarda a última resposta de cada leitura (perfil, carteira, conta…),
 *     em memória e num ficheiro da app, e devolve-a logo ao abrir o ecrã;
 *     a leitura nova corre por trás e substitui-a em silêncio;
 *   · todos os ecrãs que mostram a mesma leitura ouvem a mesma chave: quando
 *     muda (uma leitura, ou a releitura depois de gravar), mudam todos no
 *     mesmo instante;
 *   · duas leituras da mesma chave ao mesmo tempo não se pisam: a segunda
 *     espera pela primeira e lê outra vez a seguir — a releitura depois de
 *     gravar nunca se perde por já haver uma leitura a meio (a de antes de
 *     gravar, que traria o perfil antigo);
 *   · ao sair da conta esquece-se tudo (memória e ficheiros), e uma resposta
 *     que chegue depois disso deita-se fora: os dados de uma conta nunca
 *     ficam para a seguinte.
 *
 * Puro (sem React nem pacotes): cada app entrega-lhe o seu disco
 * (`expo-file-system`) e liga-o aos ecrãs com um hook. Testes em
 * `src/lib/apps-leituras-guardadas.test.ts`. Nunca guarda tokens nem
 * palavras-passe — esses vivem só no cofre (expo-secure-store).
 */

/** O disco de cada app. `null` onde não há ficheiros (o navegador da demonstração). */
export type DiscoDasLeituras = {
  ler(nome: string): Promise<string | null>;
  escrever(nome: string, texto: string): void;
  /** Apaga todos os ficheiros das leituras (a pasta inteira). */
  apagarTudo(): void;
};

export type Leitura<T> = {
  readonly valor: T;
  /** Quando o site a deu, em ISO. */
  readonly lidaEm: string;
  /** Veio do site nesta abertura da app (false = é a do telemóvel, da última vez). */
  readonly doSite: boolean;
};

const VERSAO_DO_FICHEIRO = 1;

/** A mensagem de uma leitura que ficou à espera e cuja conta saiu entretanto. */
export const LEITURA_ESQUECIDA = "A sessão mudou: esta leitura já não conta.";

/** O nome do ficheiro de uma chave: só letras, algarismos e hífens. */
export function nomeDoFicheiro(chave: string): string {
  const limpo = chave
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${limpo || "leitura"}.json`;
}

export function textoDaLeitura(valor: unknown, lidaEm: string): string {
  return JSON.stringify({ v: VERSAO_DO_FICHEIRO, lidaEm, valor });
}

/** Um ficheiro estragado, de outra versão ou sem valor conta como nenhum. */
export function leituraDoTexto(texto: string | null): { valor: unknown; lidaEm: string } | null {
  if (!texto) return null;
  try {
    const d = JSON.parse(texto) as { v?: unknown; lidaEm?: unknown; valor?: unknown } | null;
    if (!d || typeof d !== "object" || d.v !== VERSAO_DO_FICHEIRO) return null;
    if (typeof d.lidaEm !== "string" || Number.isNaN(Date.parse(d.lidaEm))) return null;
    if (d.valor === undefined || d.valor === null) return null;
    return { valor: d.valor, lidaEm: d.lidaEm };
  } catch {
    return null;
  }
}

export type Leituras = ReturnType<typeof criarLeituras>;

export function criarLeituras(opcoes: { disco: DiscoDasLeituras | null; agora?: () => Date }) {
  const disco = opcoes.disco;
  const agora = opcoes.agora ?? (() => new Date());
  const memoria = new Map<string, Leitura<unknown>>();
  const ouvintes = new Map<string, Set<() => void>>();
  const emCurso = new Map<string, Promise<unknown>>();
  const aSeguir = new Map<string, Promise<unknown>>();
  // Sobe a cada «esquecer tudo»: o que foi pedido antes disso já não é desta conta.
  let geracao = 0;

  function avisar(chave: string): void {
    for (const f of [...(ouvintes.get(chave) ?? [])]) {
      try {
        f();
      } catch {
        /* um ecrã que falha não impede os outros de saber */
      }
    }
  }

  function pousarNaMemoria(chave: string, l: Leitura<unknown>): void {
    memoria.set(chave, l);
    avisar(chave);
  }

  function pousar<T>(chave: string, valor: T): void {
    const lidaEm = agora().toISOString();
    pousarNaMemoria(chave, { valor, lidaEm, doSite: true });
    if (!disco) return;
    try {
      disco.escrever(nomeDoFicheiro(chave), textoDaLeitura(valor, lidaEm));
    } catch {
      /* sem espaço ou sem permissão: fica só em memória, e é só isso */
    }
  }

  function lerAgora<T>(chave: string, buscar: () => Promise<T>): Promise<T> {
    const deQuem = geracao;
    const p = new Promise<T>((resolver) => resolver(buscar())).then((valor) => {
      if (deQuem === geracao) pousar(chave, valor);
      return valor;
    });
    emCurso.set(chave, p);
    // Só tira a sua: depois de «esquecer tudo» pode já lá estar a leitura da conta nova.
    const largar = () => {
      if (emCurso.get(chave) === p) emCurso.delete(chave);
    };
    p.then(largar, largar);
    return p;
  }

  return {
    /** A última leitura desta chave (do site ou do telemóvel), ou null. Sempre o mesmo objecto até mudar. */
    ultima<T>(chave: string): Leitura<T> | null {
      return (memoria.get(chave) as Leitura<T> | undefined) ?? null;
    },

    /** Ouve as mudanças de uma chave. Devolve como deixar de ouvir. */
    ouvir(chave: string, f: () => void): () => void {
      let s = ouvintes.get(chave);
      if (!s) ouvintes.set(chave, (s = new Set()));
      s.add(f);
      return () => {
        s.delete(f);
      };
    },

    /**
     * Traz do telemóvel as leituras guardadas destas chaves (ao abrir a app,
     * enquanto o logotipo está no ecrã). Nunca passa por cima de uma leitura
     * do site que já tenha chegado, nem de uma conta que entretanto saiu.
     */
    async doTelemovel(chaves: readonly string[]): Promise<void> {
      if (!disco) return;
      const deQuem = geracao;
      await Promise.all(
        chaves.map(async (chave) => {
          try {
            const l = leituraDoTexto(await disco.ler(nomeDoFicheiro(chave)));
            if (!l || deQuem !== geracao || memoria.has(chave)) return;
            pousarNaMemoria(chave, { ...l, doSite: false });
          } catch {
            /* sem ficheiro: o ecrã mostra os contornos até o site responder */
          }
        }),
      );
    },

    /**
     * Lê do site e guarda. Se já houver uma leitura desta chave a meio, espera
     * por ela e lê outra vez a seguir (só uma à espera: as outras juntam-se-lhe).
     * Rejeita com o erro do site; a última leitura boa fica onde estava.
     */
    ler<T>(chave: string, buscar: () => Promise<T>): Promise<T> {
      const actual = emCurso.get(chave);
      if (!actual) return lerAgora(chave, buscar);
      const jaAEspera = aSeguir.get(chave) as Promise<T> | undefined;
      if (jaAEspera) return jaAEspera;
      const deQuem = geracao;
      const seguinte: Promise<T> = actual
        .catch(() => undefined)
        .then(() => {
          if (aSeguir.get(chave) === seguinte) aSeguir.delete(chave);
          // A conta saiu entretanto: esta leitura já não é de ninguém.
          if (deQuem !== geracao) throw new Error(LEITURA_ESQUECIDA);
          return lerAgora(chave, buscar);
        });
      aSeguir.set(chave, seguinte);
      return seguinte;
    },

    /** Guarda uma resposta que já se tem (a do site depois de gravar), e avisa os ecrãs. */
    pousar,

    /** Ao sair da conta: nada desta conta fica em memória nem no telemóvel. */
    esquecerTudo(): void {
      geracao += 1;
      const chaves = [...memoria.keys()];
      memoria.clear();
      emCurso.clear();
      aSeguir.clear();
      try {
        disco?.apagarTudo();
      } catch {
        /* já não estava lá */
      }
      for (const chave of chaves) avisar(chave);
    },
  };
}
