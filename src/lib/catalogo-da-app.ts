import { SERVICOS_PUBLICOS, nomeDoServico } from "./service-categories";
import { TIPOLOGIAS, TIPOLOGIA_POR_EXTENSO, type Tipologia } from "./tabela-das-mudancas";
import { SUBTITULO_INICIAL, fraseUnica } from "./frase-unica";
import { TELEFONE_DA_CLYON } from "./telefone-da-clyon";
import { NOTA_DOS_PRECOS, precoDeReferencia } from "./preco-de-referencia";
import { passosDeComoFunciona } from "./como-funciona";
import { agoraDoModelo } from "./relogio-do-modelo";
import { perguntasFrequentes } from "./perguntas-frequentes";
import { precoPublicoConhecido } from "./preco-publico-das-mudancas";
import { REGIONS, getRegionCities } from "./seo-data";
import { AVALIACOES_NO_GOOGLE, MES_DAS_CONTAGENS, NOTAS_EM_FRASE, PERFIL_DO_GOOGLE_VERIFICADO } from "./avaliacoes-publicas";
import { confiancaDoInicio, desdeCurto, gruposDoInicio, passosDoInicio } from "./grupos-da-app";
import { reviews } from "./reviews-data";
import { DESMONTAGEM_A_PEDIDO, PEDIDO_URGENTE, PROMESSA_DO_PRAZO } from "./promessas-publicas";
import { quemFaturaEmPalavras } from "./identificacao-legal";
import { AUTORIZA_FOTOS, QUEM_FAZ_O_TRABALHO, tresPassosDepoisDeEnviar } from "./textos-do-pedido";
import { perguntasDoEspacoParaAApp } from "./perguntas-do-espaco";
import { perguntasDoServico } from "./simulador-por-categoria";

/**
 * O CATÁLOGO DA APP DE CLIENTE — R7 (d8 fase 2, S4, 28-10-2026).
 *
 * O que a app precisa para pedir um orçamento, tirado das mesmas fontes do
 * simulador: os serviços que o simulador oferece (com os nomes de
 * `NOMES_DOS_SERVICOS`), o estado do entulho sem big bags, as tipologias da
 * tabela das mudanças, o «quando» sem «hoje», os textos e o WhatsApp.
 *
 * v2 — 29-10-2026 (S12, a app abre sem conta): os preços de referência JÁ
 * ESCRITOS, sempre com o IVA ao lado (`preco-de-referencia.ts`, os mesmos do
 * simulador do site), como funciona, as zonas, as avaliações do Google, as
 * perguntas frequentes e os textos do pedido — todos das mesmas constantes que
 * as páginas do site leem. A app continua sem números, taxas nem IVA no código.
 *
 * Puro: sem base, para se poder testar carácter a carácter.
 */

/** Que detalhes pede cada serviço (o mesmo desenho do simulador). */
const DETALHES: Readonly<Record<string, string>> = {
  recolha_moveis: "moveis",
  recolha_monos: "monos",
  recolha_entulho: "entulho",
  esvaziamento_casa: "esvaziamento",
  esvaziamento_apartamento: "esvaziamento",
  esvaziamento_garagem: "esvaziamento",
  esvaziamento_sotao: "esvaziamento",
  esvaziamento_cave: "esvaziamento",
  esvaziamento_empresa: "esvaziamento",
  mudanca: "mudanca",
  manutencao_casa: "manutencao",
  outro: "outro",
};

/** O «Não entra no cálculo» do simulador, dito da mesma maneira na app. */
export const ETIQUETA_DO_VALOR_DESEJADO = "Quanto conta gastar, com IVA?";
export const AJUDA_DO_VALOR_DESEJADO =
  "Não entra no cálculo. O valor do orçamento é calculado a partir do que nos disse e não muda por causa do que escrever aqui.";
export const SEM_FOTOGRAFIAS = "Sem fotografias, o preço pode mudar no local. Quer continuar sem elas?";

/** `dataDoTrabalho` (d54): quando o trabalho foi contratado, para a frase das faturas do Início; sem ela, vale hoje. */
export function catalogoDaApp(dataDoTrabalho?: Date | null) {
  return {
    ok: true as const,
    servicos: SERVICOS_PUBLICOS.map((c) => ({
      id: c.id,
      nome: nomeDoServico(c.id),
      detalhes: DETALHES[c.id] ?? "outro",
      // O que inclui (a mesma linha da inicial do site) e o preço de referência, com o IVA ao lado.
      inclui: c.description,
      precoReferencia: precoDeReferencia(c.id),
      // O Início (d148): o «desde» curto, com o IVA ao lado; o preço inteiro fica no precoReferencia.
      desdeCurto: desdeCurto(c.id, precoPublicoConhecido()),
      // Garagem, sótão e cave (d5, 31-10-2026): as perguntas do simulador do site, já escritas.
      ...(perguntasDoEspacoParaAApp(c.id) ? { espaco: perguntasDoEspacoParaAApp(c.id) } : {}),
      // O simulador de cada categoria (d1, 03-11-2026): as perguntas dela, pela ordem, com os ids da R12 e do pedido.
      perguntas: perguntasDoServico(c.id),
    })),
    precos: {
      linhas: SERVICOS_PUBLICOS.flatMap((c) => {
        const texto = precoDeReferencia(c.id);
        return texto ? [{ servico: c.id, nome: nomeDoServico(c.id), texto }] : [];
      }),
      nota: NOTA_DOS_PRECOS,
    },
    // O Início (d148): «Do que precisa?» em quatro grupos, cada um com o seu «desde».
    grupos: gruposDoInicio(precoPublicoConhecido()),
    comoFunciona: passosDeComoFunciona(agoraDoModelo()).map((p) => ({ titulo: p.titulo, texto: p.texto })),
    zonas: REGIONS.map((r) => ({ nome: r.name, localidades: getRegionCities(r.slug).map((c) => c.name) })),
    // Só as do Google, com o mês da contagem (regra j da orquestra).
    avaliacoes: {
      resumo: NOTAS_EM_FRASE,
      // As partes do resumo, para o Início as desenhar (d148): a mesma fonte, o mesmo mês.
      nota: AVALIACOES_NO_GOOGLE.nota,
      // d185: sem o perfil do Google verificado, nem o número fixo nem a ligação «Ver no Google»
      // (a app de cliente, sem número, não desenha o bloco da contagem; o resumo fica com a nota).
      numero: PERFIL_DO_GOOGLE_VERIFICADO ? AVALIACOES_NO_GOOGLE.numero : null,
      mes: PERFIL_DO_GOOGLE_VERIFICADO ? MES_DAS_CONTAGENS : null,
      url: PERFIL_DO_GOOGLE_VERIFICADO ? AVALIACOES_NO_GOOGLE.url : null,
      testemunhos: reviews.map((r) => ({ nome: r.name.trim().split(/\s+/)[0], mes: r.date, texto: r.text })),
    },
    // Pelo preço público das mudanças (d7, 11-11-2026): a rota lê-o antes de montar o catálogo.
    perguntas: perguntasFrequentes(precoPublicoConhecido(), agoraDoModelo()).flatMap((c) => c.questions.map((q) => ({ p: q.q, r: q.a }))),
    // Sem big bags nem contentores: a recolha é em sacos ou a granel, à mão.
    entulho: [
      { id: "ensacado", nome: "Já está em sacos" },
      { id: "chao", nome: "Está no chão" },
      { id: "misto", nome: "Uma parte em sacos e outra no chão" },
      { id: "unknown", nome: "Não sei" },
    ],
    entulhoNota: "Se estiver no chão, o parceiro carrega-o no local.",
    tipologias: ([...TIPOLOGIAS] as Tipologia[]).map((t) => ({
      id: t,
      nome: TIPOLOGIA_POR_EXTENSO[t],
    })),
    /*
     * QUANDO — com «Hoje», como no simulador (d8, 31-10-2026): vai como pedido
     * urgente (`today`) e não promete o dia (`PEDIDO_URGENTE`). A app escreve-os
     * e manda o `urgency` do simulador (today, tomorrow, this_week, flexible);
     * numa data à escolha vai `dataPreferida` («AAAA-MM-DD», de amanhã em
     * diante, em Lisboa). Nunca «no próprio dia».
     */
    quando: ["hoje", "amanha", "esta_semana", "data", "flexivel"],
    textos: {
      fraseUnica: fraseUnica(agoraDoModelo()),
      subtituloInicial: SUBTITULO_INICIAL,
      valorDesejadoEtiqueta: ETIQUETA_DO_VALOR_DESEJADO,
      valorDesejadoAjuda: AJUDA_DO_VALOR_DESEJADO,
      semFotos: SEM_FOTOGRAFIAS,
      autorizaFotos: AUTORIZA_FOTOS,
      desmontagem: DESMONTAGEM_A_PEDIDO,
      rodape: `${QUEM_FAZ_O_TRABALHO} ${quemFaturaEmPalavras(agoraDoModelo())}`,
      tresPassos: tresPassosDepoisDeEnviar(agoraDoModelo()),
      notaDosPrecos: NOTA_DOS_PRECOS,
      promessaDoPrazo: PROMESSA_DO_PRAZO,
      pedidoUrgente: PEDIDO_URGENTE,
      // O Início (d148): o que dá confiança, só factos, pela data do modelo.
      confianca: confiancaDoInicio(agoraDoModelo(), dataDoTrabalho),
      passosDoInicio: passosDoInicio(agoraDoModelo()),
    },
    ficheiros: { maximo: 20, tipos: ["image/jpeg", "image/png", "image/webp", "image/heic"] },
    whatsapp: TELEFONE_DA_CLYON,
  };
}

export type CatalogoDaApp = ReturnType<typeof catalogoDaApp>;
