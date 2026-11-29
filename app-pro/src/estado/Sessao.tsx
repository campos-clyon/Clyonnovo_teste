import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { pedir, quandoPerderASessao } from "../lib/api";
import { esquecerToken, guardarToken, lerToken } from "../lib/sessao";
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
 */

type Sessao = {
  carregando: boolean;
  ligado: boolean;
  nome: string | null;
  entrar: (email: string, palavraPasse: string) => Promise<void>;
  /** Fica dentro com um token que o site já deu — ao escolher a palavra-passe pelo link do email. */
  entrarComToken: (token: string, nome: string) => Promise<void>;
  sair: () => Promise<void>;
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

  const sair = useCallback(async () => {
    esquecerDestino();
    // Os mapas e as fotografias dos trabalhos não ficam no telemóvel de quem saiu.
    apagarImagensGuardadas();
    // O perfil, a carteira e o resto das leituras guardadas (d153).
    leituras.esquecerTudo();
    await desligarAvisos();
    await esquecerToken();
    setLigado(false);
    setNome(null);
  }, []);

  useEffect(() => {
    quandoPerderASessao(() => void sair());
    return () => quandoPerderASessao(null);
  }, [sair]);

  useEffect(() => {
    (async () => {
      try {
        if (!(await lerToken())) {
          // Sem sessão não ficam leituras de ninguém (uma saída que não chegou a apagar).
          leituras.esquecerTudo();
          return;
        }
        await leituras.doTelemovel(CHAVES_DO_ARRANQUE);
        setLigado(true);
        setCarregando(false);
        try {
          const r = await pedir<{ nome: string; token: string }>("/api/profissionais/sessao", { metodo: "POST" });
          await guardarToken(r.token);
          setNome(r.nome);
          void ligarAvisosSeQuiser();
        } catch {
          // 401 já fez sair (quandoPerderASessao); qualquer outra falha (rede, servidor) mantém-no dentro.
        }
      } catch {
        /* o cofre não respondeu: abre sem sessão */
      } finally {
        setCarregando(false);
      }
    })();
  }, []);

  const entrar = useCallback(async (email: string, palavraPasse: string) => {
    const r = await pedir<{ nome: string; token: string }>("/api/profissionais/entrar", {
      metodo: "POST",
      corpo: { email: email.trim(), palavraPasse, paraApp: true },
      semSessao: true,
    });
    leituras.esquecerTudo();
    await guardarToken(r.token);
    setNome(r.nome);
    setLigado(true);
    void ligarAvisosSeQuiser();
  }, []);

  const entrarComToken = useCallback(async (token: string, nomeDele: string) => {
    leituras.esquecerTudo();
    await guardarToken(token);
    setNome(nomeDele);
    setLigado(true);
    void ligarAvisosSeQuiser();
  }, []);

  const valor = useMemo(
    () => ({ carregando, ligado, nome, entrar, entrarComToken, sair }),
    [carregando, ligado, nome, entrar, entrarComToken, sair],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
