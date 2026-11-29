/**
 * DEPOIS DE GRAVAR COM SUCESSO — d155 (29-11-2026, pedido do dono).
 *
 * O dono gravou os «Preços das mudanças» na app Pro: apareceu a frase longa
 * («Guardado. Aparece na lista das mudanças com estes preços.») e ficou no
 * mesmo ecrã, com o teclado do Android aberto. Agora, em TODOS os ecrãs que
 * gravam, depois de o site responder que ficou gravado:
 *   1. o teclado fecha;
 *   2. os dados relêem-se (na Pro: o perfil e a carteira, d153), sem esperar;
 *   3. aparece só «Guardado», numa faixa verde no fundo, que sai sozinha ao
 *      fim de 2,5 s;
 *   4. o ecrã fecha e volta ao anterior (na Pro; no Perfil da app de cliente o
 *      Perfil é o próprio ecrã e fica).
 * Se a gravação falhar, nada disto acontece: o ecrã fica, o teclado fica como
 * está e o erro aparece junto ao campo — por isso só se chama no fim do `try`.
 *
 * Puro e sem imports: as duas apps importam-no por caminho relativo, e cada
 * uma liga os passos ao que tem (o `Keyboard`, o `router`, a sua faixa).
 * Guardado por src/lib/apps-d155-depois-de-gravar.test.ts.
 */

/** A única frase depois de gravar. A informação útil fica no próprio ecrã, em letra pequena. */
export const TEXTO_DO_GUARDADO = "Guardado";

/** Quanto tempo a faixa fica no ecrã. */
export const GUARDADO_DURA_MS = 2500;

export type AvisoDoGuardado = { texto: string; duraMs: number; vez: number };
type Ouvinte = (aviso: AvisoDoGuardado) => void;

/**
 * A faixa ouve aqui. Vive fora dos ecrãs (na raiz da app), para continuar
 * visível depois de o ecrã que gravou fechar.
 */
export function criarAvisosDoGuardado() {
  const ouvintes = new Set<Ouvinte>();
  let vez = 0;
  return {
    ouvir(o: Ouvinte): () => void {
      ouvintes.add(o);
      return () => {
        ouvintes.delete(o);
      };
    },
    mostrar(texto: string = TEXTO_DO_GUARDADO, duraMs: number = GUARDADO_DURA_MS): AvisoDoGuardado {
      const aviso = { texto, duraMs, vez: ++vez };
      for (const o of ouvintes) {
        try {
          o(aviso);
        } catch {
          /* a faixa nunca pode estragar uma gravação que correu bem */
        }
      }
      return aviso;
    },
  };
}

export type PassosDoGuardado = {
  fecharTeclado: () => void;
  mostrar: (texto: string, duraMs: number) => void;
  /** Relê o que o ecrã de trás mostra. Não se espera por ela: corre por trás. */
  reler?: () => Promise<unknown> | unknown;
  /** Fecha o ecrã que gravou. Sem ele, o ecrã fica (o Perfil da app de cliente). */
  voltar?: () => void;
};

/** A ordem de sempre. Nenhum passo que falhe impede os outros. */
export function depoisDeGravarComSucesso(p: PassosDoGuardado): void {
  const tentar = (f: () => void) => {
    try {
      f();
    } catch {
      /* segue para o próximo passo */
    }
  };
  tentar(p.fecharTeclado);
  if (p.reler) {
    const reler = p.reler;
    tentar(() => {
      void Promise.resolve(reler()).catch(() => {});
    });
  }
  tentar(() => p.mostrar(TEXTO_DO_GUARDADO, GUARDADO_DURA_MS));
  if (p.voltar) tentar(p.voltar);
}
