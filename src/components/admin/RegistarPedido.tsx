"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Miniatura } from "@/components/Anexo";
import VisorDeFotos from "@/components/VisorDeFotos";
import { especieDoAnexo } from "@/lib/tipo-ficheiro";
import {
  MAXIMO_DE_FOTOS_DO_PEDIDO,
  fotografiasProntas,
  haFotografiasACarregar,
  quantasCabem,
  type FotografiaNoFormulario,
} from "@/lib/fotografias-do-pedido";
import { lerBase, etiquetaDaBase, avisoDaBase, ePorUnidade, type BaseDoPreco } from "@/lib/base-do-preco";
import {
  PESSOAS_DA_FOLHA,
  lerPessoasDoPedido,
  pessoasComOPrecoEmTexto,
  pessoasPorOmissaoDoPedido,
  precoPorHora,
} from "@/lib/tabela-das-mudancas";
import { codigoPostalGuardado, completarComAMorada } from "@/lib/morada-partida";
import { PESO_DO_SACO, SACOS_POR_BIG_BAG } from "@/lib/sacos-de-entulho";
import { Briefcase, CheckCircle2, Copy, Loader2, Pencil, Plus, RotateCw, Send, Users } from "lucide-react";
import { useAdminAuth } from "@/hooks/useAdminAuth";
import ValorETaxaDoTrabalho from "@/components/admin/ValorETaxaDoTrabalho";
import BotoesDaBase from "@/components/admin/BotoesDaBase";
import { rotuloDoValorPorBase, sufixoDaBase, minimoDasHorasEmPalavras } from "@/lib/valor-por-base";
import { horasPrevistasDoPedido } from "@/lib/horas-do-trabalho";
import { faltaOMotivoDaTaxa, mensagemDeValorComAtribuido } from "@/lib/oferta-clyon";
import CaixaDeTextoQueCresce from "@/components/CaixaDeTextoQueCresce";
import { ListaDeParceirosNaMesa } from "@/components/admin/ListaDeParceirosNaMesa";
import { campoEmLisboa } from "@/lib/hora-de-lisboa";
import { OPCOES_VEIO_POR, origemQueNaoSeMuda, veioPorDoPedido } from "@/lib/veio-por";
import { canalDoPedido } from "@/lib/canal-do-pedido";
import { LOJA, LOJA_POR_EXTENSO, RES_DO_CHAO, eAoNivelDaRua, eLoja, eResDoChao } from "@/lib/res-do-chao";
import type { SugestaoDoCampo } from "@/lib/campos-na-descricao";
// Só o tipo — o módulo é do servidor (fala com a base e com o WhatsApp).
import type { AvisoAQuemTemOTrabalho } from "@/lib/avisar-quem-tem-o-trabalho";
import type { CamposDaRecolha } from "@/lib/pedido-da-recolha";
import { SERVICOS_PUBLICOS } from "@/lib/service-categories";

// A lista única dos serviços (29-10-2026): a do simulador, com os nomes de `service-categories.ts`.
const SERVICOS = SERVICOS_PUBLICOS.map((c) => [c.id, c.label] as const);

/**
 * Cada serviço pergunta o que lhe interessa.
 *
 * "Quando eu escolho mudanças o pedido deveria ser adaptado a isso, assim como
 * entulhos etc — cada material tem sua peculiaridade. Mudanças precisam de 2
 * endereços, o valor é por hora e km, sendo o mínimo de 3h."
 *
 * O motor de preços já sabia disto tudo há muito tempo: uma mudança são 7
 * horas de base, mais uma hora por cada ponta sem elevador acima do 2.º andar,
 * mais meia hora se o percurso passar dos 30 km — e depois cobra-se por hora,
 * três colaboradores a 70 €/h, com um mínimo de três horas. Um entulho conta-se
 * por sacos, e um saco no chão dá mais trabalho do que um saco já ensacado.
 *
 * Quem faltava à conversa era ESTE formulário. Ele mandava sempre os mesmos
 * cinco campos, e o motor calculava uma mudança com uma morada só, sem saber
 * para onde ia — 7 horas fixas, sempre o mesmo preço, fosse a mudança para o
 * prédio ao lado ou para o Porto. E um entulho sem número de sacos ficava com
 * o motor a pedir "quantidade de sacos de entulho" e ninguém a ouvi-lo.
 */
const PRECISA_DE_DOIS_ENDERECOS = (servico: string) => servico === "mudanca";
const PRECISA_DE_SACOS = (servico: string) => servico === "recolha_entulho";

/*
 * SEM BIG BAGS — a CLYON não os recolhe.
 *
 * A recolha é a saco de 25 a 30 kg, carregado à mão (ver `sacos-de-entulho.ts`).
 * Um big bag cheio anda perto da tonelada. Registar um pedido assim é marcar
 * um trabalho que ninguém pode fazer, e quem o descobre é o profissional, à
 * porta do cliente.
 *
 * A etiqueta continua a existir em `translations.ts` — os pedidos antigos
 * gravados com este estado têm de continuar a ler-se.
 */
const ESTADOS_DO_ENTULHO = [
  ["ensacado", "Já ensacado"],
  ["chao", "No chão, por ensacar"],
  ["misto", "Misto"],
] as const;

/** Lê do rawOrderJson os campos próprios do serviço, para o editor os mostrar. */
function camposDoServicoGuardados(rawOrderJson: string | null | undefined) {
  let cru: Record<string, unknown> = {};
  try {
    cru = rawOrderJson ? (JSON.parse(rawOrderJson) as Record<string, unknown>) : {};
  } catch {
    /* JSON estragado — o editor abre com os campos vazios */
  }
  const morada = (v: unknown) => (v as { formattedAddress?: string } | undefined)?.formattedAddress ?? "";
  const parte = (v: unknown, k: string) => String((v as Record<string, unknown> | undefined)?.[k] ?? "");
  const destino = cru.destinationAddress;
  const acessoO = cru.originAccess;
  const acessoD = cru.destinationAccess;
  return {
    moradaDestino: morada(destino),
    localidadeDestino: parte(destino, "city"),
    codigoPostalDestino: parte(destino, "postalCode"),
    andarDestino: parte(acessoD, "floor"),
    elevadorDestino: parte(acessoD, "hasElevator"),
    estacionamentoDestino: parte(acessoD, "parkingDistance"),
    acessoDificilOrigem: Boolean((acessoO as Record<string, unknown> | undefined)?.difficultAccess),
    acessoDificilDestino: Boolean((acessoD as Record<string, unknown> | undefined)?.difficultAccess),
    entulhoEstado: String(cru.entulhoState ?? ""),
    entulhoQuantidade: String(cru.entulhoQuantidade ?? ""),
    // d209: as pessoas na equipa gravadas («» = por omissão, pela tipologia).
    pessoasNaEquipa: String(lerPessoasDoPedido(cru.pessoasNaEquipa) ?? ""),
  };
}

const MOTIVOS: Record<string, string> = {
  categoria_diferente: "não fazem este serviço",
  fora_de_alcance: "fora do raio deles",
  sem_morada: "a morada do pedido não foi localizada",
  nao_emite_fatura: "não passam fatura",
  nao_emite_guia: "sem guia de transporte verificada",
  // 01-10-2026: pedido em dinheiro e dívida à CLYON por pagar há mais de 7 dias.
  divida_em_atraso: "com dívida à CLYON em atraso (pedido em dinheiro)",
  inactivo: "conta inactiva",
  nao_aprovado: "ainda não aprovados",
};

export type Alcance = {
  elegiveis: Array<{ id: number; nome: string; distanciaKm: number | null }>;
  candidatos: number;
  motivos: Record<string, number>;
};

type Resultado = {
  id: number;
  valorDePartida: number | null;
  estimativa: number | null;
  distanciaKm: number | null;
  geocodificado: boolean;
  motivoSemCoordenadas?: "sem_chave" | "chave_recusada" | "nao_encontrada" | null;
  geocodificadoAproximado?: boolean;
  chaveRecusada?: boolean;
  moradaNormalizada: string | null;
  alcance: Alcance | null;
  /** Km de origem a destino, quando é uma mudança com as duas moradas. */
  percursoKm?: number | null;
  /** O que falta para o preço não ser um palpite. */
  faltaParaOPreco?: string[];
  /** O que mudou nesta edição, por extenso: "o valor de partida e as fotografias". */
  mudancas?: string;
  /** O pedido voltou a circular? Gravar uma alteração recomeça-o do zero. */
  recomeco?:
    | { recomecou: true; encerradas: number; receberam: number; avisados: number; candidatos: number }
    | {
        recomecou: false;
        porque: "sem_negociacoes" | "trabalho_fechado" | "sem_valor" | "trabalho_clyon";
        detalhe?: string;
      }
    | null;
  /** O que se disse a quem já tem o trabalho (`avisar-quem-tem-o-trabalho.ts`). */
  avisoAoProfissional?: AvisoAQuemTemOTrabalho | null;
  /** Vindo de uma conversa de WhatsApp: se o cliente ficou avisado de que o pedido existe. */
  avisoAoCliente?: "enviado" | "nao_enviado" | null;
};

const euros = (v: number | null) => (v == null ? "—" : v.toFixed(2).replace(".", ",") + " €");

/**
 * Registar um pedido que chegou por fora do site.
 *
 * Uma boa parte dos pedidos entra por WhatsApp ou por telefone: a pessoa
 * descreve o que precisa e desliga. Até aqui esses pedidos não tinham como
 * chegar aos profissionais — não existiam na base — e o trabalho ou era feito
 * pela CLYON ou perdia-se.
 *
 * SÃO DOIS PASSOS, DE PROPÓSITO
 *
 * Primeiro grava-se e calcula-se; só depois é que se envia. A primeira versão
 * enviava logo, e isso é arriscado num pedido escrito à mão a partir de um
 * telefonema: a morada, a categoria ou a zona podem estar erradas de maneiras
 * que só se descobrem quando não chega a ninguém. Foi o que aconteceu ao #205
 * — criado, distribuído, zero profissionais, e a descoberta só depois de os
 * emails já não poderem ser chamados de volta.
 *
 * Agora quem regista vê a estimativa, vê a quem chegaria e a que distância, e
 * decide. Enviar é um segundo toque.
 */
/** Os atalhos de «Data e hora desejada», quando ainda não há dia certo (10-10-2026). */
const QUANDO_SEM_DIA: Array<{ id: string; rotulo: string }> = [
  { id: "today", rotulo: "Hoje" },
  { id: "tomorrow", rotulo: "Amanhã" },
  { id: "this_week", rotulo: "Esta semana" },
  { id: "next_week", rotulo: "Próxima semana" },
  { id: "flexible", rotulo: "Sem pressa" },
];

export default function RegistarPedido({
  onCriado,
  editarId = null,
  podeEnviarAoGravar = false,
  onFechar,
  onEditar,
  oferta,
  inicial,
  recolhaWhatsApp = null,
  ofertaDaCopia,
  escolherValorFixo,
  focarNoDia = false,
}: {
  onCriado: () => void;
  /*
   * MODO DE EDIÇÃO — o mesmo formulário, pré-preenchido.
   *
   * "Abrir e editar tudo" abria o modal dos Pedidos: o painel do modelo
   * executante, com "Aceitar pedido", "Aprovar orçamento" e preço final com
   * IVA — nada disso é a plataforma. A edição da plataforma acontece AQUI,
   * no mesmo formulário do registo, porque os campos são exactamente os que
   * os profissionais vão ler. Dois formulários divergiam; um não tem como.
   */
  editarId?: number | null;
  /*
   * Em edição, os botões de envio normalmente não existem — um pedido já
   * publicado não se reenvia por acidente. Este é o caso contrário: o
   * separador da Distribuição só o liga quando o pedido AINDA NÃO FOI a
   * ninguém, e aí o fluxo é exactamente verificar → gravar → enviar.
   */
  podeEnviarAoGravar?: boolean;
  onFechar?: () => void;
  /**
   * Abrir este pedido para corrigir, logo a seguir a criá-lo.
   *
   * Quem regista um pedido ao telefone escreve depressa e engana-se — uma
   * morada trocada, um andar a mais, e as fotografias que só chegam ao
   * WhatsApp cinco minutos depois. Sem isto, a única saída era fechar o
   * ecrã, procurar o pedido na lista e abri-lo de novo; a maior parte das
   * vezes não se corrigia de todo, e o profissional recebia o erro.
   */
  onEditar?: (id: number) => void;
  /**
   * OS TRABALHOS CLYON DE VALOR FIXO — 02-10-2026. O mesmo registo (os mesmos
   * campos que os profissionais lêem, as fotografias, o alcance), e no passo 2
   * o envio normal dá lugar ao que quem chama desenhar: o valor fixo e a quem
   * vai. Ver `TrabalhoClyon.tsx`.
   */
  oferta?: (r: { id: number; alcance: Alcance | null; valorDePartida: number | null; base: BaseDoPreco }) => ReactNode;
  /**
   * O PEDIDO QUE O ASSISTENTE DO WHATSAPP JÁ RECOLHEU — 07-10-2026. O
   * formulário abre preenchido com isto (`camposDaRecolha`), para se
   * corrigir o que ele percebeu mal antes de gravar.
   */
  inicial?: Partial<CamposDaRecolha>;
  /**
   * O telefone da conversa de onde o pedido vem. Vai à rota, que liga a
   * recolha a meio a este pedido e avisa o cliente pelo WhatsApp.
   */
  recolhaWhatsApp?: string | null;
  /**
   * A OFERTA DA CÓPIA DE UM TRABALHO CLYON — 16-10-2026. Só o painel dos
   * Trabalhos CLYON a passa: é lá que a oferta a valor fixo se faz, e quem
   * só tem a Agenda ou o WhatsApp não chega à lista dos profissionais que
   * ela usa. Sem ela, um Trabalho CLYON não se duplica aqui.
   */
  ofertaDaCopia?: (
    r: { id: number; alcance: Alcance | null; valorDePartida: number | null; base: BaseDoPreco },
    original: {
      valor: string;
      taxa: number | null;
      motivo?: string;
      /** Quem tinha o original atribuído — «Manter com o mesmo profissional» (11-11-2026). */
      atribuido?: { providerId: number; profissional: string } | null;
    },
  ) => ReactNode;
  /**
   * A ESCOLHA DO «POR DECIDIR» NO FIM DO REGISTO — 20-10-2026. *«Que seja
   * recebido e criado tudo num lugar só, em que a gente só decide se ele
   * será um trabalho com valor fixo ou de negociação.»* Com isto, o passo 2
   * pergunta «Como segue?»: «Valor fixo» abre aqui a oferta que quem chama
   * desenhar; «Negociação» é o envio de sempre; «Decidir depois» deixa-o no
   * «Orçamentos novos» da Mesa.
   */
  escolherValorFixo?: (r: { id: number; alcance: Alcance | null; valorDePartida: number | null; base: BaseDoPreco }) => ReactNode;
  /**
   * d137 (26-11-2026): a empresa saiu de um Trabalho CLYON com o dia já
   * passado — o editor abre já no campo do dia, com a frase a pedi-lo.
   */
  focarNoDia?: boolean;
}) {
  const { token } = useAdminAuth();
  const campoDoDia = useRef<HTMLInputElement | null>(null);
  const [aberto, setAberto] = useState(editarId != null || inicial != null);
  const [aCarregarPedido, setACarregarPedido] = useState(editarId != null);
  // d137: o dia já passou — leva ao campo do dia logo que o pedido carregar.
  useEffect(() => {
    if (!focarNoDia || aCarregarPedido) return;
    const el = campoDoDia.current;
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    el.focus();
  }, [focarNoDia, aCarregarPedido]);
  /**
   * Em edição, o valor fixo quando o pedido é um Trabalho CLYON. Nesses, gravar
   * não recomeça nada e o valor não se muda aqui (`recomecar-do-zero.ts`).
   */
  const [valorFixo, setValorFixo] = useState<number | null>(null);
  /*
   * O VALOR E A TAXA DE UM TRABALHO CLYON, aqui também — 08-10-2026. *«Os
   * admin e o assistente, antes de enviar o pedido ou depois em editar, devem
   * poder definir o valor da taxa.»* Gravam-se à parte do resto (a rota dos
   * Trabalhos CLYON), porque mudar o valor volta a pedir «aceito» a quem já
   * o tinha — e o resto do pedido não.
   */
  const [valorClyon, setValorClyon] = useState("");
  const [taxaClyon, setTaxaClyon] = useState<number | null>(null);
  // Porque fica abaixo do escalão — obrigatório só aí (25-10-2026, d18).
  const [motivoTaxaClyon, setMotivoTaxaClyon] = useState("");
  const [aGravarValorClyon, setAGravarValorClyon] = useState(false);
  const [notaValorClyon, setNotaValorClyon] = useState<{ ok: boolean; texto: string } | null>(null);
  /** Quem tem o trabalho em edição (11-11-2026, o #505): mudar o valor fica com ele. */
  const [atribuido, setAtribuido] = useState<{ providerId: number; profissional: string } | null>(null);
  /*
   * A HORA DE PARTIDA, para a ajuda do valor à hora — 25-10-2026. Com o campo
   * vazio, o servidor parte da hora da tabela com as taxas de hoje
   * (`valorDePartidaPorHora(await taxasActuais())`); a ajuda contava com as de
   * origem e dizia outro número. Pergunta-se ao servidor o mesmo número; sem
   * resposta, a ajuda fica sem ele, em vez de um número errado.
   */
  const [horaDePartida, setHoraDePartida] = useState<number | null>(null);
  /** d209: o valor por hora de cada equipa (2 a 8 pessoas), do servidor, com as taxas de hoje. */
  const [horasPorPessoas, setHorasPorPessoas] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    if (!token) return;
    let vivo = true;
    fetch("/api/admin/pedidos/criar", { cache: "no-store", headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (vivo && d && typeof d.valorDePartidaPorHora === "number") setHoraDePartida(d.valorDePartidaPorHora);
        if (vivo && d && d.valoresDePartidaPorHora && typeof d.valoresDePartidaPorHora === "object") {
          setHorasPorPessoas(d.valoresDePartidaPorHora as Record<string, number>);
        }
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [token]);
  /*
   * DUPLICAR — 16-10-2026, *«coloque no editar pedido a opção de duplicar»*.
   *
   * O formulário passa a ser o de um pedido NOVO, com tudo o que estava no
   * ecrã: o cliente, a morada, a descrição e as fotografias. Nada se grava
   * até «Calcular preço e alcance», que cria o pedido novo pela rota de
   * sempre — e o original fica como estava. Numa cópia de um Trabalho CLYON
   * o valor e a taxa do original ficam guardados aqui, para a oferta da
   * cópia já os trazer escritos; o bloco que os muda no ORIGINAL sai do
   * ecrã (`setValorFixo(null)`).
   */
  const [copia, setCopia] = useState<{
    de: number;
    clyon: {
      valor: string;
      taxa: number | null;
      motivo?: string;
      atribuido?: { providerId: number; profissional: string } | null;
    } | null;
  } | null>(null);
  const idEmEdicao = copia ? null : editarId;
  /*
   * O PEDIDO QUE ESTE FORMULÁRIO JÁ CRIOU — 16-10-2026. Depois de calcular,
   * «Ver ou corrigir os campos» e calcular outra vez criava OUTRO pedido
   * igual: o segundo cálculo corrige o que acabou de ser criado.
   */
  const [criadoId, setCriadoId] = useState<number | null>(null);
  const [aGravar, setAGravar] = useState(false);
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState("");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  /*
   * DEPOIS DE CALCULAR, O ECRA E O DO ENVIO — 01-10-2026.
   *
   * "Apos finalizar o calculo deve ir direto para a tela de envio para os
   * pros."
   *
   * O resumo ja aparecia, mas POR BAIXO do formulario inteiro: dezoito
   * campos, as fotografias e a caixa da factura. Num pedido de entulho isso
   * sao dois ecras de altura, e quem carregava em «Calcular» ficava a olhar
   * para os mesmos campos sem nada a dizer-lhe que a conta tinha acabado --
   * e o botao «Enviar aos profissionais» estava fora da vista, mais abaixo.
   *
   * Agora o formulario recolhe-se e o ecra do envio fica sozinho. Os campos
   * voltam num toque, e sem deitar o resultado fora.
   */
  const [verCampos, setVerCampos] = useState(false);
  const painel = useRef<HTMLDivElement | null>(null);

  /*
   * E o ecra sobe ate ao topo do painel.
   *
   * Esconder o formulario nao chega: o painel abre por cima da mesa de
   * pedidos, e quem carregou em «Calcular» ja tinha descido ate ao fundo da
   * pagina para la chegar. Sem isto ficava a olhar para a mesa, com o
   * resultado acima da linha de agua.
   *
   * `block: "start"` e nao `center`: o resumo comeca pela linha que diz se
   * correu bem, e e essa que tem de ficar a vista primeiro.
   */
  useEffect(() => {
    if (!resultado) return;
    painel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [resultado]);
  const [enviado, setEnviado] = useState<string | null>(null);
  /*
   * As fotografias que chegam por WhatsApp.
   *
   * Quem liga manda quase sempre fotos a seguir — e até aqui elas morriam no
   * telemóvel de quem atendeu: o pedido seguia sem nenhuma, e o profissional
   * propunha às cegas. É o MESMO caminho do simulador (enviarFicheiro:
   * comprime a 1920px e sobe uma de cada vez ao Blob), porque um segundo
   * caminho de upload seria um segundo sítio onde as fotos se perdem.
   */
  /*
   * CADA FOTOGRAFIA COM O SEU ESTADO — d37, 15-11-2026.
   *
   * Antes havia uma lista das que já tinham subido e um contador das que
   * vinham a caminho, e o «+» virava rodinha enquanto o contador não chegava a
   * zero: não se via qual subia, a que falhava desaparecia (só o erro no fundo
   * do ecrã dizia que existira), e gravar a meio gravava o pedido sem ela.
   *
   * Agora cada uma é uma entrada — a carregar, falhou (com «Tentar outra vez»)
   * ou pronta — e só as prontas seguem no pedido. O `itensRef` é a mesma lista
   * lida no momento: o «Calcular» espera pela fila e precisa do que ficou
   * DEPOIS de esperar, não do que havia quando se carregou no botão.
   */
  const [itensDasFotos, setItensDasFotosEstado] = useState<FotografiaNoFormulario[]>([]);
  const itensRef = useRef<FotografiaNoFormulario[]>([]);
  const setItensDasFotos = (muda: (v: FotografiaNoFormulario[]) => FotografiaNoFormulario[]) => {
    setItensDasFotosEstado((v) => {
      const novo = muda(v);
      itensRef.current = novo;
      return novo;
    });
  };
  const fotos = fotografiasProntas(itensDasFotos);
  /* Uma de cada vez, por ordem: escolher mais enquanto outras sobem junta-as ao fim da fila. */
  const filaDasFotos = useRef<Promise<void>>(Promise.resolve());
  const [avisoDasFotos, setAvisoDasFotos] = useState("");
  const [aEsperarFotos, setAEsperarFotos] = useState(false);
  const [fotoAberta, setFotoAberta] = useState<number | null>(null);
  const seletorDeFotos = useRef<HTMLInputElement | null>(null);
  const cheioDeFotos = itensDasFotos.length >= MAXIMO_DE_FOTOS_DO_PEDIDO;

  const [f, setF] = useState({
    serviceType: "",
    contactName: "",
    contactPhone: "",
    // d211: outra pessoa a contactar no dia — opcional, os dois ou nenhum.
    segundoContactoNome: "",
    segundoContactoTelefone: "",
    contactEmail: "",
    address: "",
    city: "",
    postalCode: "",
    floor: "",
    hasElevator: "",
    parkingDistance: "",
    dataDesejada: "",
    urgency: "flexivel",
    description: "",
    valor: "",
    // A mudança contrata-se à hora (13-10-2026) — e já vem assim da conversa.
    baseDoPreco: inicial?.serviceType === "mudanca" ? "hora" : "total",
    precisaFatura: false,
    // ── Mudança: a segunda ponta ──
    moradaDestino: "",
    localidadeDestino: "",
    codigoPostalDestino: "",
    andarDestino: "",
    elevadorDestino: "",
    estacionamentoDestino: "",
    acessoDificilOrigem: false,
    acessoDificilDestino: false,
    // d209: «Pessoas na equipa» — vazio = por omissão, pela tipologia (T3 ou maior: 3).
    pessoasNaEquipa: "",
    // ── Entulho: o que é e quanto é ──
    entulhoEstado: "",
    entulhoQuantidade: "",
    // Da conversa de WhatsApp, quando é de lá que se vem (07-10-2026).
    ...inicial,
  });

  const doisEnderecos = PRECISA_DE_DOIS_ENDERECOS(f.serviceType);
  const pedeSacos = PRECISA_DE_SACOS(f.serviceType);
  /*
   * AS PESSOAS NA EQUIPA — d209 (04-12-2026). As escolhidas, ou as da
   * tipologia que a descrição diz (T3 ou maior: 3; o resto: 2). Vão com o
   * pedido, e o valor por hora de cada equipa é `precoPorHora` (58/65/72…)
   * — com as taxas de hoje, o número que o servidor devolve.
   */
  const pessoasDaEquipa = lerPessoasDoPedido(f.pessoasNaEquipa) ?? pessoasPorOmissaoDoPedido(f.description);
  const horaDaEquipa = (n: number) => horasPorPessoas?.[String(n)] ?? precoPorHora(n);
  /*
   * d242: «VEIO POR» — de onde o cliente diz que veio, perguntado ao telefone.
   * Facultativo, mas à vista. Num pedido que já tem a origem do clique, do
   * código ou dita pelo cliente à Vitória, não se escolhe: mostra-se a que há.
   */
  const [veioPor, setVeioPor] = useState("");
  const [origemFixa, setOrigemFixa] = useState<{ de: "clique" | "cliente"; texto: string } | null>(null);
  const corpoDoPedido = () => ({
    ...f,
    pessoasNaEquipa: doisEnderecos ? String(pessoasDaEquipa) : "",
    ...(veioPor && !origemFixa ? { veioPor } : {}),
  });

  const muda = (k: keyof typeof f, v: string | boolean) => {
    setF((d) => {
      const novo = { ...d, [k]: v };
      /*
       * A MUDANÇA É À HORA — 13-10-2026. Escolher «Mudança» põe a base em
       * «por hora»; sair dela, de volta ao trabalho todo. Quem quiser outra
       * base escolhe-a a seguir, nos botões do valor.
       */
      if (k === "serviceType") {
        if (v === "mudanca") novo.baseDoPreco = "hora";
        else if (d.baseDoPreco === "hora") novo.baseDoPreco = "total";
      }
      // d209: escolher as pessoas mete o valor por hora dessa equipa (e com ele o mínimo).
      if (k === "pessoasNaEquipa" && d.baseDoPreco === "hora") {
        const n = lerPessoasDoPedido(v);
        if (n != null) novo.valor = String(horasPorPessoas?.[String(n)] ?? precoPorHora(n));
      }
      return novo;
    });
    setErro("");
    setResultado(null);
    setEnviado(null);
  };

  function limpar() {
    setCriadoId(null);
    setVeioPor("");
    setOrigemFixa(null);
    setItensDasFotos(() => []);
    setAvisoDasFotos("");
    setF((d) => ({
      ...d,
      contactName: "",
      contactPhone: "",
      segundoContactoNome: "",
      segundoContactoTelefone: "",
      contactEmail: "",
      address: "",
      postalCode: "",
      description: "",
      valor: "",
      baseDoPreco: "total",
      pessoasNaEquipa: "",
    }));
    setResultado(null);
    setEnviado(null);
  }

  /*
   * «ARRUMAR A DESCRIÇÃO» — 29-10-2026. Corre o mesmo gerador da Vitória sobre
   * o que está no formulário (e sobre o que o cliente já disse no WhatsApp) e
   * PÕE O TEXTO NO CAMPO, sem gravar: a equipa lê e decide. Gravar um pedido
   * já enviado recomeça-o e acaba com as propostas actuais — por isso o botão
   * nunca grava sozinho. O texto de antes fica à mão para o repor.
   */
  const [aArrumar, setAArrumar] = useState(false);
  const [notaDaArrumacao, setNotaDaArrumacao] = useState<{ ok: boolean; texto: string } | null>(null);
  const [textoAntesDeArrumar, setTextoAntesDeArrumar] = useState<string | null>(null);
  /*
   * O QUE A CONVERSA DIZ E O CAMPO NÃO TEM — d84, 22-11-2026. O «Arrumar» já
   * não escreve no texto o estacionamento nem o dia (estão nos campos, que o
   * profissional vê à parte): devolve-os aqui. «Preencher» só muda o campo;
   * grava-se com o «Gravar» de sempre. Uma contradição é só o aviso.
   */
  const [sugestoesDaArrumacao, setSugestoesDaArrumacao] = useState<SugestaoDoCampo[]>([]);

  async function arrumarADescricao() {
    if (!token || aArrumar) return;
    setAArrumar(true);
    setNotaDaArrumacao(null);
    setSugestoesDaArrumacao([]);
    try {
      const res = await fetch("/api/admin/pedidos/arrumar-descricao", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        // d211: o segundo contacto não vai para o arrumar da descrição.
        body: JSON.stringify({ ...f, segundoContactoNome: undefined, segundoContactoTelefone: undefined, files: fotos, pedidoId: idEmEdicao ?? criadoId ?? null }),
      });
      const d = (await res.json().catch(() => ({}))) as {
        texto?: string;
        por?: string;
        motivo?: string;
        igual?: boolean;
        error?: string;
        traduzida?: boolean;
        porTraduzir?: boolean;
        sugestoes?: SugestaoDoCampo[];
        travada?: boolean;
        propostasQueAcabam?: number | null;
      };
      if (!res.ok || typeof d.texto !== "string") {
        setNotaDaArrumacao({ ok: false, texto: d.error ?? "Não foi possível arrumar a descrição." });
        return;
      }
      setSugestoesDaArrumacao(Array.isArray(d.sugestoes) ? d.sugestoes : []);
      /*
       * AS PROPOSTAS QUE O GRAVAR ACABA — d191, 02-12-2026. Quem sabe é a rota,
       * pela regra do recomeço (`oQueORecomecoFaz`, em recomecar-do-zero.ts):
       * o aviso só aparece quando há propostas abertas e o gravar as acaba, e
       * diz quantas. Sem se saber (null), diz-se com cuidado.
       */
      const acabam = d.propostasQueAcabam;
      const avisoDasPropostas =
        acabam == null
          ? idEmEdicao != null
            ? " Se o pedido tiver propostas abertas, ao gravar recomeça e elas acabam."
            : ""
          : acabam === 1
            ? " Ao gravar, o pedido recomeça e a proposta aberta acaba."
            : acabam > 1
              ? ` Ao gravar, o pedido recomeça e as ${acabam} propostas abertas acabam.`
              : "";
      // A tradução (d46): diz-se se veio traduzida, ou se ficou noutra língua.
      const aviso =
        (d.traduzida ? " O que estava noutra língua foi traduzido para português." : "") +
        (d.porTraduzir ? " Atenção: há texto noutra língua que o tradutor não traduziu — traduza-o à mão antes de gravar." : "") +
        avisoDasPropostas;
      /*
       * TRAVADA NÃO É «NÃO RESPONDEU» — d191. O modelo pode ter respondido e a
       * guarda não ter deixado passar (inventou, falou de preços…): diz-se assim.
       */
      const porqueNaoFoiOModelo = d.travada
        ? `A resposta do modelo foi travada pela verificação (${d.motivo ?? "sem motivo"})`
        : `O modelo não respondeu (${d.motivo ?? "sem motivo"})`;
      if (d.por === "modelo") {
        setTextoAntesDeArrumar(f.description);
        muda("description", d.texto);
        setNotaDaArrumacao({ ok: true, texto: `Descrição arrumada no campo — ainda não está gravada. Leia antes de gravar.${aviso}` });
      } else if (d.igual) {
        setNotaDaArrumacao({ ok: false, texto: `${porqueNaoFoiOModelo}. O texto ficou como estava.` });
      } else {
        setTextoAntesDeArrumar(f.description);
        muda("description", d.texto);
        setNotaDaArrumacao({
          ok: false,
          texto: `${porqueNaoFoiOModelo}: ficou a descrição arrumada pelas regras, ainda por gravar.${aviso}`,
        });
      }
    } catch {
      setNotaDaArrumacao({ ok: false, texto: "Erro de rede." });
    } finally {
      setAArrumar(false);
    }
  }

  /** Sobe uma fotografia que já está no formulário, e diz-lhe como correu. */
  async function subirFotografia(chave: string, original: File) {
    const { enviarFicheiro } = await import("@/lib/enviar-ficheiro");
    const { enviarComNovasTentativas } = await import("@/lib/enviar-com-novas-tentativas");
    // Com a sessão do backoffice: os PDF e os vídeos grandes só passam assim (d24),
    // e a rota dá à equipa um limite próprio, por colaborador (d145).
    // Um «Demasiados envios» (429) não fica em «Falhou»: espera, cada vez mais,
    // e tenta outra vez — a fila manda uma fotografia de cada vez (d145).
    const r = await enviarComNovasTentativas(
      () => enviarFicheiro(original, { autorizacao: token ? `Bearer ${token}` : null }),
      {
        aoEsperar: (_tentativa, ms) =>
          setItensDasFotos((v) =>
            v.map((x): FotografiaNoFormulario =>
              x.chave === chave
                ? { ...x, motivo: `Demasiados envios seguidos — nova tentativa daqui a ${Math.round(ms / 1000)} s` }
                : x,
            ),
          ),
      },
    );
    setItensDasFotos((v) =>
      v.map((x): FotografiaNoFormulario => {
        if (x.chave !== chave) return x;
        if (r.ok) {
          if (x.previa) URL.revokeObjectURL(x.previa);
          return { chave, estado: "pronta", nome: r.ficheiro.name, ficheiro: r.ficheiro };
        }
        /*
          O NOME DO FICHEIRO UMA VEZ, e não duas.
          O motivo já vem com o nome lá dentro quando isso ajuda a perceber
          qual dos oito anexos falhou — e o ecrã mostrava
          "reportagem.pdf: reportagem.pdf tem 8 MB...". Junta-se o nome só
          quando o motivo não o traz.
        */
        return { ...x, estado: "falhou", motivo: r.motivo.includes(original.name) ? r.motivo : `${original.name}: ${r.motivo}` };
      }),
    );
  }

  function porNaFila(chave: string, original: File) {
    const vez = filaDasFotos.current.then(() => subirFotografia(chave, original));
    filaDasFotos.current = vez.catch(() => {
      setItensDasFotos((v) =>
        v.map((x): FotografiaNoFormulario =>
          x.chave === chave ? { ...x, estado: "falhou", motivo: `${original.name}: erro de rede` } : x,
        ),
      );
    });
  }

  function escolherFotos(lista: FileList | null) {
    if (!lista || lista.length === 0) return;
    const escolhidas = Array.from(lista);
    // Já, e não no fim do envio: o «+» fica pronto para a escolha seguinte.
    if (seletorDeFotos.current) seletorDeFotos.current.value = "";
    const { entram, ficamDeFora } = quantasCabem(itensRef.current.length, escolhidas.length);
    setAvisoDasFotos(
      ficamDeFora > 0
        ? `Cabem ${MAXIMO_DE_FOTOS_DO_PEDIDO} por pedido: ${ficamDeFora === 1 ? "ficou 1 de fora" : `ficaram ${ficamDeFora} de fora`}.`
        : "",
    );
    const novas: FotografiaNoFormulario[] = escolhidas.slice(0, entram).map((original) => ({
      chave: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      estado: "a-carregar",
      nome: original.name,
      original,
      previa: especieDoAnexo(original.name) === "imagem" ? URL.createObjectURL(original) : undefined,
    }));
    if (novas.length === 0) return;
    setItensDasFotos((v) => [...v, ...novas]);
    for (const n of novas) porNaFila(n.chave, n.original as File);
  }

  function tentarOutraVez(chave: string) {
    const item = itensRef.current.find((x) => x.chave === chave);
    if (!item?.original) return;
    setItensDasFotos((v) =>
      v.map((x): FotografiaNoFormulario => (x.chave === chave ? { ...x, estado: "a-carregar", motivo: undefined } : x)),
    );
    porNaFila(chave, item.original);
  }

  function tirarFotografia(chave: string) {
    setItensDasFotos((v) => {
      const sai = v.find((x) => x.chave === chave);
      if (sai?.previa) URL.revokeObjectURL(sai.previa);
      return v.filter((x) => x.chave !== chave);
    });
  }

  /** Passo 1 — grava, localiza a morada, calcula o preço e avalia o alcance. */
  async function calcular() {
    if (!token) return;
    setAGravar(true);
    setErro("");
    const aGravarEm = idEmEdicao ?? criadoId;
    try {
      /*
        GRAVAR ESPERA PELAS QUE AINDA SOBEM — d37. Sem isto, quem carregava
        em «Calcular» com uma fotografia a meio gravava o pedido sem ela, e o
        profissional recebia-o com menos fotos do que se tinha escolhido.
      */
      if (haFotografiasACarregar(itensRef.current)) {
        setAEsperarFotos(true);
        await filaDasFotos.current;
        setAEsperarFotos(false);
      }
      const fotos = fotografiasProntas(itensRef.current);
      const res = await fetch(
        aGravarEm != null ? `/api/admin/pedidos/${aGravarEm}/editar` : "/api/admin/pedidos/criar",
        {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ ...corpoDoPedido(), files: fotos, ...(recolhaWhatsApp ? { recolhaWhatsApp } : {}) }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível criar.");
        return;
      }
      setResultado(dados);
      if (aGravarEm == null && typeof dados.id === "number") setCriadoId(dados.id);
      /* O ecra que se segue e o do envio, e nao os campos outra vez. */
      setVerCampos(false);
      onCriado();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEsperarFotos(false);
      setAGravar(false);
    }
  }

  /** Passo 2 — só depois de alguém olhar para o que saiu. */
  async function enviar() {
    if (!token || !resultado) return;
    setAEnviar(true);
    setErro("");
    try {
      const res = await fetch("/api/admin/negociacoes/promover", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ pedidoId: resultado.id, valor: resultado.valorDePartida }),
      });
      const dados = await res.json();
      if (!res.ok) {
        setErro(dados.error ?? "Não foi possível enviar.");
        return;
      }
      setEnviado(
        dados.avisados > 0
          ? "Enviado a " + dados.avisados + " profissional(is)."
          : "Não chegou a nenhum — o histórico do pedido diz porquê.",
      );
      onCriado();
    } catch {
      setErro("Erro de rede.");
    } finally {
      setAEnviar(false);
    }
  }

  // Pré-preencher a partir do pedido existente. Corre uma vez.
  useEffect(() => {
    // Numa cópia, o que está no ecrã é da cópia: não se volta a ler o original.
    if (editarId == null || !token || copia) return;
    let vivo = true;
    (async () => {
      try {
        const res = await fetch(`/api/admin/pedidos/${editarId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const d = await res.json();
        const o = d.order;
        if (!vivo || !o) return;
        // d242: o «Veio por» que a equipa escolheu, ou a origem que não se muda.
        try {
          const raw = o.rawOrderJson ? (JSON.parse(o.rawOrderJson) as Record<string, unknown>) : null;
          const fixa = origemQueNaoSeMuda(raw);
          setOrigemFixa(fixa ? { de: fixa, texto: canalDoPedido(o.rawOrderJson) ?? "conhecida" } : null);
          setVeioPor(veioPorDoPedido(raw) ?? "");
        } catch {
          setOrigemFixa(null);
        }
        setAtribuido(
          d.atribuido && Number(d.atribuido.providerId) > 0
            ? { providerId: Number(d.atribuido.providerId), profissional: String(d.atribuido.profissional ?? "") }
            : null,
        );
        // A hora de Lisboa, e não a do computador de quem edita.
        const paraDataLocal = (v: unknown): string => (v ? campoEmLisboa(String(v)) : "");
        /*
         * O CÓDIGO POSTAL QUE VEIO DENTRO DA MORADA — 18-09-2026.
         *
         * "Os dados do cliente, mesmo vindo com o código postal no endereço,
         * ele não vem no campo «Código postal»."
         *
         * As pessoas escrevem a morada toda numa linha. O campo ficava vazio
         * com um placeholder por baixo — 2845-513, que é a morada da CLYON — e
         * quem olhasse de lado lia o placeholder como se fosse o valor do
         * cliente.
         *
         * E não é decoração: é o código postal, com a localidade, que localiza
         * a morada, e são as coordenadas que decidem que profissionais
         * alcançam o trabalho. Um pedido sem ele chega a menos gente.
         *
         * Nunca escreve por cima do que já lá está, e não mexe na morada. Ver
         * `morada-partida.ts`.
         */
        /*
         * TRÊS SÍTIOS, POR ESTA ORDEM: a coluna, o JSON, e a morada.
         *
         * A coluna é a verdade quando existe. A seguir vem o `rawOrderJson` —
         * onde a rota do simulador o deixou enterrado durante meses, por causa
         * de um comentário que dizia que a coluna não existia (ver
         * `codigoPostalGuardado`). Por último tenta-se lê-lo de dentro da
         * morada, que é o caso de quem a escreveu toda numa linha.
         */
        const daMorada = completarComAMorada({
          address: o.address ?? "",
          postalCode: o.postalCode || codigoPostalGuardado(o.rawOrderJson),
          city: o.city ?? "",
        });

        setValorFixo(o.valorFixoClyon != null ? Number(o.valorFixoClyon) : null);
        // Num trabalho antigo (sem taxa) o valor era o que o pro recebia: parte-se
        // do preço ao cliente, se o houver, e não desse número.
        {
          const partida = o.taxaClyon != null ? o.valorFixoClyon : o.precoClienteClyon;
          setValorClyon(partida != null ? Number(partida).toFixed(2).replace(".", ",") : "");
        }
        setTaxaClyon(o.taxaClyon != null ? Number(o.taxaClyon) : null);
        setMotivoTaxaClyon(typeof o.motivoTaxaClyon === "string" ? o.motivoTaxaClyon : "");

        setF({
          serviceType: o.serviceType ?? "",
          contactName: o.contactName ?? "",
          contactPhone: o.contactPhone ?? "",
          segundoContactoNome: o.segundoContactoNome ?? "",
          segundoContactoTelefone: o.segundoContactoTelefone ?? "",
          contactEmail: o.contactEmail ?? "",
          address: o.address ?? "",
          city: daMorada.city,
          postalCode: daMorada.postalCode,
          floor: o.floor ?? "",
          hasElevator: o.hasElevator ?? "",
          parkingDistance: o.parkingDistance ?? "",
          dataDesejada: paraDataLocal(o.dataAgendada),
          urgency: o.urgency ?? "flexivel",
          description: o.description ?? "",
          valor: o.valorDesejadoCliente != null ? String(o.valorDesejadoCliente) : "",
          baseDoPreco: lerBase(o.baseDoPreco),
          precisaFatura: Number(o.precisaFatura) === 1,
          // O que é próprio do serviço vive no rawOrderJson, onde o simulador
          // também o põe — é a mesma forma, para o pedido ser um só.
          ...camposDoServicoGuardados(o.rawOrderJson),
        });
        try {
          const lista = o.filesJson ? JSON.parse(o.filesJson) : [];
          if (Array.isArray(lista)) {
            setItensDasFotos(() =>
              lista
                .filter((ft: { url?: unknown }) => typeof ft?.url === "string")
                .map(
                  (ft: { url: string; name?: string; size?: number; type?: string }): FotografiaNoFormulario => ({
                    chave: ft.url,
                    estado: "pronta",
                    nome: ft.name ?? "foto",
                    ficheiro: { url: ft.url, name: ft.name ?? "foto", size: ft.size ?? 0, type: ft.type },
                  }),
                ),
            );
          }
        } catch {
          /* filesJson estragado — começa sem fotos */
        }
      } catch {
        setErro("Não foi possível carregar o pedido.");
      } finally {
        if (vivo) setACarregarPedido(false);
      }
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editarId, token]);

  function duplicar() {
    if (editarId == null) return;
    if (valorFixo != null && !ofertaDaCopia) {
      setErro("Um Trabalho CLYON duplica-se nos Trabalhos CLYON: é lá que a cópia se oferece a valor fixo.");
      return;
    }
    setCopia({
      de: editarId,
      clyon:
        valorFixo != null ? { valor: valorClyon, taxa: taxaClyon, motivo: motivoTaxaClyon, atribuido } : null,
    });
    setValorFixo(null);
    // d242: a cópia é um pedido novo — a origem do clique não passa; o «Veio por» escolhe-se.
    setOrigemFixa(null);
    // A cópia ainda não é de ninguém: quem o original tinha vai na oferta dela.
    setAtribuido(null);
    setNotaValorClyon(null);
    setCriadoId(null);
    setResultado(null);
    setEnviado(null);
    setErro("");
    setVerCampos(false);
    painel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function fechar() {
    if (onFechar) {
      onFechar();
      return;
    }
    setAberto(false);
    limpar();
  }

  const clyonDaCopia = copia?.clyon ?? null;

  const campo =
    "mt-1 h-9 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 text-xs text-white outline-none focus:border-cyan-600";

  if (!aberto) {
    return (
      <button
        onClick={() => setAberto(true)}
        className="mb-4 flex items-center gap-2 rounded-xl border border-cyan-700 bg-cyan-950/30 px-4 py-2.5 text-sm font-semibold text-cyan-300 transition hover:bg-cyan-900/40"
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        {oferta ? "Novo trabalho CLYON" : "Registar pedido do WhatsApp ou telefone"}
      </button>
    );
  }

  return (
    /*
     * Fundo OPACO, e não o lavado translúcido de antes. Este formulário
     * passou a abrir por cima da mesa de pedidos, e com 10% de opacidade
     * lia-se a mesa através dos campos. A legibilidade não pode depender do
     * que está por trás.
     */
    <div
      ref={painel}
      className="mb-6 rounded-2xl border border-cyan-900/60 bg-slate-950 p-4"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-cyan-300">
            {copia
              ? criadoId != null
                ? `Pedido #${criadoId} — cópia do #${copia.de}`
                : `Pedido novo — cópia do #${copia.de}`
              : editarId != null
              ? `Editar pedido #${editarId}`
              : oferta
                ? "Novo trabalho CLYON"
                : recolhaWhatsApp
                  ? "Criar pedido desta conversa"
                  : "Registar pedido"}
          </h3>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
            {copia && criadoId != null
              ? `Gravado como pedido novo, o #${criadoId}; o #${copia.de} ficou como estava.` +
                (copia.clyon ? " Falta oferecê-lo a valor fixo, aqui em baixo." : "")
              : copia
              ? `Ainda não está gravado, e o #${copia.de} fica como está. Mude o que for preciso — o dia, sobretudo: um que já passou não fica — e carregue em «Calcular preço e alcance» para criar o pedido novo.` +
                (copia.clyon
                  ? ` Depois oferece-se a valor fixo, como um Trabalho CLYON novo, com o valor e a taxa do #${copia.de} já escritos` +
                    (copia.clyon.atribuido
                      ? ` — e, por omissão, fica logo com ${copia.clyon.atribuido.profissional || "o mesmo profissional"}, sem ele ter de aceitar.`
                      : ".")
                  : "")
              : editarId != null && atribuido
              ? `Gravar não volta a enviar este pedido a ninguém: mantém-se com ${atribuido.profissional || "o profissional atribuído"}, que é avisado se o dia ou a morada mudarem.` +
                (valorFixo != null ? " O valor e a taxa gravam-se no botão deles." : "")
              : editarId != null && valorFixo != null
              ? "Trabalho CLYON. Gravar o pedido não o volta a enviar: a oferta continua com quem a recebeu, que passa a ler o que aqui ficar. O valor e a taxa gravam-se no botão deles."
              : editarId != null
              ? "Os campos que os profissionais leem. Gravar recomeça o pedido do zero: as propostas atuais acabam e ele volta a sair a quem for elegível hoje."
              : recolhaWhatsApp
              ? "Com o que o assistente recolheu na conversa. Confira o nome, a morada e a descrição antes de gravar: ao gravar, o cliente recebe a confirmação por WhatsApp e um SIM dele já não cria outro pedido."
              : "Para o que chega por fora do site. Primeiro calcula-se; depois decide se vai aos profissionais ou fica só no backoffice."}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {editarId != null && !copia && !aCarregarPedido && (
            <button
              onClick={duplicar}
              title="Um pedido novo com estes dados — este fica como está"
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-300 hover:bg-slate-800"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Duplicar
            </button>
          )}
          <button
            onClick={fechar}
            className="text-xs font-medium text-slate-500 hover:text-slate-300"
          >
            Fechar
          </button>
        </div>
      </div>

      {resultado?.avisoAoCliente && (
        <p
          className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
            resultado.avisoAoCliente === "enviado"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              : "border-amber-500/40 bg-amber-500/10 text-amber-200"
          }`}
        >
          {resultado.avisoAoCliente === "enviado"
            ? `O cliente recebeu por WhatsApp a confirmação do pedido #${resultado.id}.`
            : `A confirmação do pedido #${resultado.id} não saiu pelo WhatsApp (conversa entregue a uma pessoa, ou fora das 24 horas) — avise-o à mão.`}
        </p>
      )}

      {aCarregarPedido ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-5 w-5 animate-spin text-slate-500" aria-label="A carregar o pedido" />
        </div>
      ) : (
      <>
      {(!resultado || verCampos) && (
      <>
      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-xs text-slate-400">
          Serviço *
          <select
            value={f.serviceType}
            onChange={(e) => muda("serviceType", e.target.value)}
            className={campo}
          >
            <option value="">Escolher…</option>
            {SERVICOS.map(([id, rotulo]) => (
              <option key={id} value={id}>
                {rotulo}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs text-slate-400">
          Nome do cliente *
          <input
            value={f.contactName}
            onChange={(e) => muda("contactName", e.target.value)}
            className={campo}
          />
        </label>

        <label className="text-xs text-slate-400">
          Telefone *
          <input
            value={f.contactPhone}
            onChange={(e) => muda("contactPhone", e.target.value)}
            className={campo}
          />
        </label>

        {/* d242: de onde veio — o que o cliente disse a quem atendeu; conta em «De onde vêm os clientes». */}
        <label className="text-xs text-slate-400">
          Veio por
          {origemFixa ? (
            <span className="mt-1 flex h-9 w-full items-center rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 text-xs text-slate-300">
              {origemFixa.texto}
              {origemFixa.de === "clique" ? " — do clique ou do código, fica" : " — fica"}
            </span>
          ) : (
            <select value={veioPor} onChange={(e) => setVeioPor(e.target.value)} className={campo}>
              <option value="">Perguntar ao cliente…</option>
              {Object.entries(OPCOES_VEIO_POR).map(([id, rotulo]) => (
                <option key={id} value={id}>
                  {rotulo}
                </option>
              ))}
            </select>
          )}
        </label>

        {/* d211: o segundo contacto — opcional; só um dos dois não grava. Nunca recebe mensagens automáticas. */}
        <label className="text-xs text-slate-400">
          Segundo contacto — nome
          <input
            value={f.segundoContactoNome}
            onChange={(e) => muda("segundoContactoNome", e.target.value)}
            placeholder="Opcional — outra pessoa a contactar no dia"
            className={campo}
          />
        </label>

        <label className="text-xs text-slate-400">
          Segundo contacto — telefone
          <input
            value={f.segundoContactoTelefone}
            onChange={(e) => muda("segundoContactoTelefone", e.target.value)}
            placeholder="Opcional"
            className={campo}
          />
        </label>

        <label className="text-xs text-slate-400 sm:col-span-2">
          {doisEnderecos ? "Morada de origem — donde sai *" : "Morada *"}
          <input
            value={f.address}
            onChange={(e) => muda("address", e.target.value)}
            /*
              AO SAIR DO CAMPO, ARRUMA O QUE VEIO COLADO.
              Quem cola uma morada inteira — e é o que se faz quando ela chega
              por WhatsApp — deixava o código postal e a localidade por
              preencher. Aqui apanha-se, sem apagar nada do que ele escreveu e
              sem tocar no que já estivesse nos outros dois campos.
            */
            onBlur={() =>
              setF((a) => ({
                ...a,
                ...completarComAMorada({
                  address: a.address,
                  postalCode: a.postalCode,
                  city: a.city,
                }),
              }))
            }
            placeholder="Rua e número — ex.: Rua das Andorinhas Pretas 29"
            className={campo}
          />
          <span className="mt-0.5 block text-[10px] text-slate-500">
            Só a rua e o número. O código postal e a localidade têm campo
            próprio — os três juntos é que localizam a morada, e são as
            coordenadas que decidem que profissionais alcançam o trabalho.
          </span>
        </label>

        <label className="text-xs text-slate-400">
          Código postal
          <input
            value={f.postalCode}
            onChange={(e) => muda("postalCode", e.target.value)}
            placeholder="2845-513"
            className={campo}
          />
        </label>

        <label className="text-xs text-slate-400">
          Localidade
          <input
            value={f.city}
            onChange={(e) => muda("city", e.target.value)}
            className={campo}
          />
        </label>

        <label className="text-xs text-slate-400">
          Email do cliente
          <input
            type="email"
            value={f.contactEmail}
            onChange={(e) => muda("contactEmail", e.target.value)}
            placeholder="opcional"
            className={campo}
          />
        </label>

        {/*
          RÉS-DO-CHÃO NUMA CAIXA — 17-10-2026. Marcada, escreve «rés-do-chão»
          no andar e a pergunta do elevador desaparece: num rés-do-chão não há
          elevador a perguntar. Ver `res-do-chao.ts`.
        */}
        <div className="text-xs text-slate-400">
          <label>
            {doisEnderecos ? "Andar na origem" : "Andar"}
            <input
              value={f.floor}
              onChange={(e) => muda("floor", e.target.value)}
              placeholder="2º, 3º Esq.…"
              className={campo}
            />
          </label>
          <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-300">
            <input
              type="checkbox"
              checked={eResDoChao(f.floor)}
              onChange={(e) => {
                muda("floor", e.target.checked ? RES_DO_CHAO : "");
                if (e.target.checked) muda("hasElevator", "");
              }}
              className="h-3.5 w-3.5"
            />
            Rés-do-chão
          </label>
          {/* A LOJA, AO NÍVEL DA RUA (d141): conta como o rés-do-chão no preço, sem elevador. */}
          <label className="mt-1.5 ml-3 inline-flex items-center gap-1.5 text-[11px] text-slate-300">
            <input
              type="checkbox"
              checked={eLoja(f.floor)}
              onChange={(e) => {
                muda("floor", e.target.checked ? LOJA : "");
                if (e.target.checked) muda("hasElevator", "");
              }}
              className="h-3.5 w-3.5"
            />
            {LOJA_POR_EXTENSO}
          </label>
        </div>

        {/*
          As perguntas que quem liga responde sem dar por isso — e que até aqui
          iam parar à descrição, em texto corrido, invisíveis para o motor de
          preços. "Segundo andar sem elevador" escrito à mão não mudava um
          cêntimo na estimativa; nestes campos muda.

          Os valores são o vocabulário do simulador ("yes"/"small"/"no",
          "difficult") porque é esse que o motor de preços lê. Etiquetas novas
          com valores novos dariam campos preenchidos e preços iguais.
        */}
        {!eAoNivelDaRua(f.floor) && (
          <label className="text-xs text-slate-400">
            {doisEnderecos ? "Elevador na origem" : "Elevador"}
            <select
              value={f.hasElevator}
              onChange={(e) => muda("hasElevator", e.target.value)}
              className={campo}
            >
              <option value="">não perguntei</option>
              <option value="yes">Com elevador</option>
              <option value="small">Elevador pequeno</option>
              <option value="no">Sem elevador</option>
            </select>
          </label>
        )}

        <label className="text-xs text-slate-400">
          {doisEnderecos ? "Estacionar à porta, na origem?" : "Dá para estacionar à porta?"}
          <select
            value={f.parkingDistance}
            onChange={(e) => muda("parkingDistance", e.target.value)}
            className={campo}
          >
            <option value="">não perguntei</option>
            <OpcoesDeEstacionamento />
          </select>
        </label>

        {/*
          A SEGUNDA PONTA DA MUDANÇA.

          Uma mudança tem duas moradas e o preço depende das duas: sete horas
          de base, mais uma por cada ponta sem elevador acima do 2.º andar,
          mais meia hora se o percurso passar dos 30 km. Sem a segunda morada,
          o motor calculava sempre as mesmas sete horas — o mesmo preço para
          uma mudança para o prédio ao lado e para uma para o Porto.

          A morada de ORIGEM continua a ser a morada do pedido: é dela que sai
          a distância que decide que profissionais alcançam o trabalho. O
          destino é informação do trabalho, não do alcance.
        */}
        {doisEnderecos && (
          <>
            <label className="text-xs text-slate-400 sm:col-span-2">
              Morada de destino — para onde vai *
              <input
                value={f.moradaDestino}
                onChange={(e) => muda("moradaDestino", e.target.value)}
                placeholder="Rua e número — ex.: Avenida da República 12"
                className={campo}
              />
              <span className="mt-0.5 block text-[10px] text-slate-500">
                O percurso origem→destino entra na conta das horas e do
                combustível. Sem ele, a mudança fica com o preço mínimo.
              </span>
            </label>

            <label className="text-xs text-slate-400">
              Código postal do destino
              <input
                value={f.codigoPostalDestino}
                onChange={(e) => muda("codigoPostalDestino", e.target.value)}
                placeholder="1050-191"
                className={campo}
              />
            </label>

            <label className="text-xs text-slate-400">
              Localidade do destino
              <input
                value={f.localidadeDestino}
                onChange={(e) => muda("localidadeDestino", e.target.value)}
                className={campo}
              />
            </label>

            <div className="text-xs text-slate-400">
              <label>
                Andar no destino
                <input
                  value={f.andarDestino}
                  onChange={(e) => muda("andarDestino", e.target.value)}
                  placeholder="2º, 3º Esq.…"
                  className={campo}
                />
              </label>
              <label className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={eResDoChao(f.andarDestino)}
                  onChange={(e) => {
                    muda("andarDestino", e.target.checked ? RES_DO_CHAO : "");
                    if (e.target.checked) muda("elevadorDestino", "");
                  }}
                  className="h-3.5 w-3.5"
                />
                Rés-do-chão
              </label>
              <label className="mt-1.5 ml-3 inline-flex items-center gap-1.5 text-[11px] text-slate-300">
                <input
                  type="checkbox"
                  checked={eLoja(f.andarDestino)}
                  onChange={(e) => {
                    muda("andarDestino", e.target.checked ? LOJA : "");
                    if (e.target.checked) muda("elevadorDestino", "");
                  }}
                  className="h-3.5 w-3.5"
                />
                {LOJA_POR_EXTENSO}
              </label>
            </div>

            {!eAoNivelDaRua(f.andarDestino) && (
              <label className="text-xs text-slate-400">
                Elevador no destino
                <select
                  value={f.elevadorDestino}
                  onChange={(e) => muda("elevadorDestino", e.target.value)}
                  className={campo}
                >
                  <option value="">não perguntei</option>
                  <option value="yes">Com elevador</option>
                  <option value="small">Elevador pequeno</option>
                  <option value="no">Sem elevador</option>
                </select>
              </label>
            )}

            <label className="text-xs text-slate-400">
              Estacionar à porta, no destino?
              <select
                value={f.estacionamentoDestino}
                onChange={(e) => muda("estacionamentoDestino", e.target.value)}
                className={campo}
              >
                <option value="">não perguntei</option>
                <OpcoesDeEstacionamento />
              </select>
            </label>

            <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-3">
              {/* Meia hora por ponta, na conta. Escrito na descrição não valia nada. */}
              <label className="flex items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  checked={f.acessoDificilOrigem}
                  onChange={(e) => muda("acessoDificilOrigem", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                />
                Acesso difícil ou desmontagem na origem
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  checked={f.acessoDificilDestino}
                  onChange={(e) => muda("acessoDificilDestino", e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                />
                Acesso difícil ou montagem no destino
              </label>
            </div>
          </>
        )}

        {/*
          O ENTULHO CONTA-SE POR SACOS.

          O motor pede a quantidade — sem ela, devolve "falta a quantidade de
          sacos de entulho" e ninguém o ouvia, porque o formulário não tinha
          onde a escrever. E um saco no chão dá mais 30% de trabalho do que um
          já ensacado: é a diferença entre carregar e ensacar primeiro.
        */}
        {pedeSacos && (
          <>
            <label className="text-xs text-slate-400">
              Como está o entulho?
              <select
                value={f.entulhoEstado}
                onChange={(e) => muda("entulhoEstado", e.target.value)}
                className={campo}
              >
                <option value="">não perguntei</option>
                {ESTADOS_DO_ENTULHO.map(([id, rotulo]) => (
                  <option key={id} value={id}>
                    {rotulo}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs text-slate-400">
              Quantos sacos?
              <input
                value={f.entulhoQuantidade}
                onChange={(e) => muda("entulhoQuantidade", e.target.value)}
                placeholder="ex.: 30"
                inputMode="numeric"
                className={campo}
              />
              <span className="mt-0.5 block text-[10px] text-slate-500">
                Sacos de obra de {PESO_DO_SACO} — é assim que se recolhe, e não
                há outra forma. Sem número, o motor não sabe se é uma mala de escombros ou
                uma obra inteira. Big bags podem escrever-se assim («22 big bags»): cada um
                conta como {SACOS_POR_BIG_BAG} sacos. Contentor não fazemos.
              </span>
            </label>
          </>
        )}

        {/*
          QUANDO, MESMO SEM DIA — 10-10-2026. *«Para Data e hora desejada vamos
          colocar mais opções, ex.: essa semana ou na próxima.»* O campo só
          aceitava um dia e uma hora, e quem diz «para a semana» não tem
          nenhum dos dois. Os atalhos gravam a urgência (o mesmo vocabulário
          do simulador; «Próxima semana» é nova e não tem taxa, como «Esta
          semana»); o dia certo continua no campo. Um apaga o outro.
        */}
        <div className="text-xs text-slate-400">
          Data e hora desejada
          <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Quando, sem dia marcado">
            {QUANDO_SEM_DIA.map((o) => {
              const activo =
                !f.dataDesejada && (f.urgency === o.id || (o.id === "flexible" && (f.urgency === "flexivel" || !f.urgency)));
              return (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => {
                    muda("urgency", o.id);
                    muda("dataDesejada", "");
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                    activo
                      ? "border-cyan-500 bg-cyan-500/15 text-cyan-200"
                      : "border-slate-700 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  {o.rotulo}
                </button>
              );
            })}
          </div>
          {focarNoDia && (
            <span className="mt-1 block rounded-lg border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-200">
              O dia do pedido já passou — marque o dia novo combinado com o cliente.
            </span>
          )}
          <input
            ref={campoDoDia}
            type="datetime-local"
            value={f.dataDesejada}
            onChange={(e) => {
              muda("dataDesejada", e.target.value);
              // Com dia marcado, a urgência sai do dia (a rota faz a conta).
              if (e.target.value) muda("urgency", "flexivel");
            }}
            aria-label="Dia e hora certos"
            className={campo}
          />
          <span className="mt-0.5 block text-[10px] text-slate-500">
            Sem dia certo, escolha um atalho. Se a pessoa disse "quinta de manhã", marque quinta às
            9h. Fica no pedido e acerta a urgência do preço.
          </span>
        </div>

        {/*
          O VALOR, E O QUE ELE MEDE — juntos, e não em campos distantes.

          "Temos de ter aqui a opção de colocar valor por carga ou valor total."

          Um número sozinho não diz o que mede. Numa recolha de entulho «150 €»
          tanto pode ser o trabalho inteiro como cada viagem ao aterro, e a
          diferença entre as duas leituras são três cargas — 300 € que ninguém
          combinou. É a discussão mais cara que isto pode ter, porque só
          aparece no fim, com o trabalho já feito.

          Os dois botões estão colados ao campo de propósito: quem escreve o
          número tem de ver, no mesmo gesto, o que está a dizer com ele.

          Num Trabalho CLYON é o valor fixo, e esse não se muda a editar: foi
          sobre ele que os profissionais disseram «aceito». Fica à vista, só
          para ler.
        */}
        {/*
          PESSOAS NA EQUIPA — d209 (04-12-2026). Só numa mudança. Escolher mete o
          valor por hora dessa equipa (58/65/72… € + IVA) e o mínimo por baixo;
          grava-se no pedido para os parceiros a verem e para a folha final.
        */}
        {doisEnderecos && (
          <label className="text-xs text-slate-400">
            Pessoas na equipa
            <select
              value={f.pessoasNaEquipa}
              onChange={(e) => muda("pessoasNaEquipa", e.target.value)}
              className={campo}
            >
              <option value="">Pela tipologia: {pessoasComOPrecoEmTexto(pessoasPorOmissaoDoPedido(f.description))}</option>
              {PESSOAS_DA_FOLHA.map((n) => (
                <option key={n} value={String(n)}>
                  {pessoasComOPrecoEmTexto(n)}
                </option>
              ))}
            </select>
            <span className="mt-0.5 block text-[10px] text-slate-500">
              Os parceiros vêem a equipa no pedido. Mais de 3 pessoas só com o acordo do cliente.
            </span>
          </label>
        )}
        {valorFixo != null ? (
          <div className="rounded-xl border border-cyan-900/60 bg-slate-950/60 p-3 text-xs text-slate-400 sm:col-span-2">
            <ValorETaxaDoTrabalho
              valor={valorClyon}
              taxa={taxaClyon}
              onValor={setValorClyon}
              onTaxa={setTaxaClyon}
              // Total, por carga ou por hora — grava-se com o valor e a taxa (22-10-2026).
              base={lerBase(f.baseDoPreco)}
              onBase={(b) => muda("baseDoPreco", b)}
              horasPrevistas={horasPrevistasDoPedido({ serviceType: f.serviceType, description: f.description })}
              motivo={motivoTaxaClyon}
              onMotivo={setMotivoTaxaClyon}
            />
            <span className="mt-2 block text-[10px] leading-relaxed text-slate-500">
              {taxaClyon == null
                ? `Trabalho antigo: ${valorFixo.toFixed(2).replace(".", ",")} € era o que o pro recebia. Ao gravar com uma taxa, o valor passa a ser o preço ao cliente. `
                : ""}
              {atribuido
                ? mensagemDeValorComAtribuido(atribuido.profissional)
                : "Quem já o tinha aceite volta a ter de aceitar o valor novo, e é avisado por WhatsApp."}
            </span>
            <button
              type="button"
              onClick={async () => {
                if (!token || idEmEdicao == null || taxaClyon == null) return;
                // Com alguém atribuído, diz-se antes que fica com ele (11-11-2026, o #505).
                if (
                  atribuido &&
                  !window.confirm(`Mudar o valor do #${idEmEdicao}?\n\n${mensagemDeValorComAtribuido(atribuido.profissional)}`)
                )
                  return;
                setAGravarValorClyon(true);
                setNotaValorClyon(null);
                try {
                  const res = await fetch("/api/admin/trabalhos-clyon", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
                    body: JSON.stringify({
                      pedidoId: idEmEdicao,
                      accao: "valor",
                      valor: valorClyon,
                      taxa: taxaClyon,
                      base: lerBase(f.baseDoPreco),
                      motivoTaxa: motivoTaxaClyon,
                    }),
                  });
                  const dados = await res.json().catch(() => ({}));
                  setNotaValorClyon(
                    res.ok
                      ? { ok: true, texto: dados.feito ?? "Valor e taxa guardados." }
                      : { ok: false, texto: dados.error ?? "Não foi possível guardar o valor." },
                  );
                } catch {
                  setNotaValorClyon({ ok: false, texto: "Erro de rede." });
                } finally {
                  setAGravarValorClyon(false);
                }
              }}
              disabled={
                aGravarValorClyon ||
                taxaClyon == null ||
                valorClyon.trim() === "" ||
                // Abaixo do escalão sem motivo não se grava (25-10-2026, d18).
                faltaOMotivoDaTaxa(valorClyon, taxaClyon, motivoTaxaClyon)
              }
              className="mt-2 rounded-lg bg-acao px-3 py-1.5 text-xs font-semibold text-white hover:bg-acao-hover disabled:opacity-40"
            >
              {aGravarValorClyon ? "A guardar…" : "Guardar valor e taxa"}
            </button>
            {notaValorClyon && (
              <p className={`mt-1.5 text-[11px] ${notaValorClyon.ok ? "text-emerald-300" : "text-red-300"}`}>
                {notaValorClyon.texto}
              </p>
            )}
          </div>
        ) : (
        <label className="text-xs text-slate-400">
          {/*
            O RÓTULO DIZ O QUE O NÚMERO MEDE — 31-10-2026 (o #536: «Por hora»
            com 270 escrito como total). Ver valor-por-base.ts.
          */}
          {rotuloDoValorPorBase(lerBase(f.baseDoPreco))}
          <input
            value={f.valor}
            onChange={(e) => muda("valor", e.target.value)}
            placeholder={
              f.baseDoPreco === "hora"
                ? doisEnderecos || horaDePartida == null
                  ? `vazio = ${horaDaEquipa(pessoasDaEquipa).toFixed(2).replace(".", ",")} €/h (${pessoasDaEquipa} pessoas, ${precoPorHora(pessoasDaEquipa)} € + IVA ao cliente)`
                  : `vazio = ${horaDePartida.toFixed(2).replace(".", ",")} €/h (${precoPorHora(3)} € + IVA ao cliente)`
                : "vazio = usa a estimativa"
            }
            inputMode="decimal"
            className={campo}
          />
          <BotoesDaBase
            compacto
            base={lerBase(f.baseDoPreco)}
            valor={f.valor}
            horasPrevistas={horasPrevistasDoPedido({ serviceType: f.serviceType, description: f.description })}
            onBase={(b) => muda("baseDoPreco", b)}
            onValor={(v) => muda("valor", v)}
          />
          <span className="mt-1 block text-[10px] leading-relaxed text-slate-500">
            {avisoDaBase(lerBase(f.baseDoPreco)) ??
              "É o trabalho todo. O profissional e o cliente vêem esta escolha."}
          </span>
        </label>
        )}

        <label className="text-xs text-slate-400 sm:col-span-2 lg:col-span-3">
          Descrição
          {/*
            Chamava-se "O que é preciso fazer". Era uma pergunta ao pé de
            catorze rótulos que são nomes — Morada, Localidade, Andar — e a
            forma diferente não dizia nada de diferente. É a descrição do
            pedido, que é como ela se chama em todos os outros sítios do site:
            no que o profissional lê, no que o cliente vê, na base de dados.
          */}
          <CaixaDeTextoQueCresce
            value={f.description}
            onChange={(e) => muda("description", e.target.value)}
            placeholder="O que a pessoa disse ao telefone — quanto mais detalhe, melhor o preço."
            className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white outline-none focus:border-cyan-600"
          />
        </label>

        {/*
          ARRUMAR A DESCRIÇÃO — 29-10-2026. Fora do <label> de propósito: um
          botão dentro dele passava o clique para a caixa de texto.
        */}
        <div className="-mt-1.5 flex flex-wrap items-center gap-2 sm:col-span-2 lg:col-span-3">
          <button
            type="button"
            onClick={arrumarADescricao}
            disabled={aArrumar || (!f.description.trim() && !f.serviceType)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-300 transition hover:border-cyan-600 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {aArrumar && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {aArrumar ? "A arrumar…" : "Arrumar a descrição"}
          </button>
          {textoAntesDeArrumar != null && !aArrumar && (
            <button
              type="button"
              onClick={() => {
                muda("description", textoAntesDeArrumar);
                setTextoAntesDeArrumar(null);
                setNotaDaArrumacao(null);
                setSugestoesDaArrumacao([]);
              }}
              className="text-[11px] font-semibold text-slate-400 underline-offset-2 hover:text-slate-200 hover:underline"
            >
              Repor o texto anterior
            </button>
          )}
          {notaDaArrumacao && (
            <span className={`w-full text-[11px] leading-relaxed ${notaDaArrumacao.ok ? "text-cyan-300" : "text-amber-300"}`}>
              {notaDaArrumacao.texto}
            </span>
          )}
          {sugestoesDaArrumacao.length > 0 && !aArrumar && (
            <ul className="w-full space-y-1 text-[11px] leading-relaxed" aria-label="O que a conversa diz">
              {sugestoesDaArrumacao.map((s, i) => (
                <li key={`${s.campo}-${i}`} className={s.tipo === "contradiz" ? "text-amber-300" : "text-slate-300"}>
                  {s.texto}
                  {s.tipo === "preencher" && s.valor && (
                    <>
                      {" — "}
                      <button
                        type="button"
                        onClick={() => {
                          muda(s.campo, s.valor ?? "");
                          // Com dia marcado, a urgência sai do dia (como no campo da data).
                          if (s.campo === "dataDesejada") muda("urgency", "flexivel");
                          setSugestoesDaArrumacao((l) => l.filter((x) => x !== s));
                        }}
                        className="font-semibold text-cyan-300 underline-offset-2 hover:underline"
                      >
                        Preencher
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="sm:col-span-2 lg:col-span-3">
          <p className="text-xs text-slate-400">
            Fotografias{" "}
            <span className="text-slate-500">
              · {itensDasFotos.length} de {MAXIMO_DE_FOTOS_DO_PEDIDO}
            </span>
          </p>
          <div className="mt-1 flex flex-wrap items-start gap-2">
            {itensDasFotos.map((ft, idx) => {
              const ondeNoVisor = ft.ficheiro ? fotos.findIndex((x) => x.url === ft.ficheiro?.url) : -1;
              return (
                <div key={ft.chave} className="flex w-16 flex-col items-center gap-1">
                  <div className="relative h-16 w-16">
                    {ft.estado === "pronta" && ft.ficheiro ? (
                      /*
                        Fotografia, vídeo ou PDF — a miniatura sabe qual é, e
                        tocar-lhe abre-a em grande (d37). O ✕ é outro botão, no
                        canto e por cima: um toque na fotografia nunca a tira.
                      */
                      <Miniatura
                        url={ft.ficheiro.url}
                        nome={ft.ficheiro.name}
                        className="h-16 w-16"
                        tamanho="64px"
                        onAbrir={() => setFotoAberta(ondeNoVisor)}
                      />
                    ) : (
                      <div
                        className={`relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border ${
                          ft.estado === "falhou" ? "border-red-700 bg-red-950/40" : "border-slate-700 bg-slate-800/60"
                        }`}
                        title={ft.motivo ?? ft.nome}
                      >
                        {ft.previa && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={ft.previa} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
                        )}
                        {ft.estado === "a-carregar" ? (
                          <Loader2 className="relative h-5 w-5 animate-spin text-white" aria-label={`A carregar ${ft.nome}`} />
                        ) : (
                          <span className="relative text-[10px] font-semibold text-red-300">Falhou</span>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => tirarFotografia(ft.chave)}
                      aria-label={`Tirar a fotografia ${idx + 1}`}
                      className="absolute -right-2 -top-2 z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-2 border-slate-900 bg-red-700 text-xs font-bold text-white"
                    >
                      ×
                    </button>
                  </div>
                  {ft.estado === "a-carregar" && ft.motivo && (
                    <span className="text-[10px] leading-tight text-slate-400">À espera…</span>
                  )}
                  {ft.estado === "falhou" && (
                    <button
                      type="button"
                      onClick={() => tentarOutraVez(ft.chave)}
                      className="flex items-center gap-0.5 text-[10px] font-medium leading-tight text-cyan-300 hover:text-cyan-200"
                    >
                      <RotateCw className="h-3 w-3" aria-hidden="true" />
                      Tentar outra vez
                    </button>
                  )}
                </div>
              );
            })}
            {/*
              O «+» FICA SEMPRE — d37. Já não vira rodinha enquanto outras
              sobem: escolher mais junta-as à fila. Só pára no máximo, e di-lo.
            */}
            <label
              aria-disabled={cheioDeFotos}
              title={cheioDeFotos ? `Máximo de ${MAXIMO_DE_FOTOS_DO_PEDIDO} por pedido` : "Juntar fotografias"}
              className={`flex h-16 w-16 items-center justify-center rounded-lg border border-dashed text-2xl ${
                cheioDeFotos
                  ? "cursor-not-allowed border-slate-700 text-slate-700"
                  : "cursor-pointer border-slate-600 text-slate-500 hover:border-cyan-600 hover:text-cyan-400"
              }`}
            >
              +
              <input
                ref={seletorDeFotos}
                type="file"
                accept="image/*,video/*,application/pdf"
                multiple
                disabled={cheioDeFotos}
                className="hidden"
                onChange={(e) => escolherFotos(e.target.files)}
              />
            </label>
          </div>
          {itensDasFotos.some((x) => x.estado === "falhou") && (
            <ul className="mt-1 space-y-0.5 text-[10px] text-red-300">
              {itensDasFotos
                .filter((x) => x.estado === "falhou")
                .map((x) => (
                  <li key={x.chave}>{x.motivo ?? `${x.nome}: não subiu`} — não segue no pedido.</li>
                ))}
            </ul>
          )}
          {avisoDasFotos && <p className="mt-1 text-[10px] text-amber-300">{avisoDasFotos}</p>}
          {fotoAberta != null && fotoAberta >= 0 && fotos.length > 0 && (
            <VisorDeFotos
              fotos={fotos.map((x) => x.url)}
              nomes={fotos.map((x) => x.name)}
              indiceInicial={Math.min(fotoAberta, fotos.length - 1)}
              onFechar={() => setFotoAberta(null)}
            />
          )}
          <p className="mt-1 text-[10px] text-slate-500">
            Até {MAXIMO_DE_FOTOS_DO_PEDIDO} por pedido, várias de uma vez. As que o cliente mandar por WhatsApp. Seguem no pedido — sem elas o
            profissional propõe às cegas.
          </p>
        </div>
      </div>

      <label className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
        <input
          type="checkbox"
          checked={f.precisaFatura}
          onChange={(e) => muda("precisaFatura", e.target.checked)}
          className="h-4 w-4 rounded border-slate-600 bg-slate-900"
        />
        O cliente precisa de fatura
        <span className="text-[10px] text-slate-500">
          (só lhe propomos quem a possa passar)
        </span>
      </label>
      </>
      )}

      {erro && (
        <p className="mt-3 rounded-lg border border-red-900 bg-red-950/40 px-3 py-2 text-xs text-red-300">
          {erro}
        </p>
      )}

      {(!resultado || verCampos) && (
        <button
          onClick={calcular}
          disabled={aGravar}
          className="mt-4 flex items-center gap-2 rounded-xl bg-acao px-4 py-2.5 text-sm font-bold text-white transition hover:bg-acao-hover disabled:opacity-50"
        >
          {aGravar && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {aEsperarFotos ? "À espera das fotografias…" : aGravar ? "A calcular…" : "Calcular preço e alcance"}
        </button>
      )}

      {resultado && (
        <Resumo
          r={resultado}
          base={lerBase(f.baseDoPreco)}
          enviado={enviado}
          onEditar={onEditar}
          aEnviar={aEnviar}
          emEdicao={idEmEdicao != null}
          copiaDe={copia?.de ?? null}
          podeEnviar={podeEnviarAoGravar}
          camposAVista={verCampos}
          onVerCampos={() => setVerCampos((v) => !v)}
          onEnviar={enviar}
          // A cópia fica gravada; «Deixar só no backoffice» fecha, e não volta ao original.
          onNovo={copia ? fechar : limpar}
          oferta={clyonDaCopia && ofertaDaCopia ? (o) => ofertaDaCopia(o, clyonDaCopia) : oferta}
          escolherValorFixo={escolherValorFixo}
          servico={f.serviceType}
          telefone={f.contactPhone}
        />
      )}
      </>
      )}
    </div>
  );
}

/**
 * O que saiu do motor de preços, e a quem chegaria.
 *
 * É este ecrã que faltava. Sem ele, a decisão de enviar era tomada às cegas:
 * carregava-se num botão e só o histórico do pedido, mais tarde, dizia se
 * tinha chegado a alguém.
 */
function Resumo({
  r,
  base,
  enviado,
  onEditar,
  aEnviar,
  emEdicao = false,
  copiaDe = null,
  podeEnviar = false,
  camposAVista = false,
  onVerCampos,
  onEnviar,
  onNovo,
  oferta,
  escolherValorFixo,
  servico = "",
  telefone = null,
}: {
  r: Resultado;
  /** O que o valor MEDE — o trabalho todo, ou cada carga. */
  base: BaseDoPreco;
  enviado: string | null;
  onEditar?: (id: number) => void;
  aEnviar: boolean;
  emEdicao?: boolean;
  /** O pedido de que este é cópia («Duplicar», 16-10-2026). */
  copiaDe?: number | null;
  podeEnviar?: boolean;
  /** Os campos estao abertos por baixo deste resumo? */
  camposAVista?: boolean;
  /** Abrir ou fechar os campos, sem deitar fora o que ja se calculou. */
  onVerCampos?: () => void;
  onEnviar: () => void;
  onNovo: () => void;
  /** Os Trabalhos CLYON: em vez do envio normal, a oferta a valor fixo. */
  oferta?: (r: { id: number; alcance: Alcance | null; valorDePartida: number | null; base: BaseDoPreco }) => ReactNode;
  /** A Mesa: «Valor fixo» ao lado da negociação — ver `RegistarPedido`. */
  escolherValorFixo?: (r: { id: number; alcance: Alcance | null; valorDePartida: number | null; base: BaseDoPreco }) => ReactNode;
  /** d157: o serviço do pedido — numa mudança, o 3.º caminho, «Lista de parceiros». */
  servico?: string;
  telefone?: string | null;
}) {
  const alcance = r.alcance;
  /** A oferta a valor fixo aberta por baixo da escolha. */
  const [aOferecer, setAOferecer] = useState(false);
  const quantos = alcance?.elegiveis.length ?? 0;

  const porque = Object.entries(alcance?.motivos ?? {})
    .filter(([, n]) => Number(n) > 0)
    .map(([m, n]) => `${n} ${MOTIVOS[m] ?? m}`)
    .join(", ");

  return (
    <div className="mt-4 rounded-xl border border-emerald-800/70 bg-emerald-950/25 p-4">
      {/*
        Verde, e a dizer que ficou gravado.
        
        Este cabeçalho era cinzento e dizia só "Pedido #206 criado" — a mesma
        cor do resto do painel, sem nada que separasse "correu bem" de "está
        aqui uma informação". Depois de carregar num botão, a primeira coisa a
        saber é se resultou; o preço e o alcance vêm a seguir.
      */}
      <p className="flex items-center gap-2 text-sm font-bold text-emerald-300">
        <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
        {emEdicao ? `Pedido #${r.id} atualizado` : `Pedido #${r.id} criado e gravado`}
      </p>
      <p className="mt-0.5 text-xs text-emerald-400/70">
        {emEdicao
          ? r.mudancas
            ? `Mudou ${r.mudancas}.`
            : "Nada mudou do que os profissionais leem."
          : copiaDe != null
            ? `É a cópia do #${copiaDe}, que fica como estava. Ainda não foi enviado a ninguém.`
            : "Já aparece na lista aqui em baixo. Ainda não foi enviado a ninguém."}
      </p>

      {/*
        O QUE FALTA PARA O PREÇO SER UM PREÇO.

        Uma mudança sem morada de destino sai sempre pelo mínimo — 210 € —
        porque o motor não tem percurso nenhum para contar. Um entulho sem
        número de sacos também. O motor sabe disto e diz; até aqui não havia
        quem o repetisse, e o número aparecia como se fosse uma conta feita.
      */}
      {r.faltaParaOPreco && r.faltaParaOPreco.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/[0.07] px-3 py-2 text-xs text-amber-200">
          <p className="font-semibold">Este preço é um piso, não uma conta.</p>
          <p className="mt-0.5 text-amber-200/75">
            Falta {r.faltaParaOPreco.join(", ")}. Sem isso o motor calcula pelo
            mínimo do serviço — vale como ponto de partida, não como estimativa.
          </p>
        </div>
      )}

      {/*
        O QUE ACONTECEU AO PEDIDO A SEGUIR À GRAVAÇÃO.

        Gravar uma alteração recomeça o pedido do zero e volta a enviá-lo. É
        destrutivo — as propostas anteriores acabam — e portanto tem de se ver
        aqui, no mesmo ecrã e no mesmo segundo, e não descobrir-se depois ao
        reparar que os números mudaram.
      */}
      {r.recomeco && (
        <div
          className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
            r.recomeco.recomecou || r.recomeco.porque === "trabalho_clyon"
              ? "border-cyan-500/30 bg-cyan-500/[0.07] text-cyan-200"
              : "border-amber-500/30 bg-amber-500/[0.07] text-amber-200"
          }`}
        >
          {r.recomeco.recomecou ? (
            <>
              <p className="font-semibold">O pedido voltou a circular como novo.</p>
              <p className="mt-0.5 text-cyan-200/75">
                {r.recomeco.encerradas}{" "}
                {r.recomeco.encerradas === 1
                  ? "negociação anterior acabou"
                  : "negociações anteriores acabaram"}{" "}
                — as propostas já feitas deixaram de contar. Chegou a{" "}
                {r.recomeco.receberam} de {r.recomeco.candidatos} profissionais ativos
                {r.recomeco.avisados < r.recomeco.receberam
                  ? `, mas ${r.recomeco.receberam - r.recomeco.avisados} não recebeu o email de aviso`
                  : ""}
                .
              </p>
            </>
          ) : r.recomeco.porque === "trabalho_fechado" ? (
            <>
              <p className="font-semibold">
                A alteração ficou gravada, mas o pedido NÃO voltou a circular.
              </p>
              <p className="mt-0.5 text-amber-200/75">
                O trabalho já está fechado com {r.recomeco.detalhe}. Recomeçar apagaria esse
                compromisso — do outro lado há alguém que contou com o trabalho. Se for mesmo
                para refazer, desista dessa negociação primeiro.
              </p>
            </>
          ) : r.recomeco.porque === "trabalho_clyon" ? (
            <p>
              A alteração ficou gravada. É um Trabalho CLYON: a oferta continua como estava, com o
              mesmo valor fixo, e quem a recebeu já lê a informação nova.
            </p>
          ) : r.recomeco.porque === "sem_valor" ? (
            <p>
              A alteração ficou gravada. Sem valor de partida o pedido não pode ser enviado a
              ninguém.
            </p>
          ) : (
            <p>
              A alteração ficou gravada. Este pedido ainda não foi enviado a ninguém — use
              &ldquo;Enviar aos profissionais&rdquo; quando estiver pronto.
            </p>
          )}
        </div>
      )}

      {r.avisoAoProfissional && <AvisoAQuemTemOTrabalhoNoEcra a={r.avisoAoProfissional} />}

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Estimativa</p>
          <p className="text-sm font-bold text-white">{euros(r.estimativa)}</p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-500">{rotuloDoValorPorBase(base)}</p>
          <p className="text-sm font-bold text-cyan-300">
            {euros(r.valorDePartida)}
            {ePorUnidade(base) && <span className="text-amber-300">{sufixoDaBase(base)}</span>}
          </p>
          <p className="text-[10px] text-slate-500">
            {base === "hora" ? minimoDasHorasEmPalavras(r.valorDePartida) : `sem IVA · ${etiquetaDaBase(base)}`}
          </p>
        </div>
        {r.percursoKm != null && (
          <div>
            <p className="text-[10px] uppercase tracking-wider text-slate-500">Percurso</p>
            <p className="text-sm font-bold text-white">{r.percursoKm} km</p>
            <p className="text-[10px] text-slate-500">origem → destino</p>
          </div>
        )}
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Distância</p>
          <p className="text-sm font-bold text-white">
            {r.distanciaKm != null ? r.distanciaKm + " km" : "—"}
          </p>
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-slate-500">Morada</p>
          <p
            className={`text-xs font-semibold ${
              r.geocodificado ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            {r.geocodificado
              ? r.geocodificadoAproximado
                ? "Localizada pela freguesia"
                : "Localizada"
              : "Não localizada"}
          </p>
        </div>
      </div>

      {/* Uma morada que o Google não reconheceu deixa a regra a comparar nomes
          de cidades em vez de medir distâncias — e é assim que um trabalho a
          35 km fica "fora de alcance" de quem cobre 125. */}
      {/*
        Duas histórias diferentes, dois avisos diferentes.

        Sem esta distinção, um servidor sem chave do Google dizia "vale a pena
        corrigir a morada" — e quem registava pedidos reescrevia três vezes
        uma morada que o Google encontra à primeira. A culpa era da
        configuração, e o ecrã mandava a pessoa procurar no sítio errado.
      */}
      {!r.geocodificado && r.motivoSemCoordenadas === "sem_chave" && (
        <p className="mt-3 rounded-lg border border-red-900 bg-red-950/30 px-3 py-2 text-xs leading-relaxed text-red-300">
          A chave do Google Maps não está configurada no servidor
          (GOOGLE_MAPS_SERVER_API_KEY) — NENHUMA morada vai ser localizada até
          isso estar resolvido. Não é um problema desta morada.
        </p>
      )}
      {/*
        A chave recusada diz-se mesmo quando a freguesia salvou o pedido:
        se a faixa só aparecesse com o pedido por localizar, o recurso
        esconderia a avaria e ninguém ia ao Google Cloud resolvê-la.
      */}
      {(r.chaveRecusada || (!r.geocodificado && r.motivoSemCoordenadas === "chave_recusada")) && (
        <p className="mt-3 rounded-lg border border-red-900 bg-red-950/30 px-3 py-2 text-xs leading-relaxed text-red-300">
          A chave do Google Maps existe mas o Google RECUSOU-A. Quase sempre é
          a Geocoding API por ativar no projecto, ou a chave restrita a outra
          API. Verifique no Google Cloud Console — não é um problema desta
          morada.
        </p>
      )}
      {!r.geocodificado &&
        r.motivoSemCoordenadas !== "sem_chave" &&
        r.motivoSemCoordenadas !== "chave_recusada" && (
        <p className="mt-3 rounded-lg border border-amber-900 bg-amber-950/30 px-3 py-2 text-xs leading-relaxed text-amber-300">
          O Google não reconheceu esta morada. Sem coordenadas, o raio dos
          profissionais não se mede e o pedido não chega a ninguém. Confirme a rua e o número — o código
          postal e a localidade já entram sozinhos.
        </p>
      )}
      {r.geocodificado && r.geocodificadoAproximado && (
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
          Coordenadas pelo centro da freguesia (Nominatim) — chegam para decidir o
          raio dos profissionais, não para navegar até à porta.
        </p>
      )}
      {r.geocodificado && r.moradaNormalizada && (
        <p className="mt-2 text-[11px] text-slate-500">{r.moradaNormalizada}</p>
      )}

      <div className="mt-4 border-t border-emerald-900/50 pt-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
          <Users className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          {alcance == null
            ? "Alcance não avaliado"
            : quantos > 0
              ? `Chegaria a ${quantos} de ${alcance.candidatos} profissionais ativos`
              : `Não chegaria a nenhum dos ${alcance.candidatos} profissionais ativos`}
        </p>

        {quantos > 0 && (
          <ul className="mt-2 space-y-1">
            {alcance!.elegiveis.map((p) => (
              <li key={p.id} className="text-xs text-slate-400">
                {p.nome}
                {p.distanciaKm != null && (
                  <span className="text-slate-600"> · {p.distanciaKm} km</span>
                )}
              </li>
            ))}
          </ul>
        )}

        {/*
          E OS QUE FICARAM DE FORA — SEMPRE, NÃO SÓ QUANDO SÃO TODOS.

          Esta linha só aparecia quando o pedido não chegava a NINGUÉM. Com
          dois de quatro, dizia-se "chegaria a 2 de 4" e ficava-se por aí: o
          porquê dos outros dois era invisível.

          Aconteceu no #228 — "porque só em 2 e não em todos?". A resposta
          estava a um campo de distância: o pedido pedia fatura e dois dos
          profissionais não a emitem. Nada disso estava no ecrã, e uma
          contagem sem explicação transforma cada envio numa adivinha.
        */}
        {porque && quantos < (alcance?.candidatos ?? 0) && (
          <p className="mt-2 text-xs text-slate-500">
            {quantos === 0 ? "Porquê: " : `Os outros ${(alcance!.candidatos - quantos)} ficam de fora: `}
            {porque}.
          </p>
        )}
      </div>

      {/*
        Em edição os botões de envio não aparecem: enviar é outra decisão,
        tomada na lista, e um pedido que JÁ foi enviado não se reenvia por
        acidente a partir de um ecrã de edição.
      */}
      {/*
        ⚠️ A PORTA DE VOLTA AOS CAMPOS, e tem de estar FORA do bloco dos
        botoes de envio.

        Com o formulario recolhido, este e o unico caminho para corrigir
        alguma coisa. O bloco abaixo e `null` quando se esta em edicao e o
        pedido nao pode ser reenviado — e nesse caso, sem este botao, o ecra
        ficava sem accao nenhuma a nao ser «Fechar». Quem viesse corrigir uma
        morada tinha de fechar o painel e abri-lo outra vez.

        Nao deita fora o que se calculou: alterna a vista, e o resumo fica.
      */}
      {onVerCampos && (
        <button
          onClick={onVerCampos}
          className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-slate-400 transition hover:text-slate-200"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          {camposAVista ? "Esconder os campos" : "Ver ou corrigir os campos"}
        </button>
      )}

      {oferta ? (
        oferta({ id: r.id, alcance: r.alcance, valorDePartida: r.valorDePartida, base })
      ) : emEdicao && !podeEnviar ? null : enviado ? (
        <p className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-900 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-300">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          {enviado}
        </p>
      ) : (
        <>
        {escolherValorFixo && (
          <p className="mt-4 text-xs font-semibold text-slate-200">
            Como segue?{" "}
            <span className="font-normal text-slate-400">
              {servico === "mudanca"
                ? "Valor fixo, negociação ou a lista de parceiros (o cliente escolhe pelos preços de cada um) — ou fica no «Orçamentos novos» da Mesa."
                : "Valor fixo ou negociação — ou fica no «Orçamentos novos» da Mesa."}
            </span>
          </p>
        )}
        <div className={`${escolherValorFixo ? "mt-2" : "mt-4"} flex flex-wrap items-center gap-2`}>
          {/* VALOR FIXO — os profissionais só aceitam ou recusam; a taxa vai pelo escalão. */}
          {escolherValorFixo && (
            <button
              onClick={() => setAOferecer((v) => !v)}
              aria-expanded={aOferecer}
              className="flex items-center gap-2 rounded-xl border border-ciano/60 px-4 py-2 text-sm font-bold text-ciano-texto transition hover:bg-ciano/10"
            >
              <Briefcase className="h-4 w-4" aria-hidden="true" />
              Valor fixo
            </button>
          )}
          <button
            onClick={onEnviar}
            disabled={aEnviar || r.valorDePartida == null}
            className="flex items-center gap-2 rounded-xl bg-acao px-4 py-2 text-sm font-bold text-white transition hover:bg-acao-hover disabled:opacity-40"
          >
            {aEnviar ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            {escolherValorFixo ? "Negociação — enviar aos profissionais" : "Enviar aos profissionais"}
          </button>
          {/* Não enviar é uma escolha legítima, e por isso é um botão. Sem ele,
              quem não quisesse distribuir ficava sem saber o que fazer ao
              ecrã — e no meio da dúvida carregava em enviar. */}
          <button
            onClick={onNovo}
            className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-400 transition hover:bg-slate-800/60"
          >
            {escolherValorFixo ? "Decidir depois" : "Deixar só no backoffice"}
          </button>
          {/* d157: numa mudança, o 3.º caminho — a lista dos parceiros da zona, com os preços de cada um. */}
          {servico === "mudanca" && !emEdicao && <ListaDeParceirosNaMesa pedidoId={r.id} telefone={telefone} />}
          {/*
            Corrigir ANTES de enviar, que é quando ainda não custa nada.
            Depois de sair para os profissionais, o erro já foi lido.
          */}
          {onEditar && !emEdicao && (
            <button
              onClick={() => onEditar(r.id)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800/60"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Corrigir ou juntar fotografias
            </button>
          )}
        </div>
        {aOferecer && escolherValorFixo && (
          <div className="mt-3">{escolherValorFixo({ id: r.id, alcance: r.alcance, valorDePartida: r.valorDePartida, base })}</div>
        )}
        </>
      )}
    </div>
  );
}

/**
 * O QUE SE DISSE A QUEM JÁ TEM O TRABALHO — 07-10-2026.
 *
 * Logo a seguir a gravar, no mesmo sítio do recomeço: quem edita tem de saber
 * se o profissional ficou a saber, e — quando não ficou — que lhe tem de
 * ligar. Um aviso que não saiu e ninguém viu é a morada antiga à porta.
 */
function AvisoAQuemTemOTrabalhoNoEcra({ a }: { a: AvisoAQuemTemOTrabalho }) {
  const linhas: string[] = [];
  if (a.dia) {
    linhas.push(
      a.avisosLigados
        ? `O dia novo passou para o trabalho de ${a.profissional}. O WhatsApp com o dia sai daqui a uns minutos, entre as 9h e as 20h.`
        : `O dia novo passou para o trabalho de ${a.profissional}, mas o aviso por WhatsApp está desligado — avise-o por telefone.`,
    );
  }
  if (a.morada === "saiu") linhas.push(`${a.profissional} recebeu um WhatsApp com a morada nova.`);
  else if (a.morada === "desligado")
    linhas.push(`A morada nova não foi a ${a.profissional}: o aviso por WhatsApp está desligado — avise-o por telefone.`);
  else if (a.morada === "sem_telemovel")
    linhas.push(`${a.profissional} não tem telemóvel português na ficha — avise-o da morada nova por telefone.`);
  else if (a.morada === "nao_saiu")
    linhas.push(`O WhatsApp com a morada nova não saiu — avise ${a.profissional} por telefone.`);

  const tudoBem = a.avisosLigados && (a.morada === null || a.morada === "saiu");
  return (
    <div
      className={`mt-3 rounded-lg border px-3 py-2 text-xs ${
        tudoBem
          ? "border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-200"
          : "border-amber-500/30 bg-amber-500/[0.07] text-amber-200"
      }`}
    >
      <p className="font-semibold">Quem tem o trabalho: {a.profissional}</p>
      {linhas.map((l) => (
        <p key={l} className="mt-0.5">
          {l}
        </p>
      ))}
    </div>
  );
}

/*
 * O ESTACIONAMENTO COMO O SIMULADOR O GRAVA — 22-10-2026. O #483 veio do
 * simulador com «Sim, até 20 metros» (`under_20m`) e aqui aparecia «não
 * perguntei»: a lista só sabia `easy`/`difficult`, os do assistente.
 * Ficam os dois, para nenhum pedido abrir com a resposta apagada.
 */
function OpcoesDeEstacionamento() {
  return (
    <>
      {/* As mesmas de `ESTACIONAMENTO_NO_FORMULARIO`, de que falam as sugestões do «Arrumar» (d84) — o teste confere. */}
      <option value="door">Sim, mesmo à porta</option>
      <option value="under_20m">Sim, até 20 metros</option>
      <option value="easy">Sim, junto à porta</option>
      <option value="over_30m">Mais de 30 metros</option>
      <option value="difficult">Longe ou complicado</option>
      <option value="unknown">Não sabe</option>
    </>
  );
}
