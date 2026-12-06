/*
 * O /llms.txt — d243 (06-12-2026, CEO e dono).
 *
 * Um resumo em texto simples (markdown) do que a CLYON é, para os assistentes
 * de IA que o leem: o que faz, onde, como funciona, quanto custa, como se fala
 * connosco e as páginas que respondem a cada pergunta.
 *
 * NENHUM NÚMERO ESCRITO À MÃO: os preços saem das fontes únicas
 * (precos-publicos.ts, tabela-das-mudancas.ts) pelas mesmas frases que as
 * páginas usam (preco-de-referencia.ts), sempre com o valor com IVA ao lado;
 * o prazo das propostas, o horário, o telefone e a zona também vêm das suas
 * constantes. Mudar um preço muda o /llms.txt no mesmo momento.
 *
 * Só os serviços que se divulgam: recolhas de móveis e monos, esvaziamentos,
 * mudanças e manutenção da casa. O teste `d243-llms-txt.test.ts` guarda isto.
 */

import { ATE_ONDE_SE_TRABALHA } from "./fora-da-zona";
import { faturasPorTrabalhoCurta } from "./pagar-ao-parceiro";
import {
  esvaziamentoComOIvaAoLado,
  MOVEIS_POR_PECA,
  NOTA_DOS_PRECOS,
  PECA_GRANDE,
  precoDeReferencia,
} from "./preco-de-referencia";
import { minimoDaListaEmTexto, precoDaMudancaCurto, type PrecoPublicoDasMudancas } from "./preco-publico-das-mudancas";
import { ESVAZIAMENTO_POR_TIPOLOGIA } from "./precos-publicos";
import { ATENDIMENTO, PROMESSA_DO_PRAZO } from "./promessas-publicas";
import { BUSINESS_EMAIL, REGIONS, SITE_URL } from "./seo-data";
import { MINIMO_DE_HORAS } from "./tabela-das-mudancas";
import { TELEFONE_DA_CLYON_LEGIVEL, WHATSAPP_DA_CLYON } from "./telefone-da-clyon";

/** As páginas que respondem a cada pergunta — todas no sitemap (o teste confere). */
export const PAGINAS_DO_LLMS_TXT: ReadonlyArray<{ caminho: string; titulo: string; resumo: string }> = [
  { caminho: "/", titulo: "Página inicial", resumo: "o que é a CLYON e os serviços" },
  { caminho: "/como-funciona", titulo: "Como funciona", resumo: "do pedido às propostas, à escolha do parceiro e ao pagamento" },
  { caminho: "/simulador", titulo: "Simulador", resumo: "estimativa do preço e pedido de propostas" },
  { caminho: "/precos", titulo: "Preços", resumo: "os preços de referência de todos os serviços, com IVA" },
  { caminho: "/recolha-de-moveis", titulo: "Recolha de móveis", resumo: "por peça, em Lisboa e na Margem Sul" },
  { caminho: "/recolha-de-monos", titulo: "Recolha de monos", resumo: "monos e volumes grandes" },
  { caminho: "/precos/recolha-de-monos-e-moveis", titulo: "Quanto custa a recolha de monos e móveis", resumo: "exemplos com as contas feitas" },
  { caminho: "/esvaziamento-de-casas", titulo: "Esvaziamento de casas", resumo: "de T0 a moradia, heranças, mudanças e arrendamentos" },
  { caminho: "/precos/esvaziamento-de-casas", titulo: "Quanto custa esvaziar uma casa", resumo: "preço por tipologia" },
  { caminho: "/mudancas", titulo: "Mudanças", resumo: "mudanças de casa à hora, com parceiros da zona" },
  { caminho: "/mudancas-baratas", titulo: "Mudanças baratas em Lisboa: quanto custa", resumo: "o preço por hora, o mínimo e como pagar menos" },
  { caminho: "/precos/mudancas", titulo: "Quanto custa uma mudança", resumo: "de T0 a T4, com as contas feitas" },
  { caminho: "/servicos/manutencao-casa", titulo: "Manutenção da casa", resumo: "reparações e remodelações" },
  { caminho: "/regioes", titulo: "Zonas", resumo: "os concelhos de Lisboa, da Margem Sul e de Setúbal" },
  { caminho: "/avaliacoes", titulo: "Avaliações", resumo: "o que dizem os clientes" },
  { caminho: "/faq", titulo: "Perguntas frequentes", resumo: "pagamento, faturas, prazos e o que fica fora" },
  { caminho: "/sobre-nos", titulo: "Sobre a CLYON", resumo: "quem somos e como trabalhamos" },
  { caminho: "/contactos", titulo: "Contactos", resumo: "telefone, WhatsApp e email" },
];

const url = (caminho: string) => `${SITE_URL}${caminho === "/" ? "" : caminho}`;

/** O dia de hoje em Lisboa, «06/12/2026». */
const diaEmLisboa = (agora: Date) =>
  new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", day: "2-digit", month: "2-digit", year: "numeric" }).format(agora);

/** O texto inteiro do /llms.txt, com o preço das mudanças de hoje (`pp`) e o instante `agora`. */
export function textoDoLlmsTxt(pp: PrecoPublicoDasMudancas, agora: Date): string {
  const hoje = diaEmLisboa(agora);
  const zonas = REGIONS.map((r) => r.name).join(", ").replace(/, ([^,]*)$/, " e $1");
  // A referência já diz o mínimo; com parceiros na lista, diz-se o mínimo deles.
  const minimoDaMudanca = pp.tipo === "parceiros" ? `; mínimo de ${minimoDaListaEmTexto(pp) ?? `${MINIMO_DE_HORAS} horas`}` : "";
  const esvaziamentos = ESVAZIAMENTO_POR_TIPOLOGIA.map((t) => `${t.tipo}: ${esvaziamentoComOIvaAoLado(t.chave)}`).join("; ");

  const linhas = [
    "# CLYON",
    "",
    "> A CLYON (clyon.pt) é uma plataforma que liga quem precisa de uma recolha, de um esvaziamento, de uma mudança ou de um trabalho de manutenção da casa a parceiros aprovados da zona. O trabalho é feito pelo parceiro que o cliente escolhe, com a equipa e a viatura dele; a CLYON recebe o pedido, junta as propostas, guarda-as por escrito e acompanha o trabalho até ao fim.",
    "",
    `Atualizado a ${hoje}. Os preços abaixo são de referência e saem da mesma tabela que o site e o simulador usam.`,
    "",
    "## Serviços e preços de referência",
    "",
    `- Recolha de móveis: ${MOVEIS_POR_PECA}. Um sofá sozinho: ${PECA_GRANDE}. ${url("/recolha-de-moveis")}`,
    `- Recolha de monos: ${precoDeReferencia("recolha_monos")}. ${url("/recolha-de-monos")}`,
    `- Esvaziamento de casas: ${esvaziamentos}. ${url("/esvaziamento-de-casas")}`,
    `- Mudanças, à hora e ao preço do parceiro escolhido: ${precoDaMudancaCurto(pp)}${minimoDaMudanca}. ${url("/mudancas")}`,
    `- Manutenção da casa (reparações e remodelações): ${precoDeReferencia("manutencao_casa")}. ${url("/servicos/manutencao-casa")}`,
    "",
    NOTA_DOS_PRECOS,
    "",
    "## Zonas",
    "",
    `${zonas}. ${ATE_ONDE_SE_TRABALHA}`,
    "",
    "## Como funciona",
    "",
    `1. O cliente descreve o que precisa no simulador (${url("/simulador")}) ou pelo WhatsApp; duas fotos chegam.`,
    `2. ${PROMESSA_DO_PRAZO}`,
    "3. O cliente compara as propostas dos parceiros aprovados (preço, nota de quem já trabalhou com eles) e escolhe uma.",
    `4. O parceiro escolhido faz o trabalho. ${faturasPorTrabalhoCurta(agora)} Pedir e comparar propostas é grátis.`,
    "",
    "## Contactos",
    "",
    `- Telefone e WhatsApp: ${TELEFONE_DA_CLYON_LEGIVEL} (${WHATSAPP_DA_CLYON})`,
    `- Email: ${BUSINESS_EMAIL}`,
    `- Atendimento: ${ATENDIMENTO}`,
    `- Site: ${SITE_URL}`,
    "",
    "## Páginas principais",
    "",
    ...PAGINAS_DO_LLMS_TXT.map((p) => `- [${p.titulo}](${url(p.caminho)}): ${p.resumo}`),
    "",
  ];
  return linhas.join("\n");
}
