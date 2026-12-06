import { checkRateLimit } from "./rate-limit";
import { diaEmLisboa } from "./hora-de-lisboa";

/**
 * O TECTO DIÁRIO DA ANÁLISE DE FOTOGRAFIAS — d232, 06-12-2026.
 *
 * Desde a d228 a análise do simulador lê as fotografias com um modelo pago, e a
 * rota é pública. O travão de 20 por minuto não chega: quem a descobrir pode
 * gastar o dia inteiro, minuto a minuto. Aqui há dois tectos por dia de
 * Lisboa — um por endereço e um global — e, ao passar um deles, o simulador
 * não pára: a rota cai na estimativa local (a mesma de quando não há chave) e
 * o cliente continua o pedido.
 *
 * Só conta quando o modelo vai mesmo ser chamado. A equipa é avisada, por
 * dentro, ao chegar a 80 % do tecto global e ao chegar ao tecto (uma vez cada,
 * por dia) — nada vai a clientes.
 */
export const TECTO_DO_DIA_POR_IP = 20;
export const TECTO_DO_DIA_GLOBAL = 400;
/** A partir daqui (80 % do global) a equipa recebe o primeiro aviso. */
export const AVISO_DO_DIA_GLOBAL = 320;
/** Um dia e uma folga: a chave leva a data de Lisboa, o prazo só limpa o que sobra. */
const JANELA_DO_DIA_S = 26 * 3600;

export type DecisaoDoTecto = { pode: true } | { pode: false; motivo: "ip" | "global" };

type Avisar = (a: { chave: string; titulo: string; corpo: string }) => Promise<void>;

async function avisarAEquipa(a: { chave: string; titulo: string; corpo: string }): Promise<void> {
  try {
    const { avisarAEquipaDoSuporte } = await import("./avisos-a-equipa-na-base");
    await avisarAEquipaDoSuporte({
      chave: a.chave,
      tipo: "suporte",
      pedidoId: null,
      telefone: null,
      desde: new Date(),
      seccao: "mesa",
      titulo: a.titulo,
      corpo: a.corpo,
      url: "/admin?section=mesa",
    });
  } catch {
    /* um aviso que falhe nunca segura o cliente */
  }
}

/**
 * Pode esta máquina pedir mais uma análise com o modelo hoje? Conta o pedido
 * (por endereço e global). Nunca lança.
 */
export async function podeAnalisarComOModelo(
  ip: string,
  agora: Date = new Date(),
  avisar: Avisar = avisarAEquipa,
): Promise<DecisaoDoTecto> {
  try {
    const dia = diaEmLisboa(agora);
    // Primeiro o endereço: quem já passou o seu tecto não gasta o de todos.
    const porIp = await checkRateLimit(`analyze-dia-ip:${dia}:${ip}`, TECTO_DO_DIA_POR_IP, JANELA_DO_DIA_S);
    if (!porIp.allowed) return { pode: false, motivo: "ip" };
    const global = await checkRateLimit(`analyze-dia-global:${dia}`, TECTO_DO_DIA_GLOBAL, JANELA_DO_DIA_S);
    if (global.count >= AVISO_DO_DIA_GLOBAL && global.count - 1 < AVISO_DO_DIA_GLOBAL) {
      await avisar({
        chave: `tecto-ia-80:${dia}`,
        titulo: "Simulador: a análise de fotografias vai a 80 % do tecto do dia",
        corpo: `${global.count} análises com o modelo hoje, de um tecto de ${TECTO_DO_DIA_GLOBAL}. Ao chegar lá, o simulador usa a estimativa local até amanhã.`,
      });
    }
    if (!global.allowed) {
      if (global.count === TECTO_DO_DIA_GLOBAL + 1) {
        await avisar({
          chave: `tecto-ia-100:${dia}`,
          titulo: "Simulador: o tecto diário da análise de fotografias foi atingido",
          corpo: `Foram ${TECTO_DO_DIA_GLOBAL} análises com o modelo hoje. Até amanhã o simulador responde com a estimativa local. Se não foi um dia de muitos pedidos, convém ver de onde vêm.`,
        });
      }
      return { pode: false, motivo: "global" };
    }
    return { pode: true };
  } catch {
    // Sem travão não se corta o cliente: o de 20 por minuto continua a valer.
    return { pode: true };
  }
}
