/**
 * O ESTADO DE UM PEDIDO — A FONTE ÚNICA. d197-F1, 03-12-2026.
 *
 * Havia pelo menos cinco leituras do mesmo pedido: a tabela S9
 * (`estadoDoPedidoParaOCliente`, app + /conta), a d53
 * (`estadoDoPedidoAoCliente`, /pedido/[token]), o `status` cru que as
 * ferramentas da Vitória davam ao modelo, as fases da app Pro e o estado da
 * Mesa. Por isso o site, a app e o WhatsApp podiam dizer coisas diferentes no
 * mesmo minuto.
 *
 * Aqui, uma só conta, pura: `estadoDoPedido(entrada)` →
 *   { fase, subfase, quemAge, proximoPasso, prazoHoras, frases: { cliente, parceiro, equipa } }
 *
 * - `fase` é a mesma para todos; a frase ao cliente É a da tabela S9 (a
 *   mesma função, chamada daqui), por isso a app, a conta e a Vitória não
 *   podem divergir;
 * - `faseDaPagina` traduz a leitura da d53 (/pedido/[token]) para a mesma
 *   `fase` — o teste de paridade (`d197-f1-estado-do-pedido.test.ts`) prova
 *   que as duas dizem o mesmo para os mesmos pedidos;
 * - `quemAge`, `proximoPasso` e `prazoHoras` são para a Mesa e para o carteiro;
 * - `frases.parceiro` é a frase curta do lado do parceiro (a app Pro lê-a pela
 *   especificação deixada ao departamento de Apps).
 */
import { estadoDoPedidoParaOCliente, type ContratadoDoPedido } from "./pedido-para-a-app";
import { fimDoEstado } from "./fim-do-pedido";
import type { EstadoAoCliente } from "./estado-do-pedido-ao-cliente";
import { VALOR_UNICO_EM_PREPARACAO } from "./promessas-publicas";

export const FASES_DO_PEDIDO = [
  "a_conferir",
  "precisa_de_si",
  "aos_parceiros",
  "com_propostas",
  "valor_unico_em_preparacao",
  "valor_unico_por_aceitar",
  "valor_unico_aceite",
  "preco_clyon_por_enviar",
  "preco_clyon_por_responder",
  "preco_clyon_aceite",
  "contratado",
  "por_confirmar",
  "concluido",
  "cancelado",
  "arquivado",
] as const;

export type FaseDoPedido = (typeof FASES_DO_PEDIDO)[number];
export type QuemAge = "cliente" | "parceiro" | "equipa" | "ninguem";

/**
 * O que a conta precisa — o mesmo que a tabela S9 lê (`resumoDoPedidoParaOCliente`),
 * mais `aClyonResponde` (`quemNegoceia` = «clyon»: registado pela equipa, ou
 * sem email): aí, enviado aos parceiros, quem responde ao cliente é a CLYON,
 * com o valor único (d39) — como a página d53 já dizia.
 */
export type EntradaDoEstado = Parameters<typeof estadoDoPedidoParaOCliente>[0] & { aClyonResponde?: boolean };

export type EstadoDoPedido = {
  fase: FaseDoPedido;
  /** Dentro do contratado: a fase do trabalho (a_executar, a_confirmar…), ou null. */
  subfase: ContratadoDoPedido["fase"] | null;
  quemAge: QuemAge;
  /** O próximo passo, dito à equipa. */
  proximoPasso: string;
  /** Quanto tempo, em horas, até alguém dever olhar se nada acontecer (null = sem prazo). */
  prazoHoras: number | null;
  frases: { cliente: string; parceiro: string; equipa: string };
};

/** A fase, pela MESMA ordem da tabela S9 (a primeira linha que se aplica). */
export function faseDoPedido(p: EntradaDoEstado): FaseDoPedido {
  const status = String(p.status ?? "");
  if (fimDoEstado(status) === "arquivado" && Number(p.canceladoPeloCliente) !== 1) return "arquivado";
  if (["cancelado", "rejeitado", "arquivado"].includes(status) || Number(p.canceladoPeloCliente) === 1) return "cancelado";
  if (p.precisaDeSi) return "precisa_de_si";
  if (status === "concluido") return "concluido";
  if (p.contratado) {
    if (p.contratado.fase === "confirmado" || p.contratado.fase === "pago") return "concluido";
    if (p.contratado.fase === "a_confirmar") return "por_confirmar";
    return "contratado";
  }
  if (p.trabalhoClyon) {
    if (p.precoAceite) return "preco_clyon_aceite";
    if (p.precoEnviado) return "preco_clyon_por_responder";
    return "preco_clyon_por_enviar";
  }
  if (p.valorUnico && p.valorUnicoAceite) return "valor_unico_aceite";
  if (p.valorUnico) return "valor_unico_por_aceitar";
  if (p.enviado && p.aClyonResponde) return "valor_unico_em_preparacao";
  if (p.comPropostas > 0) return "com_propostas";
  if (p.enviado) return "aos_parceiros";
  return "a_conferir";
}

type Regra = { quemAge: QuemAge; proximoPasso: string; prazoHoras: number | null; parceiro: string };

/*
 * Quem age e o que vem a seguir, por fase. Os prazos são os que já existem nas
 * rotinas (d88 «Pedir o que falta» 30 min; d25 selo das 3 h; d102 sem
 * propostas 24 h; d179 validade; d76/«libertar-por-prazo» 48 h) — aqui ficam
 * escritos num só sítio para a Mesa e o carteiro os lerem.
 */
const REGRAS: Readonly<Record<FaseDoPedido, Regra>> = Object.freeze({
  a_conferir: { quemAge: "equipa", proximoPasso: "Conferir o pedido e enviá-lo aos parceiros", prazoHoras: 3, parceiro: "Ainda não foi enviado aos parceiros" },
  precisa_de_si: { quemAge: "cliente", proximoPasso: "Esperar pelos detalhes que se pediram ao cliente", prazoHoras: 24, parceiro: "À espera de detalhes do cliente" },
  aos_parceiros: { quemAge: "parceiro", proximoPasso: "Esperar pelas propostas dos parceiros", prazoHoras: 24, parceiro: "Pedido novo — envie a sua proposta" },
  com_propostas: { quemAge: "cliente", proximoPasso: "O cliente escolhe uma proposta", prazoHoras: 48, parceiro: "Proposta enviada — o cliente está a escolher" },
  valor_unico_em_preparacao: { quemAge: "equipa", proximoPasso: "Preparar o valor único e enviá-lo ao cliente", prazoHoras: 3, parceiro: "Proposta enviada — a CLYON fala com o cliente" },
  valor_unico_por_aceitar: { quemAge: "cliente", proximoPasso: "O cliente responde ao orçamento da CLYON", prazoHoras: 48, parceiro: "O cliente está a decidir" },
  valor_unico_aceite: { quemAge: "equipa", proximoPasso: "Escolher o parceiro e adjudicar", prazoHoras: 3, parceiro: "O cliente aceitou — a CLYON escolhe quem faz" },
  preco_clyon_por_enviar: { quemAge: "equipa", proximoPasso: "Preparar e enviar o preço da CLYON", prazoHoras: 3, parceiro: "A CLYON está a preparar o preço" },
  preco_clyon_por_responder: { quemAge: "cliente", proximoPasso: "O cliente responde ao preço da CLYON", prazoHoras: 48, parceiro: "O cliente está a decidir" },
  preco_clyon_aceite: { quemAge: "equipa", proximoPasso: "Escolher o parceiro e adjudicar", prazoHoras: 3, parceiro: "O cliente aceitou — a CLYON escolhe quem faz" },
  contratado: { quemAge: "parceiro", proximoPasso: "O parceiro marca o dia e faz o trabalho", prazoHoras: null, parceiro: "Trabalho adjudicado — combine o dia e faça o trabalho" },
  por_confirmar: { quemAge: "cliente", proximoPasso: "O cliente confirma que o trabalho está feito", prazoHoras: 48, parceiro: "Trabalho feito — à espera da confirmação do cliente" },
  concluido: { quemAge: "ninguem", proximoPasso: "Nada — o pedido está concluído", prazoHoras: null, parceiro: "Concluído" },
  cancelado: { quemAge: "ninguem", proximoPasso: "Nada — o pedido foi cancelado", prazoHoras: null, parceiro: "Cancelado" },
  arquivado: { quemAge: "ninguem", proximoPasso: "Nada — o pedido foi arquivado", prazoHoras: null, parceiro: "Arquivado" },
});

export function estadoDoPedido(p: EntradaDoEstado): EstadoDoPedido {
  const fase = faseDoPedido(p);
  const r = REGRAS[fase];
  return {
    fase,
    subfase: p.contratado ? p.contratado.fase : null,
    quemAge: r.quemAge,
    proximoPasso: r.proximoPasso,
    prazoHoras: r.prazoHoras,
    frases: {
      // A frase da tabela S9 — a mesma da app e da conta; só o valor em preparação (d53) tem a sua.
      cliente: fase === "valor_unico_em_preparacao" ? VALOR_UNICO_EM_PREPARACAO : estadoDoPedidoParaOCliente(p),
      parceiro: r.parceiro,
      equipa: r.proximoPasso,
    },
  };
}

/**
 * A leitura da d53 (/pedido/[token]) na mesma fase. A d53 só fala antes do
 * parceiro escolhido (devolve null quando o resto da página fala): aí não há
 * fase a comparar.
 */
export function faseDaPagina(e: EstadoAoCliente | null): FaseDoPedido | null {
  switch (e) {
    case "a_conferir":
      return "a_conferir";
    case "enviado":
      return "aos_parceiros";
    case "valor_unico_em_preparacao":
      return "valor_unico_em_preparacao";
    case "valor_unico_aceite":
      return "valor_unico_aceite";
    default:
      return null;
  }
}

/** As fases em que a página d53 e a tabela S9 têm de concordar (as outras, a página deixa ao resto). */
export function fasesCompativeis(daPagina: FaseDoPedido | null, daTabela: FaseDoPedido): boolean {
  if (daPagina == null) return true;
  if (daPagina === daTabela) return true;
  // «Enviado» na d53 cobre os dois lados da S9: à espera e já com propostas.
  if (daPagina === "aos_parceiros" && daTabela === "com_propostas") return true;
  return false;
}

/*
 * A leitura da página do pedido (/pedido/[token], d53) e as suas frases, pela
 * mesma porta: quem mostra um pedido ao cliente importa daqui.
 */
export { FRASE_DO_ESTADO, estadoDoPedidoAoCliente } from "./estado-do-pedido-ao-cliente";
