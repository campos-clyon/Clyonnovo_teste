import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { pedir, quandoPerderASessao, SESSAO_TERMINOU } from "../lib/api";
import { registarSeJaAutorizado, tirarTelemovelDaConta } from "../lib/avisos";
import { esquecerCodigoDoAparelho } from "../lib/codigo-do-aparelho";
import type { ComoEntrou, SessaoNova } from "../lib/entrada";
import { lerAContaAoArrancar } from "../lib/conta";
import { apagarTudoDaConta } from "../lib/guardado";
import { CHAVES_DO_ARRANQUE, leituras } from "../lib/leituras";
import { abrirComBiometria, biometriaDisponivel, perguntarDepoisDeEntrar } from "../lib/biometria";
import { BIOMETRIA_MUDOU, type TipoDeBiometria } from "../../../src/lib/entrar-com-biometria";
import {
  desligarNoCofre,
  esquecerSessao,
  lerEstadoDaBiometria,
  guardarEmail,
  guardarEntrada,
  guardarToken,
  lerEmail,
  lerEntrada,
  lerToken,
} from "../lib/sessao";

/**
 * A SESSÃO DO CLIENTE NA APP — d8 (27-10-2026), versão 2 (28-10-2026).
 *
 * Ao abrir, a app renova o token no site (`POST /api/cliente/sessao`, R2): os
 * trinta dias passam a contar de hoje e o site regista a abertura com a
 * versão. Sem rede, fica com o token que tem. Um 401 — aqui ou em qualquer
 * outra chamada — apaga o token e volta ao Entrar com «A sua sessão terminou.
 * Entre outra vez.».
 *
 * TROCAR DE CONTA (E1a): só depois de o site dar a sessão nova. Primeiro sai
 * da antiga — tira o telemóvel dela no site (R6, com o token antigo), apaga o
 * token, a lista guardada e o rascunho — e só depois guarda a nova.
 *
 * SAIR: o mesmo, e o código do aparelho deita-se fora (o seguinte nasce no
 * próximo pedido de link).
 *
 * AS LEITURAS GUARDADAS — d153 (29-11-2026). Ao abrir com sessão, a conta e a
 * carteira da última vez vêm do telemóvel e as do site começam a vir, com o
 * logotipo ainda no ecrã. Sair ou trocar de conta esquece-as
 * (`apagarTudoDaConta`).
 *
 * ENTRAR COM A IMPRESSÃO DIGITAL — d231 (06-12-2026), como na CLYON Pro. Com
 * ela activa, a app pede-a antes de tudo. Se a pessoa cancelar, fica como sem
 * conta, e o Entrar e o Perfil mostram «Entrar com a impressão digital» para
 * tentar outra vez (`bloqueada`); se o cofre já não abrir (a biometria do
 * telemóvel mudou), sai da conta e diz porquê. Entrar de outra forma desliga
 * a que houver e pergunta outra vez (depois do pedido dos avisos). Sair
 * desliga-a.
 */

export type AvisoDaEntrada = { texto: string; tom: "bom" | "mau" | "aviso" };

type Sessao = {
  carregando: boolean;
  ligado: boolean;
  email: string | null;
  entrada: ComoEntrou | null;
  /** O aviso a mostrar no Entrar (a sessão que terminou, o «Não sou eu»). */
  aviso: AvisoDaEntrada | null;
  mostrarAviso: (aviso: AvisoDaEntrada | null) => void;
  /** Fica dentro com a sessão que o site deu (R1). Se já havia outra conta, sai dela primeiro. */
  entrarComSessaoNova: (s: SessaoNova) => Promise<void>;
  sair: () => Promise<void>;
  /** A impressão digital está activa mas ficou por dar (cancelou). */
  bloqueada: TipoDeBiometria | null;
  /** Tenta outra vez a impressão digital. */
  desbloquear: () => Promise<void>;
};

const Contexto = createContext<Sessao | null>(null);

export function useSessao(): Sessao {
  const s = useContext(Contexto);
  if (!s) throw new Error("useSessao fora do SessaoProvider");
  return s;
}

/** Tira tudo da conta deste telemóvel. `noSite`: também tira o telemóvel dos avisos dela (com o token dela). */
async function largarAConta(noSite: boolean): Promise<void> {
  if (noSite) await tirarTelemovelDaConta(await lerToken());
  await esquecerSessao();
  apagarTudoDaConta();
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [ligado, setLigado] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [entrada, setEntrada] = useState<ComoEntrou | null>(null);
  const [aviso, setAviso] = useState<AvisoDaEntrada | null>(null);
  const [bloqueada, setBloqueada] = useState<TipoDeBiometria | null>(null);

  const ficarFora = useCallback(() => {
    setLigado(false);
    setEmail(null);
    setEntrada(null);
  }, []);

  const sair = useCallback(async () => {
    await largarAConta(true);
    await esquecerCodigoDoAparelho();
    setBloqueada(null);
    ficarFora();
  }, [ficarFora]);

  /** Com sessão (já desbloqueada, se for o caso): abre logo dentro e renova por trás. */
  const abrirComSessao = useCallback(async () => {
    await leituras.doTelemovel(CHAVES_DO_ARRANQUE);
    lerAContaAoArrancar();
    setEmail(await lerEmail());
    const e = await lerEntrada();
    setEntrada(e === "google" || e === "link" || e === "palavra-passe" ? e : null);
    // Com token, abre logo dentro: a renovação corre por trás (com rede
    // lenta eram até 20 s de ecrã vazio à espera dela). Um 401 faz sair.
    setBloqueada(null);
    setLigado(true);
    setCarregando(false);
    try {
      const r = await pedir<{ token: string }>("/api/cliente/sessao", { metodo: "POST" });
      await guardarToken(r.token, "renovacao");
      void registarSeJaAutorizado();
    } catch {
      // O 401 já fez sair (quandoPerderASessao); sem rede ou com o site em baixo, fica dentro.
    }
  }, []);

  /** A impressão digital, ao abrir. `true` = pode seguir com a sessão. */
  const passarPelaBiometria = useCallback(async (): Promise<boolean> => {
    if (!(await lerEstadoDaBiometria()).activa) return true;
    const r = await abrirComBiometria();
    if (r === "ok") return true;
    if (r === "cancelado") {
      setBloqueada((await biometriaDisponivel()) ?? "digital");
      return false;
    }
    // O cofre já não abre: o que ficou desta conta no telemóvel vai-se, como ao sair.
    await largarAConta(false);
    setAviso({ texto: BIOMETRIA_MUDOU, tom: "aviso" });
    ficarFora();
    return false;
  }, [ficarFora]);

  const desbloquear = useCallback(async () => {
    try {
      if (!(await passarPelaBiometria())) return;
      if (await lerToken()) await abrirComSessao();
    } catch {
      /* o cofre não respondeu: fica como sem conta */
    }
  }, [passarPelaBiometria, abrirComSessao]);

  useEffect(() => {
    quandoPerderASessao(() => {
      setAviso({ texto: SESSAO_TERMINOU, tom: "mau" });
      void largarAConta(false).then(ficarFora);
    });
    return () => quandoPerderASessao(null);
  }, [ficarFora]);

  useEffect(() => {
    (async () => {
      try {
        if (!(await passarPelaBiometria())) return;
        if (!(await lerToken())) {
          // Sem sessão não ficam leituras de ninguém (uma saída que não chegou a apagar).
          leituras.esquecerTudo();
          return;
        }
        await abrirComSessao();
      } catch {
        /* o cofre não respondeu: abre sem sessão */
      } finally {
        setCarregando(false);
      }
    })();
    // Só ao arrancar.
  }, []);

  const entrarComSessaoNova = useCallback(async (s: SessaoNova) => {
    const antiga = await lerToken();
    const emailAntigo = (await lerEmail())?.trim().toLowerCase() ?? null;
    if (antiga && emailAntigo !== s.email) await largarAConta(true);
    // Com a impressão digital por dar, o token antigo não se lê: o que é da outra conta sai só do telemóvel.
    else if (!antiga && emailAntigo && emailAntigo !== s.email && (await lerEstadoDaBiometria()).activa) await largarAConta(false);
    // A impressão digital que houvesse era da sessão de antes: desliga-se, e pergunta-se outra vez.
    await desligarNoCofre();
    await guardarToken(s.token);
    await guardarEmail(s.email);
    await guardarEntrada(s.entrada);
    await esquecerCodigoDoAparelho();
    setEmail(s.email);
    setEntrada(s.entrada);
    setAviso(null);
    setBloqueada(null);
    setLigado(true);
    lerAContaAoArrancar();
    void registarSeJaAutorizado()
      .catch(() => {})
      .then(() => perguntarDepoisDeEntrar())
      .catch(() => {});
  }, []);

  const valor = useMemo(
    () => ({ carregando, ligado, email, entrada, aviso, mostrarAviso: setAviso, entrarComSessaoNova, sair, bloqueada, desbloquear }),
    [carregando, ligado, email, entrada, aviso, entrarComSessaoNova, sair, bloqueada, desbloquear],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
