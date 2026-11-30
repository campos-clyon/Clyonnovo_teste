import { servicoComArtigo } from "./mensagem-das-propostas";
import { parceiroNaFrase } from "./parceiro-verificado";
import { precoDoCliente, type PrecoDoCliente } from "./preco-do-cliente";
import { TAXAS_DA_OFERTA } from "./oferta-clyon";
import { quandoPorExtenso } from "./aviso-de-data-ao-cliente";
import { servicoEmPalavras } from "./servico-em-palavras";
import { linkDeWhatsApp } from "./link-de-whatsapp";
import { lerBase } from "./base-do-preco";
import { mensagemDoOrcamento } from "./mensagem-do-orcamento";
import { comValidade } from "./validade-do-orcamento";
import { aViaturaAplicaSe, viaturaDaProposta, type Viatura } from "./viaturas";

/**
 * A VIATURA DE UM TRABALHO CLYON POR CARGA — d164 (30-11-2026). A escolhida
 * (gravada, ou mudada agora no cartão); sem escolha, a do valor por carga ao
 * cliente, sem IVA (280 → 10 m³, 350 → 16 m³, 360 → 19–22 m³). Null quando não
 * é por carga, ou não é recolha nem esvaziamento.
 */
export function viaturaDoTrabalho(t: {
  base?: string | null;
  servico: string | null;
  viaturaDaCarga?: string | null;
  valorFixo: number;
  taxa: number | null;
  precoAoCliente: number | null;
}): Viatura | null {
  if (!aViaturaAplicaSe(lerBase(t.base), t.servico)) return null;
  return viaturaDaProposta(t.viaturaDaCarga, precoDaPropostaClyon(t)?.semIva ?? null);
}

/**
 * A PROPOSTA DE UM TRABALHO CLYON, NO WHATSAPP DO CLIENTE — 08-10-2026.
 *
 * *«Crie um link que leva para o WhatsApp do cliente com uma mensagem com a
 * nossa proposta e valor final para pagar.»*
 *
 * Um Trabalho CLYON é um preço que a CLYON fecha com o cliente; até aqui esse
 * preço ia ao cliente escrito à mão, e o IVA por cima contado de cabeça. O
 * botão abre a conversa com o cliente e a mensagem já escrita — quem a manda
 * ainda a lê antes de carregar em enviar.
 *
 * O NÚMERO É O DE TODO O SITE desde o IVA incluído: o sem IVA ao lado, como
 * parte do com IVA — «330,00 € + IVA = 405,90 €» (`semEComIva`), e o valor a
 * pagar é o com IVA. Nunca o sem IVA sozinho: o cliente podia responder com
 * ele.
 *
 * SEM LINK DO SITE, como a mensagem das propostas desde 03-10-2026 (*«vamos
 * fazer manualmente»*): diz a proposta e pede-lhe que responda.
 */

/**
 * O preço ao cliente de um Trabalho CLYON, com IVA.
 *
 * O valor de um trabalho com taxa é o preço ao cliente, sem IVA; nos antigos
 * (sem taxa) o valor era o que o profissional recebia, e o preço ao cliente é
 * o que se escreveu à parte — sem ele não há proposta para mandar. Do lado do
 * cliente a taxa de um Trabalho CLYON é zero (`TAXAS_DA_OFERTA`): o valor já é
 * o preço dele.
 */
export function precoDaPropostaClyon(t: {
  valorFixo: number;
  taxa: number | null;
  precoAoCliente: number | null;
}): PrecoDoCliente | null {
  const semIva = t.taxa != null ? t.valorFixo : t.precoAoCliente;
  if (semIva == null || !Number.isFinite(semIva) || semIva <= 0) return null;
  return precoDoCliente(semIva, TAXAS_DA_OFERTA, "iva_incluido");
}

export function mensagemDaPropostaClyon(
  t: {
    cliente: string | null;
    servico: string | null;
    localidade: string | null;
    /** O dia marcado com o profissional, ou o que o cliente pediu. */
    quando: string | null;
    preco: PrecoDoCliente;
    /**
     * Pelo trabalho todo, por carga ou por hora — 22-10-2026. A unidade vai
     * agarrada ao número, e por baixo a nota (`notaDoPrecoParaOCliente`): por
     * carga, que o total depende das cargas; pelo trabalho todo, os itens a
     * mais pela tabela das peças (eram 32 € por item, 22-10-2026).
     */
    base?: string | null;
    /** A empresa que faz o trabalho, quando já está escolhida. */
    profissional?: string | null;
    /** NIF, identidade e contacto confirmados — só então se diz «verificado» (01-11-2026). */
    profissionalVerificado?: boolean;
    /**
     * O Trabalho CLYON segue o modelo de 15-11 (d54, `trabalhoClyonDoNovoModelo`):
     * o cliente paga ao parceiro — «Paga ao parceiro no dia.», nunca «Paga à CLYON».
     */
    novoModelo?: boolean;
    /** «Esta proposta é válida até …» no fim (d62, 18-11-2026) — o que vai mesmo ao cliente. */
    comValidade?: boolean;
    /** d164: por carga, a viatura escolhida pela equipa (a frase «1 carga = …»). */
    viatura?: Viatura | null;
  },
  agora: Date,
): string {
  /*
   * CURTA, EM QUATRO PARTES — 15-11-2026 (d47): o valor com o IVA ao lado, o
   * que cobre, o extra com preço, e como se paga. Ver `mensagem-do-orcamento.ts`.
   * Era seis parágrafos («temos um parceiro da sua zona», «é o valor final a
   * pagar, já com IVA», «Paga à CLYON, que só paga ao parceiro…»).
   */
  const base = lerBase(t.base);
  const dia = t.quando ? new Date(t.quando) : null;
  const paraQuando =
    dia && !Number.isNaN(dia.getTime()) && dia.getTime() > agora.getTime() ? `, para ${quandoPorExtenso(dia, agora)}` : "";
  const texto = mensagemDoOrcamento(
    {
      cliente: t.cliente,
      servicoComArtigo: servicoComArtigo(servicoEmPalavras(t.servico)),
      servicoId: t.servico,
      localidade: t.localidade,
      semIva: t.preco.semIva,
      total: t.preco.total,
      base,
      modelo: t.novoModelo === true ? "parceiro" : "clyon",
      paraQuando,
      comQuemJaEscolhido: Boolean(t.profissional?.trim()),
      // Quem faz, quando já está escolhido (d12) — «verificado» só com as três confirmações.
      quemFaz: t.profissional?.trim() ? parceiroNaFrase(t.profissional.trim(), t.profissionalVerificado === true) : null,
      // d164: por carga (recolha ou esvaziamento), a viatura — «1 carga = a carrinha cheia de 16 m³…».
      viatura: aViaturaAplicaSe(base, t.servico) ? (t.viatura ?? null) : null,
    },
    agora,
  );
  // d62: o orçamento vale 3 dias (validade-do-orcamento.ts).
  return t.comValidade === true ? comValidade(texto, agora) : texto;
}

/**
 * O link do botão: a conversa com o cliente, com a proposta escrita. `null`
 * quando não há preço ou o telefone não abre no WhatsApp — e aí o ecrã não
 * mostra o botão (ver `link-de-whatsapp.ts`: um número adivinhado manda o
 * preço de um cliente a um estranho).
 */
export function linkDaPropostaClyon(
  t: {
    cliente: string | null;
    telefone: string | null;
    servico: string | null;
    localidade: string | null;
    quando: string | null;
    valorFixo: number;
    taxa: number | null;
    precoAoCliente: number | null;
    base?: string | null;
    profissional?: string | null;
    /** O modelo de 15-11 (d54): «Paga ao parceiro». */
    novoModelo?: boolean;
    /** Com «Esta proposta é válida até …» (d62). */
    comValidade?: boolean;
    /** d164: por carga, a viatura escolhida; sem ela, a de `viaturaDaCarga` ou a do valor. */
    viatura?: Viatura | null;
    /** d164: a viatura gravada (ou escolhida agora no cartão). */
    viaturaDaCarga?: string | null;
  },
  agora: Date,
): { link: string; total: number; texto: string } | null {
  const preco = precoDaPropostaClyon(t);
  if (!preco) return null;
  const viatura = t.viatura !== undefined ? t.viatura : viaturaDoTrabalho(t);
  const texto = mensagemDaPropostaClyon({ ...t, preco, viatura }, agora);
  const link = linkDeWhatsApp(t.telefone, texto);
  // O texto vai também, para o botão o pôr na língua do cliente antes de abrir (d47).
  return link ? { link, total: preco.total, texto } : null;
}
