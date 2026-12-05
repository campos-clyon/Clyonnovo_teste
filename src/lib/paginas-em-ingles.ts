import { PRAZO_DAS_PROPOSTAS } from "./prazo-das-propostas";
import { CAMARA_LX_LINHA_VERDE_EN } from "./telefones-da-camara-de-lisboa";
import { caminhoDoServicoNaCidade } from "./caminho-da-cidade";
import { PRECOS, PRECO_DA_PRIMEIRA_GRANDE, PRECO_POR_ITEM, RECOLHA_MINIMA_DOS_MOVEIS, type PrecoPublico } from "./precos-publicos";
import { FATURA_UNICA_DESDE, TAXA_IVA, faturaUnicaEmVigor } from "./taxas-plataforma";

/*
 * AS PÁGINAS EM INGLÊS — 14-10-2026 (auditoria de SEO, 90 dias).
 *
 * Lisboa, Cascais e Oeiras têm muita gente de fora — residentes estrangeiros,
 * senhorios de alojamento local, quem chega e quem parte — que pesquisa em
 * inglês («junk removal Lisbon», «furniture removal Cascais»). O site só
 * falava português, e a Fixando aparece nessas pesquisas com versão inglesa.
 *
 * O texto é o das páginas portuguesas destas terras (cidades-local.ts e
 * recolha-da-camara.ts), traduzido — nada que o site português não diga. O
 * pedido continua a fazer-se pelo WhatsApp (a Vitória e a equipa respondem na
 * língua do cliente) ou pelo simulador, que está em português.
 */

export type PaginaEmIngles = {
  /** O endereço: /en/<slug>. */
  slug: string;
  /** A terra, em inglês. */
  cidade: string;
  /** O slug da terra nas páginas portuguesas. */
  slugPt: string;
  titulo: string;
  descricao: string;
  intro: string;
  zonas: string[];
  acesso: string;
  estacionamento: string;
  /** A recolha gratuita da câmara, dita como as páginas portuguesas a dizem. */
  camara: string;
};

export const PAGINAS_EM_INGLES: PaginaEmIngles[] = [
  {
    slug: "junk-removal-lisbon",
    cidade: "Lisbon",
    slugPt: "lisboa",
    titulo: "Junk & Furniture Removal in Lisbon",
    descricao:
      `Furniture, junk and rubble removal and house clearances in Lisbon by local partners. Quotes in under ${PRAZO_DAS_PROPOSTAS.emIngles}, price fixed before work.`,
    intro:
      `Old sofas, beds, wardrobes, appliances, a whole flat to clear, or rubble from a small renovation: CLYON connects you with partner companies that work in Lisbon. You describe what needs to go, receive their quotes in under ${PRAZO_DAS_PROPOSTAS.emIngles}, and choose — the price is agreed before anyone comes round.`,
    zonas: ["Alfama", "Graça", "Chiado", "Baixa", "Bairro Alto", "Areeiro", "Parque das Nações", "Benfica", "Lumiar", "Alvalade", "Olivais"],
    acesso:
      "Lisbon is not one city. Alfama, Graça and Bairro Alto have streets where a large van does not fit, and 19th-century buildings without a lift, where everything comes down the stairs. Parque das Nações and Alvalade are the opposite: wide access and loading spaces at the door.",
    estacionamento:
      "Much of the centre is EMEL paid parking. In Chiado, Baixa, Bairro Alto and Alfama a loading space should be booked in advance — without it the van parks far away and the job takes twice as long. Mention it in your request.",
    camara:
      `Lisbon City Council collects bulky household items free of charge. You book it through Na Minha Rua LX, on ${CAMARA_LX_LINHA_VERDE_EN} or at your parish council; the day, time and spot are agreed with the Council, and carrying the items to that spot is up to you. A paid collection makes sense when you need a set date, or the items carried out of the flat rather than from the pavement.`,
  },
  {
    slug: "junk-removal-cascais",
    cidade: "Cascais",
    slugPt: "cascais",
    titulo: "Junk & Furniture Removal in Cascais",
    descricao:
      `Furniture, junk and rubble removal and house clearances in Cascais, Estoril and Carcavelos by local partners. Quotes in under ${PRAZO_DAS_PROPOSTAS.emIngles}.`,
    intro:
      `Clearing a villa before a sale, emptying a holiday let between tenants, or getting rid of an old sofa and a broken washing machine: CLYON connects you with partner companies that work in Cascais. You describe what needs to go, receive their quotes in under ${PRAZO_DAS_PROPOSTAS.emIngles}, and choose — the price is agreed before anyone comes round.`,
    zonas: ["Cascais", "Estoril", "Parede", "Carcavelos", "Alcabideche", "Oeiras", "Sintra"],
    acesso:
      "Villas with a garden and a gate rather than apartment blocks — which changes everything: the van can usually pull up close, but there are often outdoor steps and stairs up to the door.",
    estacionamento:
      "Parking is hard near the marina and the bay at weekends and in summer. In the residential areas inland it is easy.",
    camara:
      "In Cascais, bulky-item collection is free and is booked in advance with Cascais Ambiente through the Linha Cascais, 800 203 186 (free call, weekdays 9am–6pm), or on FixCascais. Items go out to the street only on the day given; doors, windows, sanitary ware and other renovation waste do not count as bulky items.",
  },
  {
    slug: "junk-removal-oeiras",
    cidade: "Oeiras",
    slugPt: "oeiras",
    titulo: "Junk & Furniture Removal in Oeiras",
    descricao:
      `Furniture, junk and rubble removal and house clearances in Oeiras, Paço de Arcos and Algés by local partners. Quotes in under ${PRAZO_DAS_PROPOSTAS.emIngles}.`,
    intro:
      `Moving out, renovating, or finally clearing the storage room: CLYON connects you with partner companies that work in Oeiras. You describe what needs to go, receive their quotes in under ${PRAZO_DAS_PROPOSTAS.emIngles}, and choose — the price is agreed before anyone comes round.`,
    zonas: ["Oeiras", "Paço de Arcos", "Algés", "Carnaxide", "Linda-a-Velha", "Cascais", "Amadora"],
    acesso:
      "Algés and Linda-a-Velha have older buildings on steep streets, where the van ends up on a different level from the door. Oeiras and Paço de Arcos are more recent, with garages and lifts.",
    estacionamento:
      "Near the seafront road and the train stations parking is always contested. In the streets above the railway line it is easy.",
    camara:
      "In Oeiras, bulky-item collection is requested from the Municipality on the free number 800 201 205 or by email to daqv@oeiras.pt. The day, time and spot are agreed with the Council on each area's collection days, and taking the items there is up to you.",
  },
];

export function paginaEmIngles(slug: string): PaginaEmIngles | null {
  return PAGINAS_EM_INGLES.find((p) => p.slug === slug) ?? null;
}

/** A página portuguesa equivalente — a da recolha de móveis da mesma terra. */
export function equivalenteEmPortugues(p: PaginaEmIngles): string {
  return caminhoDoServicoNaCidade("recolha-moveis", p.slugPt);
}

/** O endereço inglês de uma terra portuguesa, se a tiver. */
export function enderecoEmIngles(slugPt: string): string | null {
  const p = PAGINAS_EM_INGLES.find((x) => x.slugPt === slugPt);
  return p ? `/en/${p.slug}` : null;
}

/** «€40–120 + VAT», «from €120/m³ + VAT» — a tabela portuguesa, dita em inglês. */
export function precoEmIngles(p: PrecoPublico): string {
  const unidade = p.unidade ? `/${p.unidade}` : "";
  // With the unit (04-11-2026, d7): rubble is now a range per m³, «€160–192/m³ + VAT».
  // A «desde» label stays «from» even when the motor keeps a ceiling (d63: bulky waste from €60).
  if (p.minimo != null && p.maximo != null && !/^desde\b/.test(p.etiqueta)) return `€${p.minimo}–${p.maximo}${unidade} + VAT`;
  if (p.minimo != null) return `from €${p.minimo}${unidade} + VAT`;
  return "quote on request";
}

/*
 * O IVA E AS FATURAS EM INGLÊS — d185 (CEO e dono, 01-12-2026). Dizia-se «Every quote
 * already includes VAT» (há parceiros isentos) e uma fatura só, quando até 15-12
 * são duas. Agora diz-se o IVA verdadeiro e as faturas pela data de hoje (quem
 * chama passa `agora`), com as datas lidas de `FATURA_UNICA_DESDE`.
 */
const MESES_EM_INGLES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** December in Lisbon = UTC (winter time). */
const diaEmIngles = (d: Date) => `${d.getUTCDate()} ${MESES_EM_INGLES[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
export const SINGLE_INVOICE_FROM = diaEmIngles(FATURA_UNICA_DESDE);
export const TWO_INVOICES_UNTIL = diaEmIngles(new Date(FATURA_UNICA_DESDE.getTime() - 1));

/** «23% VAT on top, or none if the partner is VAT-exempt» — the PT `SEM_IVA_NA_FRASE`, in English. */
export const VAT_IN_ENGLISH = `Prices are before VAT: each quote you receive is already the total you pay, with ${Math.round(TAXA_IVA * 100)}% VAT included, or with no VAT if the partner is VAT-exempt.`;

/** The invoice answer, by today's date. */
export function invoicesInEnglish(agora: Date): string {
  if (faturaUnicaEmVigor(agora)) {
    return "Yes. Each job has a single invoice, from the partner, for the full price of the quote — with VAT, or VAT-exempt, depending on their tax regime. The price already includes the platform fee, paid by the partner.";
  }
  return (
    `Yes. Jobs booked until ${TWO_INVOICES_UNTIL} have two invoices, attached to the request: one for the job, issued by the partner (with VAT, or VAT-exempt, depending on their tax regime), and one for the platform fee. ` +
    `For jobs booked from ${SINGLE_INVOICE_FROM}, there is a single invoice, from the partner, for the full price. Each quote shows the total you pay.`
  );
}

export const PRECOS_EM_INGLES = [
  // Per item since 03-11-2026 (d6): small, medium, large.
  // And the minimum collection since 04-11-2026 (d7).
  { servico: "Furniture removal (sofa, bed, wardrobe…)", preco: `per item: small €${PRECO_POR_ITEM.pequeno}, medium €${PRECO_POR_ITEM.medio}, large €${PRECO_DA_PRIMEIRA_GRANDE} for the first and €${PRECO_POR_ITEM.grande} each after + VAT; minimum collection €${RECOLHA_MINIMA_DOS_MOVEIS} + VAT` },
  { servico: "Bulky waste and junk", preco: precoEmIngles(PRECOS.recolha_monos) },
  { servico: "Construction rubble, in bags or loose", preco: precoEmIngles(PRECOS.recolha_entulho) },
  { servico: "House clearance", preco: precoEmIngles(PRECOS.esvaziamento_casa) },
];
