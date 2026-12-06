import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { pedir, quandoPerderASessao } from "../lib/api";
import { esquecerToken, guardarToken, lerEstadoDaBiometria, lerToken } from "../lib/sessao";
import { abrirComBiometria, biometriaDisponivel, desligarBiometria, perguntarDepoisDeEntrar } from "../lib/biometria";
import { BIOMETRIA_MUDOU, type TipoDeBiometria } from "../../../src/lib/entrar-com-biometria";
import { desligarAvisos, ligarAvisosSeQuiser } from "../lib/avisos";
import { esquecerDestino } from "../lib/destino-pendente";
import { apagarImagensGuardadas } from "../lib/imagens-guardadas";
import { CHAVES_DO_ARRANQUE, leituras } from "../lib/leituras";

/**
 * A SESSÃO DO PROFISSIONAL NA APP.
 *
 * Ao abrir, a app renova o token no site (`/api/profissionais/sessao`): os
 * trinta dias passam a contar de hoje, e uma conta suspensa fica logo à porta.
 * Sem rede, fica com o token que tem — sair por falta de internet seria
 * obrigá-lo a escrever a palavra-passe no meio da rua.
 *
 * ABRE LOGO DENTRO — d153 (29-11-2026). Com token, a app traz do telemóvel o
 * perfil e a carteira da última vez e entra já, com o logotipo no ecrã a
 * esconder a troca; a renovação corre por trás (um 401 faz sair, como antes).
 * Antes esperava pela renovação com o ecrã vazio. Ao sair, a camada das
 * leituras esquece tudo: nada desta conta fica para a seguinte.
 *
 * ENTRAR COM A IMPRESSÃO DIGITAL — d231 (06-12-2026). Com ela activa, a app
 * pede-a antes de tudo (antes até das leituras guardadas). Se a pessoa
 * cancelar, fica no Entrar com o botão «Entrar com a impressão digital» para
 * tentar outra vez (`bloqueada`); se o cofre já não abrir (a biometria do
 * telemóvel mudou), desliga-se e só a palavra-passe serve (`avisoDaBiometria`).
 * Entrar com a palavra-passe desliga a que houver e pergunta outra vez (depois
 * dos avisos, para as duas perguntas não se atropelarem). Sair desliga-a.
 */

type Sessao = {
  carregando: boolean;
  ligado: boolean;
  nome: string | null;
  entrar: (email: string, palavraPasse: string) => Promise<void>;
  /** Fica dentro com um token que o site já deu — ao escolher a palavra-passe pelo link do email. */
  entrarComToken: (token: string, nome: string) => Promise<void>;
  sair: () => Promise<void>;
  /** A impressão digital está activa mas ficou por dar (cancelou): o Entrar mostra o botão para tentar outra vez. */
  bloqueada: TipoDeBiometria | null;
  /** Tenta outra vez a impressão digital (o botão do Entrar). */
  desbloquear: () => Promise<void>;
  /** A frase do Entrar quando o cofre já não abre. */
  avisoDaBiometria: string | null;
};

const Contexto = createContext<Sessao | null>(null);

export function useSessao(): Sessao {
  const s = useContext(Contexto);
  if (!s) throw new Error("useSessao fora do SessaoProvider");
  return s;
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const [carregando, setCarregando] = useState(true);
  const [ligado, setLigado] = useState(false);
  const [nome, setNome] = useState<string | null>(null);
  const [bloqueada, setBloqueada] = useState<TipoDeBiometria | null>(null);
  const [avisoDaBiometria, setAvisoDaBiometria] = useState<string | null>(null);

  const sair = useCallback(async () => {
    esquecerDestino();
    // Os mapas e as fotografias dos trabalhos não ficam no telemóvel de quem saiu.
    apagarImagensGuardadas();
    // O perfil, a carteira e o resto das leituras guardadas (d153).
    leituras.esquecerTudo();
    await desligarAvisos();
    await esquecerToken();
    setBloqueada(null);
    setLigado(false);
    setNome(null);
  }, []);

  /** Com sessão (já desbloqueada, se for o caso): abre logo dentro e renova por trás. */
  const abrirComSessao = useCallback(async () => {
    await leituras.doTelemovel(CHAVES_DO_ARRANQUE);
    setBloqueada(null);
    setAvisoDaBiometria(null);
    setLigado(true);
    setCarregando(false);
    try {
      const r = await pedir<{ nome: string; token: string }>("/api/profissionais/sessao", { metodo: "POST" });
      await guardarToken(r.token, "renovacao");
      setNome(r.nome);
      void ligarAvisosSeQuiser();
    } catch {
      // 401 já fez sair (quandoPerderASessao); qualquer outra falha (rede, servidor) mantém-no dentro.
    }
  }, []);

  /**
   * A impressão digital, ao abrir. `true` = pode seguir com a sessão; `false` =
   * fica no Entrar (cancelou, ou o cofre já não abre).
   */
  const passarPelaBiometria = useCallback(async (): Promise<boolean> => {
    if (!(await lerEstadoDaBiometria()).activa) return true;
    const r = await abrirComBiometria();
    if (r === "ok") return true;
    if (r === "cancelado") {
      setBloqueada((await biometriaDisponivel()) ?? "digital");
      return false;
    }
    // O cofre já não abre: o que ficou desta conta no telemóvel vai-se, como ao sair.
    setAvisoDaBiometria(BIOMETRIA_MUDOU);
    await sair();
    return false;
  }, [sair]);

  const desbloquear = useCallback(async () => {
    try {
      if (!(await passarPelaBiometria())) return;
      if (await lerToken()) await abrirComSessao();
    } catch {
      /* o cofre não respondeu: fica no Entrar */
    }
  }, [passarPelaBiometria, abrirComSessao]);

  useEffect(() => {
    quandoPerderASessao(() => void sair());
    return () => quandoPerderASessao(null);
  }, [sair]);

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

  /** Depois de entrar com a palavra-passe ou o link: os avisos e, a seguir, a pergunta da impressão digital. */
  const depoisDeEntrar = useCallback(() => {
    setBloqueada(null);
    setAvisoDaBiometria(null);
    void ligarAvisosSeQuiser()
      .catch(() => {})
      .then(() => perguntarDepoisDeEntrar())
      .catch(() => {});
  }, []);

  const entrar = useCallback(async (email: string, palavraPasse: string) => {
    const r = await pedir<{ nome: string; token: string }>("/api/profissionais/entrar", {
      metodo: "POST",
      corpo: { email: email.trim(), palavraPasse, paraApp: true },
      semSessao: true,
    });
    leituras.esquecerTudo();
    // A impressão digital que houvesse era da sessão de antes: desliga-se, e pergunta-se outra vez.
    await desligarBiometria();
    await guardarToken(r.token);
    setNome(r.nome);
    setLigado(true);
    depoisDeEntrar();
  }, [depoisDeEntrar]);

  const entrarComToken = useCallback(async (token: string, nomeDele: string) => {
    leituras.esquecerTudo();
    await desligarBiometria();
    await guardarToken(token);
    setNome(nomeDele);
    setLigado(true);
    depoisDeEntrar();
  }, [depoisDeEntrar]);

  const valor = useMemo(
    () => ({ carregando, ligado, nome, entrar, entrarComToken, sair, bloqueada, desbloquear, avisoDaBiometria }),
    [carregando, ligado, nome, entrar, entrarComToken, sair, bloqueada, desbloquear, avisoDaBiometria],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
