"use client";

import { useState } from "react";
import { AlertTriangle, Calculator, CheckCircle2, Clock, HandCoins, Loader2, X } from "lucide-react";
import { FICHA_DO_AVISO, porGravidade } from "@/lib/avisos-antes-de-cotar";
import type { AvisoAntesDeCotar } from "@/lib/profissional-elegivel";
import type { SugestaoParaOProfissional } from "@/lib/sugestao-para-o-profissional";
/*
 * A CONTA REFEITA VEM DE `sugestao-ajustada`, e não do módulo da sugestão.
 *
 * Este componente corre no BROWSER. O módulo da sugestão importa o
 * `pricing-helper`, que importa o `db`, que importa o mysql2 e o drizzle:
 * pedir-lhe a função arrastava a camada de base de dados inteira para o pacote
 * do cliente, e o `next build` recusa-se — com razão. O TIPO continua a vir de
 * lá, porque um `import type` desaparece na compilação e não arrasta nada.
 */
import {
  sugestaoComOutroTempo,
  horasValidas,
  pessoasValidas,
  HORAS_MINIMAS,
  HORAS_MAXIMAS,
  PESSOAS_MINIMAS,
  PESSOAS_MAXIMAS,
} from "@/lib/sugestao-ajustada";
import {
  BOTAO_ENVIAR_NA_MESMA,
  BOTAO_REVER_O_VALOR,
  COMO_PREENCHER_O_CHAO,
  VER_O_SEU_CUSTO,
  atalhosDoValor,
  avisoDoValor,
  baseDaProposta,
  coloqueOSeuValor,
  exemploDoValor,
  fraseDoChao,
} from "@/lib/o-chao-nao-e-o-valor";
import {
  accoesDisponiveis,
  propostasRestantes,
  propostaPendente,
  MAX_PROPOSTAS_POR_LADO,
  MAX_PROPOSTAS_POR_EXTENSO,
  type Negociacao,
  type Proposta,
} from "@/lib/negociacao";
import { quantoOProfissionalRecebe, type Taxas } from "@/lib/taxas-plataforma";
import EscolherValor from "@/components/EscolherValor";
import Nota from "@/components/Nota";
import { promessaDaForma } from "@/lib/pagamento-na-plataforma";
import { modeloDaNegociacao } from "@/lib/iva-incluido";
import type { ModoDaOferta } from "@/lib/oferta-clyon";
import { SE_O_CLIENTE_NAO_RESPONDER } from "@/lib/prazo-do-cliente-clyon";
import type { BaseDoPreco } from "@/lib/base-do-preco";
import { totalEstimadoCurto } from "@/lib/horas-do-trabalho";
import type { MateriaisDaProposta } from "@/lib/materiais-da-proposta";
import CamposDosMateriais, { estadoInicialDosMateriais, materiaisParaEnviar } from "./CamposDosMateriais";
import CamposDosDias, { diasParaEnviar, useEstadoDosDias } from "./CamposDosDias";
import { valorFinalDoTrabalho, type ValorFinalParaOParceiro } from "@/lib/valor-final-para-o-parceiro";
import { ValorFinalDoTrabalho } from "@/app/profissionais/painel/ValorFinalDoTrabalho";
import { A_SUA_PROPOSTA_VALE } from "@/lib/validade-da-proposta";

/**
 * A negociação, do lado do profissional.
 *
 * Os botões vêm de `accoesDisponiveis` e não de condições escritas aqui. A API
 * recusa exactamente o que essa função não devolver — duas listas, uma para
 * desenhar e outra para validar, era garantir que um dia divergiam e que o
 * ecrã oferecia algo que o servidor recusava.
 *
 * Todos os valores mostrados são líquidos. Nunca o bruto: mostrar o acordado e
 * depois um número mais pequeno na carteira levanta a pergunta "onde foi a
 * diferença", e a resposta certa é que nunca foi dele.
 */

function euros(v: number | null | undefined): string {
  if (v == null || !Number.isFinite(v)) return "—";
  return v.toFixed(2).replace(".", ",") + " €";
}

export default function NegociacaoProfissional({
  token,
  negociacaoId,
  estadoInicial,
  propostasIniciais,
  valorAcordado,
  minimoDoCliente,
  valorSugeridoDoPedido = null,
  recebeSeAceitar,
  sugestao = null,
  onMudou,
  taxas,
  formaDePagamento = null,
  criadaEm = null,
  novoModelo = false,
  faturaUnica = false,
  ofertaClyon = null,
  cancelada = false,
  base = "total",
  horasPrevistas = null,
  servico = null,
  materiaisIniciais = null,
  regimeParaAConta = null,
  reservaCent = null,
  ivaDaTaxaAssumido = false,
  impedido = null,
}: {
  /**
   * d41 (02-12-2026): o motivo por que NÃO pode aceitar nem propor (faltam-lhe os
   * dados para receber) — vem do servidor (`podePropor.motivo`). Com ele, os botões
   * «Aceitar» e «Enviar proposta» ficam desligados; o servidor recusa a acção na mesma.
   */
  impedido?: string | null;
  /** d188: a CLYON assumiu o IVA da taxa (do servidor) — só no acordado. */
  ivaDaTaxaAssumido?: boolean;
  /**
   * d182 (CEO e dono, 01-12-2026): o regime de IVA com que se faz a conta do
   * valor final (do servidor). Com ele e `novoModelo`, cada valor diz o que o
   * cliente lhe paga e o que fica para si (`valor-final-para-o-parceiro.ts`).
   */
  regimeParaAConta?: "normal" | "isento" | null;
  /** d39: a reserva do valor único, só do acordado. */
  reservaCent?: number | null;
  /**
   * O token do link do email, quando se chega por aí.
   *
   * Dentro do painel não há token nenhum — há sessão. Aí passa-se o
   * `negociacaoId` e a rota autenticada trata do resto. É a mesma negociação e
   * o mesmo motor: muda só como se prova quem está a falar.
   */
  token?: string;
  negociacaoId?: number;
  estadoInicial: string;
  propostasIniciais: Proposta[];
  valorAcordado: number | null;
  minimoDoCliente: number | null;
  /**
   * d217: o «Valor sugerido pela CLYON» do pedido, sem IVA e na unidade do
   * pedido — a base dos atalhos e do exemplo do campo. Sem ele, a conta do custo.
   */
  valorSugeridoDoPedido?: number | null;
  recebeSeAceitar: number | null;
  /**
   * A conta da CLYON feita para ELE — custos com os quilómetros dele, preço
   * sugerido e o que lhe fica. Enquanto ainda não respondeu, é isto que vê
   * em vez de «aceitar o valor do cliente»: "a CLYON deve dar uma sugestão,
   * não um valor para aceitação inicial". Sem sugestão (sem base, sem
   * distância), o ecrã volta ao que era.
   */
  sugestao?: SugestaoParaOProfissional | null;
  /** Para o painel recarregar a lista depois de uma acção. */
  onMudou?: () => void;
  /**
   * AS TAXAS DESTA NEGOCIAÇÃO — 21-09-2026. Sem elas o botão contava com as
   * de hoje, e num trabalho em dinheiro dizia «recebe 112,80 €» a quem vai
   * receber 120,00 € em mão.
   */
  taxas?: Taxas;
  /** Como o cliente paga. Em dinheiro, o botão diz «em mão». */
  formaDePagamento?: string | null;
  /**
   * Quando a negociação abriu — 01-10-2026. Em dinheiro com IVA incluído os
   * textos dizem-lhe que recebe o preço com IVA e entrega à CLYON o IVA e a
   * comissão; antes do corte, o de sempre.
   */
  criadaEm?: string | null;
  /** O modelo de 15-11-2026 (d10): o cliente paga ao parceiro. O servidor decide. */
  novoModelo?: boolean;
  /** d32 (d163): contratado a partir de 16-12-2026 — passa à CLYON só a taxa, sem IVA. O servidor decide. */
  faturaUnica?: boolean;
  /**
   * UM TRABALHO CLYON DE VALOR FIXO — 02-10-2026. Nulo = um pedido como os
   * outros. Com ele, o ecrã é outro: o valor fixo e «Aceitar» ou «Recusar»,
   * sem propostas. Ver `OfertaDaClyon` cá em baixo.
   */
  ofertaClyon?: ModoDaOferta | null;
  /** O pedido foi cancelado (08-10-2026): um Trabalho CLYON diz «cancelado», e não «escolheu outro». */
  cancelada?: boolean;
  /**
   * O QUE O NÚMERO MEDE — 31-10-2026. Num pedido por hora todos os valores
   * deste ecrã são de UMA hora («/hora»), com o total estimado ao lado
   * (horas previstas, mínimo 3); por carga, «/carga».
   */
  base?: BaseDoPreco;
  horasPrevistas?: number | null;
  /** O serviço do pedido: numa mudança a pergunta dos materiais é obrigatória. */
  servico?: string | null;
  /** O que ele disse dos materiais na última proposta (31-10-2026). */
  materiaisIniciais?: MateriaisDaProposta | null;
}) {
  const [materiais, setMateriais] = useState(() => estadoInicialDosMateriais(materiaisIniciais));
  // d241: os dias em que pode ir (facultativo).
  const [dias, setDias] = useEstadoDosDias();
  const sufixo = base === "hora" ? "/hora" : base === "carga" ? "/carga" : "";
  /** O valor com a unidade colada: «47,62 €/hora». */
  const eu = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : euros(v) + sufixo);
  /** «≈ 190,48 € em 4 h» — só num pedido por hora. */
  const estimado = (v: number | null | undefined) =>
    base === "hora" && v != null && Number.isFinite(v) ? totalEstimadoCurto(v, horasPrevistas) : null;
  const eMudanca = servico === "mudanca";
  /*
   * O VALOR FINAL — d182. No modelo de 15-11 (o servidor decide: `novoModelo`)
   * o cliente paga-lhe a ele; cada valor deste ecrã diz o que o cliente lhe
   * paga e o que fica para si, pela conta do backoffice. Nulo fora dele.
   */
  const valorFinal = (v: number | null | undefined, doAcordado = false) =>
    taxas ? valorFinalDoTrabalho({ noNovoModelo: novoModelo, regimeParaAConta, taxas, reservaCent, ivaDaTaxaAssumido }, v, doAcordado) : null;
  /** «≈ 184,50 € em 3 h» das duas linhas do valor final, num pedido por hora. */
  const estimadoDoFinal = (f: ValorFinalParaOParceiro) =>
    base === "hora" ? { clientePaga: estimado(f.clientePaga), ficaParaSi: estimado(f.ficaParaSi) } : null;
  const [negociacao, setNegociacao] = useState<Negociacao>({
    estado: estadoInicial as Negociacao["estado"],
    valorAcordado,
    propostas: propostasIniciais,
  });
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");
  /** O que ele ia fazer, à espera de ele ler os avisos e confirmar. */
  const [porConfirmar, setPorConfirmar] = useState<{
    accao: string;
    valor?: string;
    avisos: AvisoAntesDeCotar[];
  } | null>(null);
  /*
   * O TEMPO E A EQUIPA SÃO DELE, e por isso são editáveis.
   *
   * "O tempo estimado e a quantidade de pessoas vamos deixar editável, pois é
   * uma variável." — e é mesmo: o mesmo esvaziamento leva duas horas com três
   * pessoas ou quatro com uma. O número que a CLYON estima é uma média sobre
   * trabalhos que não são este, e até aqui ele via a conta feita sobre um
   * palpite nosso sem ter como a corrigir — a não ser indo ao perfil mudar a
   * média de TODOS os trabalhos.
   *
   * `null` quer dizer "como veio". Só depois de ele mexer é que o ecrã passa a
   * usar os números dele — assim o valor de partida continua a ser o nosso, e
   * não um campo vazio à espera de ser preenchido.
   *
   * AQUI EM CIMA, ANTES DE QUALQUER `return` — 08-10-2026. Estavam lá em
   * baixo, depois de «À espera do cliente» e de «O trabalho é seu». Ao
   * aceitar a contraproposta do cliente, o estado passava a
   * `aguarda_contratacao`, o ecrã saía mais cedo com dois hooks a menos, e o
   * React rebentava («Rendered fewer hooks than expected»): o profissional
   * via «Não foi possível abrir este ecrã» com a aceitação já gravada. O
   * mesmo ao desistir. Ver `negociacao-sem-hooks-depois-do-return.test.ts`.
   */
  const [horasDitas, setHorasDitas] = useState<number | null>(null);
  const [pessoasDitas, setPessoasDitas] = useState<number | null>(null);
  // d217: o valor muito abaixo do sugerido (ou do chão) à espera de «Sim, enviar na mesma».
  const [baixoPorConfirmar, setBaixoPorConfirmar] = useState<{ valor: string; aviso: string } | null>(null);

  const agora = new Date();

  const accoes = accoesDisponiveis(negociacao, "profissional", agora);
  const pendente = propostaPendente(negociacao, agora);
  const restantes = propostasRestantes(negociacao, "profissional", agora);

  /*
   * UM TRABALHO CLYON — antes de qualquer outro `return`. Todos os hooks do
   * componente estão lá em cima, por isso uma oferta passa por todos os
   * estados com o mesmo número deles.
   */
  if (ofertaClyon) {
    return (
      <OfertaDaClyon
        modo={ofertaClyon}
        estado={negociacao.estado}
        valor={pendente?.valor ?? negociacao.valorAcordado ?? minimoDoCliente}
        valorFinal={valorFinal(pendente?.valor ?? negociacao.valorAcordado ?? minimoDoCliente, negociacao.estado === "acordada")}
        taxas={taxas}
        cancelada={cancelada}
        aEnviar={aEnviar}
        erro={erro}
        avisos={porConfirmar?.avisos ?? null}
        impedido={!!impedido}
        onAceitar={() => void agir("aceitar")}
        onRecusar={() => void agir("desistir")}
        onConfirmarAvisos={() => {
          if (porConfirmar) void agir(porConfirmar.accao, porConfirmar.valor, true);
        }}
        onNaoAvancar={() => setPorConfirmar(null)}
      />
    );
  }

  async function agir(accao: string, valorProposto?: string, avisosAceites = false) {
    if (eMudanca && !ofertaClyon && (accao === "propor" || accao === "aceitar") && !materiaisParaEnviar(materiais)) {
      setErro("Diga se o valor já inclui os materiais — e, se não, o preço de cada um.");
      return;
    }
    setAEnviar(true);
    setErro("");
    try {
      const res = await fetch(
        token ? `/api/negociacao/${token}` : "/api/profissionais/negociacao",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            accao,
            valor: valorProposto,
            negociacaoId,
            avisosAceites,
            // Os materiais da proposta (31-10-2026): incluídos, ou à parte com o preço.
            materiais: accao === "propor" || accao === "aceitar" ? materiaisParaEnviar(materiais) : undefined,
            // d241: os dias em que pode ir — só se ele mexeu no campo (sem isso, fica o que lá estava).
            dias: accao === "propor" || accao === "aceitar" ? diasParaEnviar(dias) : undefined,
            // Num Trabalho CLYON, o valor que este ecrã está a mostrar: se a CLYON
            // o mudou entretanto, o servidor recusa em vez de o prender a outro (08-10-2026).
            valorVisto: ofertaClyon ? (pendente?.valor ?? null) : undefined,
          }),
        },
      );
      const dados = await res.json();
      if (!res.ok) {
        /*
         * O SERVIDOR MANDOU PARAR PARA AVISAR — 14-09-2026.
         *
         * A fatura e a guia deixaram de esconder o pedido; em troca, param
         * aqui. Guarda-se o que ele ia fazer para o botão de confirmar poder
         * repetir a acção exactamente com o mesmo valor — voltar a escrevê-lo
         * é o género de passo em que se engana um dígito.
         */
        if (res.status === 409 && dados.valorMudou) {
          setErro(dados.error ?? "O valor deste trabalho mudou. Veja o valor novo.");
          if (onMudou) onMudou();
          else window.location.reload();
          return;
        }
        if (res.status === 409 && Array.isArray(dados.avisos) && dados.avisos.length > 0) {
          setPorConfirmar({ accao, valor: valorProposto, avisos: dados.avisos });
          return;
        }
        // A sessão caiu entre abrir a página e responder (02-10-2026): vai
        // entrar e volta a este mesmo pedido.
        if (res.status === 401 && dados.entrar && token) {
          window.location.href = `/profissionais/entrar?destino=${encodeURIComponent(`/profissionais/pedidos/${token}`)}`;
          return;
        }
        setErro(dados.error ?? "Não foi possível.");
        /*
         * E RECARREGA — senão o ecrã continua a oferecer o que o servidor
         * acabou de recusar.
         *
         * Foi o que se viu a 18-09-2026: o botão «Aceitar 350,00 €» e a frase
         * «não há proposta para aceitar» na mesma imagem. O cliente tinha
         * respondido entretanto e esta página era de antes; sem ir buscar o
         * estado novo, ficava a convidar para uma acção impossível até alguém
         * dar F5.
         *
         * Uma recusa é precisamente o sinal de que o que está no ecrã já não é
         * o que está na base. A mensagem fica; os botões é que passam a dizer
         * a verdade.
         */
        onMudou?.();
        return;
      }
      setPorConfirmar(null);
      setNegociacao({
        estado: dados.estado,
        valorAcordado: dados.valorAcordado,
        propostas: dados.propostas,
      });
      onMudou?.();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  // ── Estados terminais ────────────────────────────────────────────────────
  /*
   * O QUE ACONTECE AO DINHEIRO É O DA FORMA DESTE TRABALHO — 29-09-2026.
   *
   * Dizia a toda a gente «é o cliente que lho paga, no fim do trabalho», e a
   * quem o cliente paga pela plataforma é a CLYON que paga, depois da
   * confirmação. E o valor saía com as taxas de hoje: num trabalho em
   * dinheiro, «Fechado em 112,80 €, já com a taxa descontada» a quem vai
   * receber 120,00 € em mão.
   */
  const promessa = promessaDaForma(formaDePagamento, modeloDaNegociacao(criadaEm), novoModelo, faturaUnica);

  if (negociacao.estado === "acordada") {
    return (
      <section className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
        <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-bold text-emerald-900">O trabalho é seu</h2>
        {valorFinal(negociacao.valorAcordado, true) ? (
          /* d182: no modelo de 15-11, o valor final do trabalho — o cliente paga-lhe a ele. */
          <ValorFinalDoTrabalho
            className="mt-2 text-left"
            v={valorFinal(negociacao.valorAcordado, true)!}
            unidade={sufixo}
            estimativa={estimadoDoFinal(valorFinal(negociacao.valorAcordado, true)!)}
          />
        ) : (
          <p className="mt-1 text-sm text-emerald-800">
            Fechado em {eu(quantoOProfissionalRecebe(negociacao.valorAcordado ?? 0, taxas))},{" "}
            {promessa.proLegendaDoValor}.
          </p>
        )}
        <p className="mt-3 text-xs leading-relaxed text-emerald-700">
          {promessa.proAoFechar}
        </p>
      </section>
    );
  }

  if (negociacao.estado === "aguarda_contratacao") {
    return (
      <section className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-center">
        <Clock className="mx-auto h-8 w-8 text-blue-600" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-bold text-blue-900">À espera do cliente</h2>
        <p className="mt-1 text-sm leading-relaxed text-blue-800">
          Aceitou{" "}
          {valorFinal(negociacao.valorAcordado)
            ? `${eu(negociacao.valorAcordado)} sem IVA`
            : eu(quantoOProfissionalRecebe(negociacao.valorAcordado ?? 0, taxas))}
          . Falta o cliente confirmar que o contrata — pode estar a falar com mais profissionais.
        </p>
        {valorFinal(negociacao.valorAcordado) && (
          <ValorFinalDoTrabalho
            className="mt-3 rounded-xl bg-white/80 p-3 text-left"
            v={valorFinal(negociacao.valorAcordado)!}
            unidade={sufixo}
            estimativa={estimadoDoFinal(valorFinal(negociacao.valorAcordado)!)}
            compacto
          />
        )}
      </section>
    );
  }

  if (negociacao.estado === "desistida" || negociacao.estado === "morta") {
    return (
      <section className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
        <X className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
        <h2 className="mt-2 text-base font-bold text-slate-700">Negociação terminada</h2>
      </section>
    );
  }

  // ── Negociação a decorrer ────────────────────────────────────────────────
  const podePropor = accoes.includes("propor") && !impedido;
  const podeAceitar = accoes.includes("aceitar") && !impedido;
  const valorEmCima = pendente?.valor ?? minimoDoCliente;
  const recebeSeFechar =
    valorEmCima != null ? quantoOProfissionalRecebe(valorEmCima, taxas) : recebeSeAceitar;
  const emMao = formaDePagamento === "dinheiro";

  /*
   * A ABERTURA É UMA SUGESTÃO, NÃO UM VALOR PARA ACEITAR.
   *
   * "O valor que coloquei aparece para aceitar ou fazer uma proposta, mas
   * devia vir somente o valor com uma estimativa de custos, lucros e a nossa
   * estimativa de valor a cobrar." Enquanto ele ainda não disse nada — não
   * há proposta dele — o que está na mesa é o valor de partida, e esse não
   * se oferece a aceitar: mostra-se a conta feita para ele e pede-se a
   * proposta dele. A partir da primeira resposta, a negociação é a de
   * sempre: o que o cliente contrapuser aparece com o botão de aceitar.
   */
  const jaRespondeu = negociacao.propostas.some((p) => p.por === "profissional");
  const aberturaDoCliente = !jaRespondeu && (!pendente || pendente.por === "cliente");
  // Nulo quando não há sugestão ou quando ele já respondeu: a verificação de
  // nulo é o que deixa o resto do ecrã usar os números sem mais perguntas.
  const sugestaoBase = aberturaDoCliente ? sugestao : null;
  const sugestaoAberta =
    sugestaoBase && (horasDitas != null || pessoasDitas != null)
      ? sugestaoComOutroTempo(sugestaoBase, {
          horas: horasDitas ?? sugestaoBase.horas,
          pessoas: pessoasDitas ?? sugestaoBase.pessoas,
        })
      : sugestaoBase;
  const mexeuNaConta =
    sugestaoBase != null &&
    sugestaoAberta != null &&
    (sugestaoAberta.horas !== sugestaoBase.horas || sugestaoAberta.pessoas !== sugestaoBase.pessoas);
  const referenciaDaProposta = sugestaoAberta ? sugestaoAberta.precoSugerido : valorEmCima;

  /*
   * O CAMPO DE PROPOR SOBE PARA CIMA DA SUGESTÃO.
   *
   * "Vamos mudar prioridade: coloque «O seu valor a propor» acima de «Sugestão
   * CLYON, calculada para si»." — 12-09-2026.
   *
   * A sugestão é uma referência, não uma ordem. Com ela em primeiro, o número
   * dela era a primeira coisa que ele lia, e o campo dele aparecia depois de
   * uma conta de seis linhas — o que faz um valor sugerido pesar como se fosse
   * o valor certo. Quem tem o preço na cabeça escreve-o e avança; quem não
   * tem, desce e lê a conta. As duas leituras continuam a caber, por esta
   * ordem.
   *
   * Os atalhos de +10/+20/+40 continuam dentro do campo, e continuam a dizer
   * que são «um passo acima da sugestão CLYON» — que está logo por baixo.
   */
  const proporComSugestao = sugestaoAberta != null && podePropor;
  // d217: a base dos atalhos e do exemplo — o valor sugerido do pedido, não a conta do custo.
  const baseProposta = sugestaoAberta ? baseDaProposta(valorSugeridoDoPedido, sugestaoAberta.precoSugerido) : null;

  /*
   * O ERRO ANDA COM O BOTÃO, e não fica onde estava.
   *
   * Era desenhado entre a sugestão e as acções. Com o campo a subir, ficava a
   * uma conta inteira de distância do botão que o produz: ele carregava em
   * «Propor», falhava, e não via nada — que é a lição que este projecto já
   * escreveu no perfil do profissional, e é pior num telemóvel.
   */
  const caixaDeErro = erro ? (
    <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {erro}
    </p>
  ) : null;

  /*
   * A CAIXA AMARELA — o que o cliente pediu e ele não tem marcado.
   *
   * Está entre ele e o botão de propósito: não é uma nota de rodapé, é a
   * última coisa que ele lê antes de o número sair. Diz três coisas, porque
   * são as três que ele ia ter de perguntar por telefone — o que o cliente
   * pediu, o que acontece se continuar, e onde se corrige se for só uma caixa
   * por marcar (que é o caso da maioria: emitem fatura e nunca lá foram).
   */
  const caixaDosAvisos = porConfirmar ? (
    <div className="mt-3 space-y-3">
      {porGravidade(porConfirmar.avisos).map((a) => {
        const ficha = FICHA_DO_AVISO[a];
        const serio = ficha.gravidade === "serio";
        return (
          <div
            key={a}
            className={`rounded-xl border p-3 ${
              serio ? "border-orange-300 bg-orange-50" : "border-amber-300 bg-amber-50"
            }`}
          >
            <p
              className={`flex items-start gap-2 text-sm font-bold ${
                serio ? "text-orange-900" : "text-amber-900"
              }`}
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {ficha.titulo}
            </p>
            <p
              className={`mt-1.5 text-sm leading-relaxed ${
                serio ? "text-orange-800" : "text-amber-800"
              }`}
            >
              {ficha.corpo}
            </p>
            <p
              className={`mt-2 text-xs leading-relaxed ${
                serio ? "text-orange-700" : "text-amber-700"
              }`}
            >
              {ficha.ondeSeCorrige}
            </p>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => void agir(porConfirmar.accao, porConfirmar.valor, true)}
          disabled={aEnviar}
          className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
        >
          {aEnviar ? "A enviar…" : FICHA_DO_AVISO[porGravidade(porConfirmar.avisos)[0]].botao}
        </button>
        <button
          onClick={() => setPorConfirmar(null)}
          disabled={aEnviar}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          Não avançar
        </button>
      </div>
    </div>
  ) : null;

  return (
    <section className="mt-4 rounded-2xl border border-[#E2EEF3] bg-white p-5 shadow-sm">
      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">A negociação</h2>

      {/*
        O QUE ELE VEM CÁ FAZER, À CABEÇA. Ver `proporComSugestao` lá acima.

        Havia um botão verde «Propor 93,34 €» com o valor sugerido já lá
        dentro. "No botão verde vamos colocar o que hoje é «Outro — escrever»;
        os três botões em baixo: 10 % acima da sugestão CLYON, 20 % e 40 %." O
        campo é dele; a sugestão, que fica logo abaixo, é a referência.
      */}
      {proporComSugestao && sugestaoAberta && (
        <div className="mt-3">
          <p className="mb-2 text-sm font-medium text-slate-900">{coloqueOSeuValor(base)}</p>
          <CamposDosMateriais estado={materiais} onMudar={setMateriais} obrigatorio={eMudanca} />
          {!ofertaClyon && <CamposDosDias estado={dias} onMudar={setDias} />}
          <EscolherValor
            sufixo={sufixo}
            referencia={baseProposta}
            direccao="acima"
            atalhosProntos={atalhosDoValor(baseProposta)}
            exemplo={exemploDoValor(baseProposta)}
            escreverPrimeiro
            aEnviar={aEnviar}
            legendaDoValor={(v) =>
              valorFinal(v)
                ? `Proposta de ${eu(v)} sem IVA`
                : `Recebe ${eu(quantoOProfissionalRecebe(v, taxas))}${estimado(quantoOProfissionalRecebe(v, taxas)) ? ` · ${estimado(quantoOProfissionalRecebe(v, taxas))}` : ""}`
            }
            detalheDoValor={(v) =>
              valorFinal(v) ? <ValorFinalDoTrabalho v={valorFinal(v)!} unidade={sufixo} estimativa={estimadoDoFinal(valorFinal(v)!)} compacto /> : null
            }
            onPropor={(v) => {
              // d217: muito abaixo do valor sugerido (mais de 40 %) ou abaixo do chão — pergunta antes, sem bloquear.
              const aviso = avisoDoValor(Number(v), baseProposta, sugestaoAberta.custoMinimo);
              if (aviso) {
                setBaixoPorConfirmar({ valor: v, aviso });
                return;
              }
              setBaixoPorConfirmar(null);
              void agir("propor", v);
            }}
          />
          {baixoPorConfirmar != null && (
            <div className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3">
              <p className="flex items-start gap-2 text-sm font-bold text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                {baixoPorConfirmar.aviso}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const v = baixoPorConfirmar.valor;
                    setBaixoPorConfirmar(null);
                    void agir("propor", v);
                  }}
                  disabled={aEnviar}
                  className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                >
                  {BOTAO_ENVIAR_NA_MESMA}
                </button>
                <button
                  type="button"
                  onClick={() => setBaixoPorConfirmar(null)}
                  disabled={aEnviar}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  {BOTAO_REVER_O_VALOR}
                </button>
              </div>
            </div>
          )}
          <p className="mt-2 text-xs text-slate-500">
            {restantes} de {MAX_PROPOSTAS_POR_LADO} propostas por usar.
          </p>
          {caixaDeErro}
          {caixaDosAvisos}
        </div>
      )}

      {sugestaoAberta ? (
        /*
          d217: A CONTA DO CUSTO, RECOLHIDA. À vista fica só a frase do chão;
          a conta (tempo, pessoas, parcelas) abre-se em «Ver o seu custo».
          Havia quem propusesse o custo mínimo, ou os atalhos que partiam dele.
        */
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs leading-relaxed text-slate-600">
            {fraseDoChao(eu(sugestaoAberta.custoMinimo))}
          </p>
          <details className="mt-2">
            <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-cyan-800">
              <Calculator className="h-4 w-4" aria-hidden="true" />
              {VER_O_SEU_CUSTO}
            </summary>
            <p className="mt-2 text-xs font-bold uppercase tracking-wide text-cyan-800">Sugestão CLYON, calculada para si</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">{COMO_PREENCHER_O_CHAO}</p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] uppercase tracking-wide text-slate-500">
                Tempo estimado
              </span>
              <span className="flex items-center gap-1.5">
                <input
                  type="number"
                  inputMode="decimal"
                  step={0.5}
                  min={HORAS_MINIMAS}
                  max={HORAS_MAXIMAS}
                  value={sugestaoAberta.horas}
                  onChange={(e) => setHorasDitas(horasValidas(Number(e.target.value)))}
                  className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-sm font-semibold text-[#0B1929] outline-none focus:border-cyan-500"
                />
                <span className="text-xs text-slate-500">horas</span>
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] uppercase tracking-wide text-slate-500">
                Quantas pessoas
              </span>
              <span className="flex items-center gap-1.5">
                <input
                  type="number"
                  inputMode="numeric"
                  step={1}
                  min={PESSOAS_MINIMAS}
                  max={PESSOAS_MAXIMAS}
                  value={sugestaoAberta.pessoas}
                  onChange={(e) => setPessoasDitas(pessoasValidas(Number(e.target.value)))}
                  className="w-20 rounded-lg border border-slate-300 px-2 py-1.5 text-sm font-semibold text-[#0B1929] outline-none focus:border-cyan-500"
                />
                <span className="text-xs text-slate-500">
                  {sugestaoAberta.pessoas === 1 ? "pessoa" : "pessoas"}
                </span>
              </span>
            </label>
            {mexeuNaConta && (
              /*
                Voltar atrás tem de ser um gesto, e não uma conta de cabeça.
                Sem isto, quem mexesse tinha de se lembrar dos números com que
                a conta veio para os repor — e não se lembra.
              */
              <button
                type="button"
                onClick={() => {
                  setHorasDitas(null);
                  setPessoasDitas(null);
                }}
                className="min-h-[38px] rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-600 transition active:bg-slate-100"
              >
                Repor a nossa conta
              </button>
            )}
          </div>

          <ul className="mt-3 space-y-0.5 text-xs text-slate-600">
            {sugestaoAberta.pressupostos.map((linha) => (
              <li key={linha}>· {linha}</li>
            ))}
          </ul>
          </details>
          {/*
            O RELÓGIO SAIU DAQUI — 20-09-2026.

            "Remova o tempo, já que os pedidos vão ser apagados em 60 dias."

            Dizia «12 h para responder» sobre uma proposta que já não morre à
            hora nenhuma. Um número a correr para zero, num ecrã onde nada
            acontece a zero, é pior do que não haver número: ensina a desconfiar
            de tudo o resto que lá está escrito. Ver `AS_PROPOSTAS_EXPIRAM`.
          */}
        </div>
      ) : (
        /* O que está em cima da mesa */
        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm text-slate-600">
              {pendente?.por === "cliente"
                ? "O cliente quer pagar"
                : pendente?.por === "profissional"
                  ? "A sua proposta"
                  : "O cliente quer pagar"}
            </span>
            <span className="text-right">
              <span className="block text-2xl font-bold text-[#0B1929]">{eu(valorEmCima)}</span>
              {estimado(valorEmCima) && <span className="block text-xs text-slate-500">total {estimado(valorEmCima)}</span>}
            </span>
          </div>
          {/* d182: no modelo de 15-11, o valor final do que está em cima da mesa — o que o cliente lhe paga e o que fica para si. */}
          {valorFinal(valorEmCima) && (
            <ValorFinalDoTrabalho
              className="mt-2 border-t border-slate-200 pt-2"
              v={valorFinal(valorEmCima)!}
              unidade={sufixo}
              estimativa={estimadoDoFinal(valorFinal(valorEmCima)!)}
              compacto
            />
          )}
          {recebeSeFechar != null && !valorFinal(valorEmCima) && (
            <div className="mt-2 flex items-baseline justify-between gap-4 border-t border-slate-200 pt-2">
              <span className="flex items-center gap-1.5 text-sm text-slate-600">
                <HandCoins className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Recebe
              </span>
              <span className="text-right">
                <span className="block text-xl font-bold text-emerald-600">{eu(recebeSeFechar)}</span>
                {estimado(recebeSeFechar) && <span className="block text-xs text-slate-500">total {estimado(recebeSeFechar)}</span>}
              </span>
            </div>
          )}
          {/* O relógio saiu daqui — ver a nota acima. */}
        </div>
      )}

      {/* O erro só aparece aqui quando o campo de propor NÃO está em cima —
          senão sairia duas vezes. Lá em cima vai colado ao botão que o produz. */}
      {!proporComSugestao && caixaDeErro}
      {!proporComSugestao && caixaDosAvisos}

      {/* Acções */}
      <div className="mt-4 space-y-3">

        {(podeAceitar || podePropor) && !sugestaoAberta && (
          <>
            <CamposDosMateriais estado={materiais} onMudar={setMateriais} obrigatorio={eMudanca} />
            {!ofertaClyon && <CamposDosDias estado={dias} onMudar={setDias} />}
          </>
        )}
        {podeAceitar && !sugestaoAberta && (
          <button
            onClick={() => agir("aceitar")}
            disabled={aEnviar}
            className="flex w-full flex-wrap items-center justify-center gap-x-2 rounded-xl bg-emerald-600 px-3 py-3 text-base font-bold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {aEnviar && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {/* Duas linhas num ecrã estreito em vez de uma que transborda. O
                que ele recebe é o número que decide, e não pode ser o que sai
                fora do botão. */}
            <span>Aceitar {eu(valorEmCima)}</span>
            <span className="text-sm font-semibold text-emerald-50">
              {valorFinal(valorEmCima)
                ? `o cliente paga-lhe ${eu(valorFinal(valorEmCima)!.clientePaga)} · fica para si ${eu(valorFinal(valorEmCima)!.ficaParaSi)}`
                : `recebe ${eu(recebeSeFechar)}${emMao ? " em mão" : ""}`}
            </span>
          </button>
        )}

        {podePropor && !sugestaoAberta && (
          <div>
            <p className="mb-2 text-sm font-medium text-slate-900">
              {podeAceitar ? "Ou proponha outro valor" : "Proponha um valor"}
            </p>
            <EscolherValor
              sufixo={sufixo}
              referencia={referenciaDaProposta}
              direccao="acima"
              aEnviar={aEnviar}
              legendaDoValor={(v) =>
                valorFinal(v)
                  ? `Proposta de ${eu(v)} sem IVA`
                  : `Recebe ${eu(quantoOProfissionalRecebe(v, taxas))}${estimado(quantoOProfissionalRecebe(v, taxas)) ? ` · ${estimado(quantoOProfissionalRecebe(v, taxas))}` : ""}`
              }
              detalheDoValor={(v) =>
                valorFinal(v) ? <ValorFinalDoTrabalho v={valorFinal(v)!} unidade={sufixo} estimativa={estimadoDoFinal(valorFinal(v)!)} compacto /> : null
              }
              onPropor={(v) => agir("propor", v)}
            />
            <p className="mt-2 text-xs text-slate-500">
              {restantes} de {MAX_PROPOSTAS_POR_LADO} propostas por usar.
            </p>
          </div>
        )}

        {!podePropor && !impedido && restantes === 0 && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
            Gastou as {MAX_PROPOSTAS_POR_EXTENSO} propostas. Só pode aceitar o que está
            em cima da mesa ou desistir.
          </p>
        )}

        {!podePropor && !impedido && restantes > 0 && pendente?.por === "profissional" && (
          <p className="text-xs text-slate-500">
            A sua proposta está à espera de resposta. Não pode fazer outra até o cliente
            responder.
          </p>
        )}

        {accoes.includes("desistir") && (
          <button
            onClick={() => agir("desistir")}
            disabled={aEnviar}
            className="w-full rounded-xl border border-slate-200 py-2.5 text-sm text-slate-500 transition hover:border-slate-300 hover:text-slate-700 disabled:opacity-50"
          >
            Não estou interessado
          </button>
        )}
      </div>

      {/*
        «O PAGAMENTO GARANTIDO» SAIU — 29-09-2026. Não há garantia de pagamento
        a prometer; o que a regra dos valores sem conversa mantém é o acordo
        escrito, que nenhum dos lados muda sozinho.
      */}
      <Nota titulo="Porque é que não há mensagens" className="mt-4">
        A negociação é só de valores. Sem conversa não há combinação por fora — e
        é isso que mantém o acordo por escrito, dos dois lados. Tem cinco
        propostas. {A_SUA_PROPOSTA_VALE}
      </Nota>
    </section>
  );
}

/**
 * UM TRABALHO CLYON DE VALOR FIXO, do lado do profissional — 02-10-2026.
 *
 * *«Vai como "pedido oferecido pela CLYON, valor fixo"; os pros podem aceitar
 * ou recusar, como se fosse uma venda.»* Ver `oferta-clyon.ts`.
 *
 * SEM HOOKS, de propósito: é chamado antes de qualquer outro `return` do
 * componente de cima, e um trabalho CLYON passa por todos os estados sem que o
 * número de hooks mude entre eles.
 */
function OfertaDaClyon({
  modo,
  estado,
  valor,
  valorFinal = null,
  taxas,
  cancelada,
  aEnviar,
  erro,
  avisos,
  impedido = false,
  onAceitar,
  onRecusar,
  onConfirmarAvisos,
  onNaoAvancar,
}: {
  modo: ModoDaOferta;
  estado: string;
  /** O valor do trabalho — desde 08-10-2026, o preço ao cliente sem IVA. */
  valor: number | null;
  /** d182: no modelo de 15-11, o valor final deste valor (o cliente paga-lhe a ele). Nulo fora dele. */
  valorFinal?: ValorFinalParaOParceiro | null;
  /** As taxas da negociação: a taxa da CLYON sai do lado dele. Sem elas, zero. */
  taxas?: Taxas;
  cancelada?: boolean;
  aEnviar: boolean;
  erro: string;
  /** d41: os dados para receber impedem-no de aceitar — o botão fica desligado. */
  impedido?: boolean;
  /** Os avisos (guia de transporte, …) à espera de ele os ler antes de aceitar. */
  avisos: AvisoAntesDeCotar[] | null;
  onAceitar: () => void;
  onRecusar: () => void;
  onConfirmarAvisos: () => void;
  onNaoAvancar: () => void;
}) {
  const v = euros(valor);
  /*
   * «Trabalho oferecido pela CLYON no valor de 350, ganhos estimados de 280,
   * deseja aceitar?» — 08-10-2026. Os ganhos são o valor menos a taxa da
   * negociação; num trabalho antigo (taxa zero), são o valor todo.
   */
  const ganhos = euros(valor != null ? quantoOProfissionalRecebe(valor, taxas ?? { cliente: 0, profissional: 0 }) : null);

  if (estado === "acordada") {
    return (
      <section className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
        <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-bold text-emerald-900">O trabalho é seu</h2>
        {valorFinal ? (
          <>
            {/* d182: no modelo de 15-11 o cliente paga-lhe a ele — nunca «recebe da CLYON, na sua carteira». */}
            <ValorFinalDoTrabalho className="mt-2 text-left" v={valorFinal} />
            <p className="mt-3 text-xs leading-relaxed text-emerald-700">
              Trabalho no valor de {v} sem IVA. A morada e o contacto do cliente estão no detalhe do trabalho.
            </p>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm text-emerald-800">
              Ganhos estimados de {ganhos} — trabalho no valor de {v}.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-emerald-700">
              Recebe da CLYON, na sua carteira, depois de a CLYON confirmar o trabalho feito. A
              morada e o contacto do cliente estão no detalhe do trabalho.
            </p>
          </>
        )}
      </section>
    );
  }

  if (estado === "aguarda_contratacao") {
    return (
      <section className="mt-4 rounded-2xl border border-blue-200 bg-blue-50 p-5 text-center">
        <Clock className="mx-auto h-8 w-8 text-blue-600" aria-hidden="true" />
        <h2 className="mt-2 text-lg font-bold text-blue-900">Aceitou — a CLYON vai escolher</h2>
        <p className="mt-1 text-sm leading-relaxed text-blue-800">
          Aceitou o trabalho de {v}{valorFinal ? " sem IVA" : ` (ganhos estimados de ${ganhos})`}. A CLYON escolhe entre os
          profissionais que aceitaram, e avisa-o se for o escolhido.
        </p>
        {valorFinal && <ValorFinalDoTrabalho className="mt-3 rounded-xl bg-white/80 p-3 text-left" v={valorFinal} compacto />}
      </section>
    );
  }

  if (estado === "morta" || estado === "desistida") {
    return (
      <section className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-5 text-center">
        <X className="mx-auto h-7 w-7 text-slate-400" aria-hidden="true" />
        <h2 className="mt-2 text-base font-bold text-slate-700">
          {estado === "morta"
            ? cancelada
              ? "Este trabalho foi cancelado pela CLYON"
              : "A CLYON escolheu outro profissional"
            : "Recusou este trabalho"}
        </h2>
      </section>
    );
  }

  return (
    <section className="mt-4 rounded-2xl border border-cyan-200 bg-white p-5 shadow-sm">
      <p className="inline-flex items-center gap-1.5 rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-cyan-800">
        <HandCoins className="h-3.5 w-3.5" aria-hidden="true" />
        Trabalho oferecido pela CLYON
      </p>

      {valorFinal ? (
        <>
          {/* d182: no modelo de 15-11, o valor final — o que o cliente lhe paga e o que fica para si. */}
          <p className="mt-4 text-sm text-slate-600">No valor de {v} sem IVA</p>
          <ValorFinalDoTrabalho className="mt-2" v={valorFinal} />
        </>
      ) : (
        <>
          <p className="mt-4 text-sm text-slate-600">No valor de {v}</p>
          <p className="mt-2 text-sm text-slate-600">Ganhos estimados</p>
          <p className="text-3xl font-bold tabular-nums text-emerald-700">{ganhos}</p>
        </>
      )}
      <p className="mt-1 text-xs leading-relaxed text-slate-500">
        Deseja aceitar este trabalho? Não há propostas: só aceitar ou recusar.
      </p>

      <p className="mt-4 text-sm leading-relaxed text-slate-700">
        {modo === "directa"
          ? "A CLYON escolheu-o para este trabalho. Se aceitar, é seu — a morada e o contacto do cliente aparecem logo."
          : `Foi oferecido a mais profissionais. Se aceitar, fica na lista de quem o quer; a CLYON escolhe e avisa-o. ${SE_O_CLIENTE_NAO_RESPONDER}`}
      </p>

      {erro && (
        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {erro}
        </p>
      )}

      {avisos ? (
        <div className="mt-4 space-y-3">
          {porGravidade(avisos).map((a) => {
            const ficha = FICHA_DO_AVISO[a];
            return (
              <div key={a} className="rounded-xl border border-amber-300 bg-amber-50 p-3">
                <p className="flex items-start gap-2 text-sm font-bold text-amber-900">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {ficha.titulo}
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-amber-800">{ficha.corpo}</p>
              </div>
            );
          })}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onConfirmarAvisos}
              disabled={aEnviar}
              className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
            >
              {aEnviar ? "A enviar…" : FICHA_DO_AVISO[porGravidade(avisos)[0]].botao}
            </button>
            <button
              type="button"
              onClick={onNaoAvancar}
              disabled={aEnviar}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Não avançar
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onAceitar}
            disabled={aEnviar || impedido}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-acao px-5 text-sm font-bold text-white transition hover:bg-acao-hover disabled:opacity-50"
          >
            {aEnviar ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
            Aceitar por {v}
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm("Recusar este trabalho? Deixa de lhe aparecer como oferta.")) onRecusar();
            }}
            disabled={aEnviar}
            className="min-h-[44px] rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
          >
            Recusar
          </button>
        </div>
      )}
    </section>
  );
}
