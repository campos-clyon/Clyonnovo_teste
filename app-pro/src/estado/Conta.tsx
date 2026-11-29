import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { ErroDaApi, pedir } from "../lib/api";
import type { Perfil, RespostaDaCarteira } from "../lib/conta";
import { CHAVES, leituras } from "../lib/leituras";
import type { NovoModeloDoPerfil } from "../lib/novo-modelo";
import { useLeitura } from "./useLeitura";

/**
 * O PERFIL E A CARTEIRA, UMA VEZ PARA A APP INTEIRA — fase 4.
 *
 * O menu da Conta mostra o raio, o IBAN e o que falta; a Carteira mostra o
 * saldo; os ecrãs de edição gravam e voltam a ler. Lê-se ao entrar e sempre
 * que um ecrã que precisa abre (`recarregar…` no foco) — o mesmo que o painel
 * faz com o seu ciclo de leitura.
 *
 * GUARDADOS NO TELEMÓVEL E AVISADOS A TODOS — d153 (29-11-2026). Os dois vêm
 * da camada das leituras (`lib/leituras.ts`): ao abrir a app aparecem logo os
 * da última vez, e a leitura do site corre por trás. Depois de gravar
 * qualquer coisa da conta, `depoisDeGravar` relê o perfil E a carteira: o
 * cartão «Pronto para receber pedidos» e as faltas do perfil vêm da carteira
 * e do perfil, e mudam todos no mesmo instante (o caso do dono: gravou o
 * MB WAY e o NIF, e o aviso só saía ao reabrir a app, porque a Faturação só
 * relia o perfil).
 */

type Estado = {
  perfil: Perfil | null;
  carteira: RespostaDaCarteira | null;
  /** O perfil já veio do site nesta abertura (false = é o guardado, da última vez). */
  perfilDoSite: boolean;
  erroDoPerfil: string | null;
  erroDaCarteira: string | null;
  recarregarPerfil: () => Promise<void>;
  recarregarCarteira: () => Promise<void>;
  /** Depois de qualquer gravação da conta: relê o perfil e a carteira, e todos os ecrãs mudam. */
  depoisDeGravar: () => Promise<void>;
};

const Contexto = createContext<Estado | null>(null);

export function useConta(): Estado {
  const s = useContext(Contexto);
  if (!s) throw new Error("useConta fora do ContaProvider");
  return s;
}

/** A leitura do perfil: o modelo de 15-11 (d10) vem ao lado e junta-se, `null` antes da data. */
export async function lerPerfilDoSite(): Promise<Perfil> {
  const r = await pedir<{ perfil: Perfil; novoModelo?: NovoModeloDoPerfil | null }>("/api/profissionais/perfil");
  return { ...r.perfil, novoModelo: r.novoModelo ?? null };
}

export const lerCarteiraDoSite = () => pedir<RespostaDaCarteira>("/api/profissionais/carteira");

export function ContaProvider({ children, activo }: { children: ReactNode; activo: boolean }) {
  const lidoPerfil = useLeitura<Perfil>(CHAVES.perfil);
  const lidaCarteira = useLeitura<RespostaDaCarteira>(CHAVES.carteira);
  const [erroDoPerfil, setErroDoPerfil] = useState<string | null>(null);
  const [erroDaCarteira, setErroDaCarteira] = useState<string | null>(null);

  const recarregarPerfil = useCallback(async () => {
    try {
      await leituras.ler(CHAVES.perfil, lerPerfilDoSite);
      setErroDoPerfil(null);
    } catch (e) {
      setErroDoPerfil(e instanceof ErroDaApi ? e.message : "Não foi possível ler o perfil.");
    }
  }, []);

  const recarregarCarteira = useCallback(async () => {
    try {
      await leituras.ler(CHAVES.carteira, lerCarteiraDoSite);
      setErroDaCarteira(null);
    } catch (e) {
      setErroDaCarteira(e instanceof ErroDaApi ? e.message : "Não foi possível ler a carteira.");
    }
  }, []);

  const depoisDeGravar = useCallback(async () => {
    await Promise.all([recarregarPerfil(), recarregarCarteira()]);
  }, [recarregarPerfil, recarregarCarteira]);

  // Começa a ler logo que há sessão — ao abrir a app, ainda com o logotipo no ecrã.
  useEffect(() => {
    if (!activo) {
      setErroDoPerfil(null);
      setErroDaCarteira(null);
      return;
    }
    void recarregarPerfil();
    void recarregarCarteira();
  }, [activo, recarregarPerfil, recarregarCarteira]);

  // Sem sessão não há conta no ecrã (a camada esqueceu-a ao sair).
  const perfil = activo ? (lidoPerfil?.valor ?? null) : null;
  const carteira = activo ? (lidaCarteira?.valor ?? null) : null;
  const perfilDoSite = Boolean(activo && lidoPerfil?.doSite);

  const valor = useMemo<Estado>(
    () => ({ perfil, carteira, perfilDoSite, erroDoPerfil, erroDaCarteira, recarregarPerfil, recarregarCarteira, depoisDeGravar }),
    [perfil, carteira, perfilDoSite, erroDoPerfil, erroDaCarteira, recarregarPerfil, recarregarCarteira, depoisDeGravar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
