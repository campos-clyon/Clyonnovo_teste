"use client";

import { SACOS_POR_CARGA, sacosDeBigBags } from "@/lib/sacos-de-entulho";
import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { useLocation } from "@/contexts/LocationContext";
import type {
  OrderData,
  UploadedFile,
  AddressData,
  DistanceFromBase,
  DistanceStatus,
  AddressStatus,
  MovingAccess,
  MovingDistance,
  ServiceType,
} from "./types";
import AddressAutocomplete from "./components/AddressAutocomplete";
import {
  moradaServeParaTrabalhar,
  precisaoDaMorada,
  numeroDePortaValido,
  moradaCompleta,
  partirViaENumero,
} from "@/lib/morada";
import OrderSummaryCard from "./components/OrderSummaryCard";
import PedidoDeEmpresaCard from "./components/PedidoDeEmpresaCard";
import ServiceTypeCards from "./components/ServiceTypeCards";
import EntulhoDetails from "./components/EntulhoDetails";
import VolumeQuantitySelector from "./components/VolumeQuantitySelector";
import MovelItemSelector from "./components/MovelItemSelector";
import PrecoDeReferencia from "./components/PrecoDeReferencia";
import PerguntasDoEspaco from "./components/PerguntasDoEspaco";
import PerguntasDaEmpresa from "./components/PerguntasDaEmpresa";
import PerguntasDaMontagem, { PecasADesmontar } from "./components/PerguntasDaMontagem";
import PareceUmEsvaziamento from "./components/PareceUmEsvaziamento";
import { pareceUmEsvaziamento } from "@/lib/parece-um-esvaziamento";
import { ESVAZIAMENTO_DE_EMPRESA, comOEspacoDaEmpresa, comOsPedidosDaEmpresa } from "@/lib/esvaziamento-de-empresa";
import { eEsvaziamentoDeEspaco } from "@/lib/precos-publicos";
import {
  DICA_DAS_FOTOS_DO_ESPACO,
  PERGUNTAS_DO_ESPACO,
  linhaDaQuantidade,
  comLinha,
  linhaDasCoisas,
  linhaDoAcesso,
} from "@/lib/perguntas-do-espaco";
import { NOVO_MODELO_DESDE } from "@/lib/novo-modelo";
import { passosDaMudancaComEscolha, tresPassosDepoisDeEnviar } from "@/lib/textos-do-pedido";
import ParceirosDaMudanca, { type EscolhaDaMudanca } from "./components/ParceirosDaMudanca";
import { ROTULO_DA_ESTIMATIVA_DA_MUDANCA, estimativaDaMudanca, valorDoSimuladorDoSite, type FormularioDoSimulador } from "@/lib/preco-de-referencia";
import { comIva } from "@/lib/quanto-custa";
import { extraDaDesmontagem, lerPecasDaMontagem, rotuloDoExtraDaDesmontagem } from "@/lib/tabela-da-montagem";
import { valorSemEComIva } from "@/lib/preco-de-referencia";
import CompactOrderDetails from "./components/CompactOrderDetails";
import { TITULO_DAS_PECAS_NO_ELEVADOR } from "@/lib/simulador-por-categoria";
import { PECAS_NO_ELEVADOR } from "@/lib/respostas-do-simulador";
import { faltaNaFase1 as calcularFaltaNaFase1, FALTA_A_DESCRICAO, linhaDasPecas, comLinhaDasPecas, pecasDosMoveis } from "@/lib/falta-na-fase-1";
import { ChevronRight, ChevronLeft, CheckCircle, Loader2, ShieldCheck, Clock, Mail, ArrowRight } from "lucide-react";
import { PRAZO_DE_RESPOSTA, BUSINESS_PHONE } from "@/lib/seo-data";
import { problemaDoTelefone, telefoneDoClienteValido } from "@/lib/telefone-do-cliente";
import { lerSegundoContacto, ROTULO_DO_SEGUNDO_CONTACTO } from "@/lib/segundo-contacto";
import { SERVICOS_PUBLICOS } from "@/lib/service-categories";
import { servicoDaLigacao } from "@/lib/servico-na-ligacao";
import { faturasPorTrabalhoCurta, O_NIF_E_OPCIONAL_E_O_IVA_DEPENDE } from "@/lib/pagar-ao-parceiro";
import { modeloDeHoje, temIvaIncluido } from "@/lib/iva-incluido";
import { PEDIDO_URGENTE } from "@/lib/promessas-publicas";
import TabelaDasMudancas from "@/components/mudancas/TabelaDasMudancas";
import { SEM_PARCEIROS, precoPublicoDeFora, type PrecoPublicoDasMudancas } from "@/lib/preco-publico-das-mudancas";
import { horasDaMudanca } from "@/lib/lista-de-parceiros-da-mudanca";
import {
  CAIXA_DO_ACESSO_DIFICIL,
  TIPOLOGIAS,
  TIPOLOGIA_POR_EXTENSO,
  orcamentoDaMudanca,
  pessoasParaACasa,
  type Tipologia,
} from "@/lib/tabela-das-mudancas";

/** Os três passos do envio, pela ordem em que acontecem de facto. */
const PASSOS_DO_ENVIO = [
  { id: "analise", texto: "A preparar o pedido" },
  { id: "fotos", texto: "A enviar as fotografias" },
  // "e a avisar profissionais" não era verdade: neste passo só se grava o
  // pedido e se avisa a CLYON; os profissionais recebem-no depois de
  // conferido (ver o portão da análise em api/simulador/pedido).
  { id: "guardar", texto: "A registar o pedido" },
] as const;
import { enviarFicheiro, type FicheiroEnviado } from "@/lib/enviar-ficheiro";
import { emailValido } from "@/lib/inscricao-profissional";
import {
  trackSimulatorStart,
  trackSimulatorContact,
  trackSimulatorEstimate,
  trackSimulatorOrderConfirmed,
  trackSimulatorStepComplete,
} from "@/lib/analytics";
import type { PassoDoFunil } from "@/lib/funil-do-simulador";
import { contarPedidoNoGoogleAds } from "@/lib/conversao-do-anuncio";
import { origemDaVisita } from "@/lib/origem-da-visita";
import { CHAVE_DO_RASCUNHO, rascunhoParaGuardar, rascunhoValido } from "@/lib/rascunho-do-simulador";
import { WHATSAPP_DA_CLYON } from "@/lib/telefone-da-clyon";
import { eAoNivelDaRua } from "@/lib/res-do-chao";
import { moradaDepoisDeEscrever } from "@/lib/morada-escrita";

const DRAFT_KEY = CHAVE_DO_RASCUNHO;
const PHASES = ["Serviço", "Local e acesso", "Contacto e envio"] as const;

/** O número da CLYON para o `wa.me` — o BUSINESS_PHONE já traz o 351. */
const WHATSAPP_CLYON = `https://wa.me/${BUSINESS_PHONE.replace(/\D/g, "")}`;

interface FormState extends OrderData {
  distanceFromBase?: DistanceFromBase;
  distanceStatus?: DistanceStatus;
  addressStatus?: AddressStatus;
  /**
   * Quanto a pessoa conta gastar.
   *
   * É uma pergunta de orçamento, não um leilão: ajuda a equipa a responder com
   * um número realista em vez de adivinhar, e poupa a chamada em que se
   * descobre que o que ela tinha em mente era metade.
   *
   * Opcional de propósito. Muita gente não faz ideia, e obrigá-la a inventar um
   * número para poder enviar o pedido é perder o pedido.
   */
  valorDesejadoCliente?: string;
  /**
   * Se o cliente precisa de fatura.
   *
   * Não é um detalhe administrativo: decide QUEM pode fazer o trabalho. Um
   * profissional que não emite fatura não recebe estes pedidos, e descobrir
   * isso no fim — com o trabalho feito e o cliente a pedir o documento — é o
   * pior sítio possível para o descobrir.
   *
   * `undefined` enquanto não responder: é o que distingue "ainda não disse" de
   * "disse que não".
   */
  precisaFatura?: boolean;
  /**
   * «Guardar os meus dados» — 17-10-2026. Opcional e desmarcada: com ela, a
   * conta CLYON nasce com o pedido (`guardarDadosDoCliente`). Precisa de email.
   */
  guardarDados?: boolean;
  /**
   * «PODEM MOSTRAR AS MINHAS FOTOS» — 21-10-2026. Opcional e desmarcada: as
   * fotos vêm para pedir um orçamento, não para serem publicadas. Marcada,
   * a CLYON pode usá-las no site e nas redes sem nada que identifique a
   * pessoa ou a casa. Vai no rawOrderJson do pedido.
   */
  autorizaFotos?: boolean;
}

/** O número local da estimativa (o do bloco «Estimativa»), sem e com IVA — só para o registo do envio (d59). */
function estimativaLocalDoFormulario(f: FormularioDoSimulador): { semIva: number | null; comIva: number | null } {
  const v = valorDoSimuladorDoSite(f);
  return { semIva: v, comIva: v == null ? null : comIva(v) };
}

export default function SimulatorThreePhaseForm() {
  const { data: session } = useSession();
  const { location: savedLocation } = useLocation();
  const [phase, setPhase] = useState(1);
  /*
   * «NÃO, SEM NIF» JÁ MARCADO (14-10-2026, auditoria). A pergunta era
   * obrigatória porque a factura decidia quem podia fazer o trabalho. Desde
   * 01-10-2026 há factura em todas as vendas, e o NIF é só opcional: obrigar
   * a responder era só mais um passo. Quem quer o NIF carrega em «Sim». (O
   * IVA é o de cada proposta, conforme o parceiro — d117.)
   */
  const [formData, setFormData] = useState<FormState>({ precisaFatura: false });
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  /*
   * O QUE O ENVIO ESTÁ MESMO A FAZER, e não uma contagem inventada.
   *
   * Estava aqui um `countdown` de 20 segundos e um `setTimeout(20000)` a
   * segurá-lo, com o comentário "momento de análise antes do sucesso". O
   * trabalho real acabava muito antes; os 20 segundos eram encenação.
   *
   * Agora a espera dura o que o trabalho durar. Estes passos são os passos a
   * sério, e o das fotografias — que é o único que pode mesmo demorar, porque
   * vai uma de cada vez — mostra quantas já subiram.
   */
  const [passo, setPasso] = useState<"analise" | "fotos" | "guardar">("analise");
  const [fotosFeitas, setFotosFeitas] = useState(0);
  const [successOrderId, setSuccessOrderId] = useState<number | null>(null);
  /** Para onde o servidor manda o email com o link — `null` se não manda nenhum. */
  const [emailDoLink, setEmailDoLink] = useState<string | null>(null);
  /** O email da conta criada pela caixa «Guardar os meus dados», ou `null`. */
  const [contaGuardada, setContaGuardada] = useState<string | null>(null);
  /** O token do link do pedido, que a rota devolve ao próprio (d53, 16-11-2026) — `null` sem ele. */
  const [tokenDoPedido, setTokenDoPedido] = useState<string | null>(null);
  /** A razão por que o pedido não ficou gravado, enquanto a pessoa decide o que fazer. */
  const [falhaNoEnvio, setFalhaNoEnvio] = useState<string | null>(null);
  const caixaDaFalha = useRef<HTMLDivElement>(null);
  /*
   * As fotografias que já subiram, por ficheiro.
   *
   * Se a gravação falha e a pessoa tenta outra vez, as que já estão no
   * armazenamento não voltam a subir uma a uma. As falhas acontecem em dados
   * móveis, e é aí que repetir o passo mais lento por causa de outro custa.
   */
  const fotosJaEnviadas = useRef(new Map<File, FicheiroEnviado>());
  /*
   * O FUNIL (d56, 16-11-2026): cada passo conta uma vez por simulação — ir e
   * voltar entre os passos, ou tentar outra vez depois de uma falha, não
   * conta a dobrar. Recomeça com «Novo pedido».
   */
  const passosContados = useRef(new Set<PassoDoFunil>());
  const contarPasso = (passo: PassoDoFunil) => {
    if (passosContados.current.has(passo)) return;
    passosContados.current.add(passo);
    trackSimulatorStepComplete(passo, formData.serviceType);
  };
  // Fotos que o cliente escolheu mas que não chegaram a subir
  const [fotosNaoEnviadas, setFotosNaoEnviadas] = useState(0);
  /** O rascunho voltou ao abrir: diz-se, com a saída para começar de novo. */
  const [recuperado, setRecuperado] = useState<{ fotos: number } | null>(null);
  const [addressValue, setAddressValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [phase2Attempted, setPhase2Attempted] = useState(false);
  /* Só se marca o que falta DEPOIS de ele tentar enviar: pintar de vermelho um
     campo em que ninguém tocou é ralhar antes de a pessoa fazer nada. */
  const [phase3Attempted, setPhase3Attempted] = useState(false);
  /*
   * A LISTA DE PARCEIROS NUMA MUDANÇA — 10-11-2026 (fase 2). No passo 3, antes
   * do contacto, o cliente escolhe até três parceiros; `semListaNaMudanca`
   * quando não há lista (desligada, sem parceiros, ou a rota falhou) — aí o
   * pedido segue como sempre. Voltar ao passo 2 recomeça a escolha.
   */
  const [escolhaDaMudanca, setEscolhaDaMudanca] = useState<EscolhaDaMudanca | null>(null);
  const [semListaNaMudanca, setSemListaNaMudanca] = useState(false);
  /** O pedido foi logo aos parceiros escolhidos (o ecrã de sucesso diz outra coisa). */
  const [foiAosEscolhidos, setFoiAosEscolhidos] = useState(0);
  // d16: o servidor diz se o modelo de 15-11 vale (a data simulada só lá existe).
  const [noNovoModelo, setNoNovoModelo] = useState(false);
  const momentoDoModelo = noNovoModelo ? NOVO_MODELO_DESDE : new Date(0);
  const passosDepoisDeEnviar = tresPassosDepoisDeEnviar(momentoDoModelo);

  useEffect(() => {
    if (phase < 3) {
      setSemListaNaMudanca(false);
      setEscolhaDaMudanca(null);
    }
  }, [phase]);

  /*
   * O RASCUNHO VOLTA AO ABRIR (14-10-2026, auditoria de SEO). Era apagado
   * aqui («F5 sempre reseta»), e quem recarregava ou voltava mais tarde
   * encontrava tudo em branco. Vem de um link para outro serviço
   * (`?servico=`)? Então é um pedido novo, e o rascunho fica onde está.
   */
  useEffect(() => {
    try {
      localStorage.removeItem("clyon_simulator_form_draft"); // a chave antiga
      const rascunho = rascunhoValido<FormState>(localStorage.getItem(DRAFT_KEY), new Date());
      const servicoDoLink = servicoDaLigacao(window.location.search);
      if (rascunho && (!servicoDoLink || rascunho.dados.serviceType === servicoDoLink)) {
        setFormData((prev) => ({ ...prev, ...rascunho.dados }));
        if (rascunho.morada) setAddressValue(rascunho.morada);
        setRecuperado({ fotos: rascunho.fotos ?? 0 });
      }
    } catch {
      // silencioso — sem armazenamento, começa em branco
    }
    /*
     * O serviço que o link já escolheu — `?servico=mudanca` vindo de uma
     * página de mudanças (09-10-2026). Lido aqui, depois de montar, e não com
     * `useSearchParams`: assim a página continua estática. A pessoa pode trocar.
     */
    const doLink = servicoDaLigacao(window.location.search);
    if (doLink) {
      setFormData((prev) => (prev.serviceType ? prev : { ...prev, serviceType: doLink as ServiceType }));
    }
    // Registar início do simulador
    trackSimulatorStart();
  }, []);

  // Pré-preencher simplificado: nome, email da sessão Google e morada salva
  useEffect(() => {
    if (session?.user?.email || session?.user?.name || savedLocation) {
      // Localização aproximada (por IP): nem a morada nem a cidade. A cidade
      // do IP ia para o pedido («Gauchy», uma vila francesa, no #191; «Lisbon»
      // em inglês) e servia para calcular os km quando faltava a distância.
      // A cidade vem da morada que o cliente escolhe em "Local e acesso".
      const isApproximate = savedLocation?.isApproximate;
      const exactAddress =
        savedLocation && !isApproximate ? savedLocation : undefined;

      setFormData((prev) => ({
        ...prev,
        receiver: {
          ...prev.receiver,
          name: prev.receiver?.name || session?.user?.name || undefined,
          email: prev.receiver?.email || session?.user?.email || undefined,
        },
        address: prev.address || exactAddress || undefined,
        city: prev.city || exactAddress?.city || undefined,
      }));

      // Só preencher o campo de input com morada exata (não aproximada)
      if (exactAddress && !addressValue && exactAddress.formattedAddress) {
        setAddressValue(exactAddress.formattedAddress);
      }
    }
  }, [session?.user?.email, session?.user?.name, savedLocation]);

  // Pré-preencher telefone e morada a partir do PERFIL da conta (tabela users).
  // A sessão Google só traz nome/email — telefone e morada guardada vivem no
  // perfil e têm de ser buscados à parte. Só corre para utilizadores autenticados
  // e nunca sobrescreve o que o utilizador já escreveu.
  useEffect(() => {
    if (!session?.user?.email) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/users/me", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          user?: {
            name?: string | null;
            phone?: string | null;
            addressLine?: string | null;
            addressNumber?: string | null;
            postalCode?: string | null;
            addressCity?: string | null;
          };
        };
        const u = data.user;
        if (!u || cancelled) return;

        // Construir a morada formatada a partir dos campos do perfil.
        const linha = [u.addressLine, u.addressNumber].filter(Boolean).join(", ");
        const zona = [u.postalCode, u.addressCity].filter(Boolean).join(" ");
        const savedAddress = [linha, zona].filter(Boolean).join(", ").trim();

        setFormData((prev) => ({
          ...prev,
          receiver: {
            ...prev.receiver,
            name: prev.receiver?.name || u.name || undefined,
            phone: prev.receiver?.phone || u.phone || undefined,
          },
          address: prev.address?.formattedAddress
            ? prev.address
            : savedAddress
              ? {
                  ...prev.address,
                  formattedAddress: savedAddress,
                  city: u.addressCity || prev.address?.city || undefined,
                  postalCode: u.postalCode || prev.address?.postalCode || undefined,
                }
              : prev.address,
          city: prev.city || u.addressCity || undefined,
        }));

        if (savedAddress) setAddressValue((cur) => cur || savedAddress);
      } catch {
        /* silencioso — prefill é conveniência, não bloqueia o formulário */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session?.user?.email]);

  // Guardar rascunho no localStorage — sem as fotografias, que não voltam.
  useEffect(() => {
    try {
      const rascunho = rascunhoParaGuardar(formData as Record<string, unknown>, addressValue, new Date());
      if (rascunho) localStorage.setItem(DRAFT_KEY, JSON.stringify(rascunho));
    } catch {
      // silencioso — sem armazenamento, sem rascunho
    }
  }, [formData, addressValue]);

  // A falha aparece por baixo de um formulário comprido: sem isto, no
  // telemóvel, ficava fora do ecrã e parecia que o botão não tinha feito nada.
  useEffect(() => {
    if (falhaNoEnvio) caixaDaFalha.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [falhaNoEnvio]);

  const updateField = (field: string, value: unknown) => {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleAddressSelect = (data: AddressData) => {
    // O caminho sem chave do Google devolve a morada numa linha só. Sem
    // recuperar a via daí, a precisão dava sempre "localidade" e o formulário
    // pedia à pessoa que escolhesse a rua na lista — mesmo tendo ela escrito
    // a rua certa.
    const partido = partirViaENumero(data.formattedAddress, data.city);
    updateField("address", {
      ...data,
      street: data.street || partido.street,
      streetNumber: data.streetNumber || partido.streetNumber,
    });
    updateField("addressStatus", "selected");
    setAddressValue(data.formattedAddress || "");
  };

  /** A pessoa escreveu na caixa da morada: se já não é a morada guardada, a guardada sai (d127). */
  const escreverAMorada = (texto: string) => {
    setAddressValue(texto);
    setFormData((prev) => moradaDepoisDeEscrever(prev, texto));
  };

  const handleDistanceCalculated = (distance: DistanceFromBase, status: DistanceStatus) => {
    updateField("distanceFromBase", distance);
    updateField("distanceStatus", status);
  };

  // ── Mudança: handlers de morada de origem e destino ──────────────────────
  const handleOriginSelect = (data: AddressData) => {
    updateField("originAddress", data);
    updateField("originAddressValue", data.formattedAddress || "");
    updateField("originAddressStatus", "selected");
  };

  const handleDestinationSelect = (data: AddressData) => {
    updateField("destinationAddress", data);
    updateField("destinationAddressValue", data.formattedAddress || "");
    updateField("destinationAddressStatus", "selected");
  };

  const handleMovingDistanceCalculated = (distance: MovingDistance, status: DistanceStatus) => {
    updateField("movingDistance", distance);
    updateField("movingDistanceStatus", status);
  };

  const updateOriginAccess = (field: keyof MovingAccess, value: unknown) => {
    updateField("originAccess", { ...formData.originAccess, [field]: value });
  };

  const updateDestinationAccess = (field: keyof MovingAccess, value: unknown) => {
    updateField("destinationAccess", { ...formData.destinationAccess, [field]: value });
  };

  // O que falta no passo 1 (11-11-2026): a regra em falta-na-fase-1.ts, e o ecrã diz a lista.
  const faltaNaFase1 = calcularFaltaNaFase1(formData);
  const isPhase1Valid = () => faltaNaFase1.length === 0;

  const isPhase2Valid = () => {
    if (formData.serviceType === "mudanca") {
      // Mudança: obriga origem e destino com acesso completo nos dois lados
      const hasOrigin = !!(formData.originAddress?.formattedAddress);
      const hasDestination = !!(formData.destinationAddress?.formattedAddress);
      const originElevatorValid =
        eAoNivelDaRua(formData.originAccess?.floor) ? true : !!formData.originAccess?.hasElevator;
      const destElevatorValid =
        eAoNivelDaRua(formData.destinationAccess?.floor) ? true : !!formData.destinationAccess?.hasElevator;
      const originAccessOk = !!(formData.originAccess?.floor && originElevatorValid && formData.originAccess?.parkingDistance);
      const destAccessOk = !!(formData.destinationAccess?.floor && destElevatorValid && formData.destinationAccess?.parkingDistance);
      return hasOrigin && hasDestination && originAccessOk && destAccessOk;
    }
    // Outros serviços: apenas uma morada
    const elevatorValid = eAoNivelDaRua(formData.floor) ? true : !!formData.hasElevator;
    /*
     * A morada tem de chegar para bater à porta.
     *
     * A pesquisa devolve muitas vezes só "Montijo, Setúbal, Portugal". Isso era
     * aceite, e o preço saía de uma distância calculada até ao meio da vila —
     * depois o profissional chegava lá sem saber onde era. A regra está escrita
     * e testada em morada.ts desde antes do pivot; só faltava chamá-la.
     */
    return (
      moradaServeParaTrabalhar(formData.address ?? {}) &&
      formData.floor &&
      elevatorValid &&
      formData.parkingDistance
    );
  };

  const isPhase3Valid = () => {
    return (
      formData.receiver?.name &&
      // Um telefone a sério, e não só um campo preenchido: sem email, é por
      // ele que as propostas lhe chegam. A regra é a mesma da rota.
      telefoneDoClienteValido(formData.receiver?.phone) &&
      // d211: o segundo contacto é opcional — mas só um dos dois, ou um telefone errado, não segue.
      lerSegundoContacto(formData.segundoContacto?.name, formData.segundoContacto?.phone, "publica").ok &&
      /*
       * O EMAIL É RECOMENDADO, E JÁ NÃO OBRIGATÓRIO.
       *
       * Foi obrigatório por uma razão boa: a proposta chega por um link
       * enviado por email, e sem ele o cliente nunca chegava a saber que
       * alguém tinha respondido — foi o que aconteceu ao #202.
       *
       * Entretanto isso deixou de ser verdade. O cliente negoceia pelo
       * WhatsApp, e o painel manda-lhe o link por lá quando não há email. A
       * razão desapareceu e o obstáculo ficou — e um obstáculo sem razão custa
       * pedidos inteiros a quem não tem email à mão.
       *
       * Continua a ser a melhor forma de receber as propostas, e é por isso
       * que é RECOMENDADO: fica marcado a dourado quando falta, com a razão
       * escrita ao lado. O que ele pediu, e é o desenho certo — vermelho para
       * o que impede, dourado para o que custa.
       */
      formData.urgency &&
      // A resposta ao NIF vem marcada «não» desde 14-10-2026; continua a ter de
      // ser uma resposta (true ou false), e não um vazio.
      typeof formData.precisaFatura === "boolean"
    );
  };

  /** No passo 3 de uma mudança, a lista vem antes do contacto — até escolher ou não haver lista. */
  const aMostrarALista =
    phase === 3 && !isAnalyzing && formData.serviceType === "mudanca" && !escolhaDaMudanca && !semListaNaMudanca;

  const canProceedToPhase2 = isPhase1Valid();
  const canProceedToPhase3 = isPhase2Valid();
  const canAnalyze = isPhase3Valid();

  const emailDoPedido = formData.receiver?.email?.trim() || null;
  /*
   * Para onde irá o link quando a CLYON enviar o pedido aos profissionais, se
   * não seguiu já. A rota usa o email da sessão antes do escrito — e um
   * endereço mal escrito não recebe nada, por isso não se promete.
   */
  const emailParaMaisTarde =
    session?.user?.email?.trim() || (emailDoPedido && emailValido(emailDoPedido) ? emailDoPedido : null);
  const totalDeFotos = (formData.files ?? []).filter((f) => f?.file instanceof File).length;
  /** Sem fotografias, o passo delas nem entra na lista. */
  const passosVisiveis = PASSOS_DO_ENVIO.filter((p) => p.id !== "fotos" || totalDeFotos > 0);

  /** O que ainda falta na fase 3, pela ordem em que aparece no ecrã. */
  const faltaNaFase3: string[] = [];
  if (typeof formData.precisaFatura !== "boolean") faltaNaFase3.push("se quer o NIF na fatura");
  if (!formData.receiver?.name) faltaNaFase3.push("o nome");
  if (!formData.receiver?.phone) faltaNaFase3.push("o telefone");
  else if (!telefoneDoClienteValido(formData.receiver.phone)) faltaNaFase3.push("um telefone válido");
  if (!lerSegundoContacto(formData.segundoContacto?.name, formData.segundoContacto?.phone, "publica").ok)
    faltaNaFase3.push("o nome e um telefone válido do segundo contacto (ou deixá-lo em branco)");
  if (!formData.urgency) faltaNaFase3.push("quando precisa");

  /*
   * PARA SEGUIR JÁ PARA OS PARCEIROS — d3, 23-11-2026. Só informa, nunca
   * bloqueia: o servidor conta o que falta com a MESMA régua do «Pedir o que
   * falta» e do envio automático (`oQueFaltaNoPedido`), sobre o pedido como
   * seria gravado. O pedido vai sem as fotografias, só com quantas são.
   */
  const [faltaParaSeguirJa, setFaltaParaSeguirJa] = useState<string[] | null>(null);
  const pedidoParaAReguaDoServidor =
    phase === 3
      ? JSON.stringify({
          order: {
            serviceType: formData.serviceType,
            description: formData.description,
            address: formData.address,
            city: formData.city,
            floor: formData.floor,
            hasElevator: formData.hasElevator,
            parkingDistance: formData.parkingDistance,
            urgency: formData.urgency,
            receiver: { name: formData.receiver?.name },
            tipologia: formData.tipologia,
            entulhoQuantidade: formData.entulhoQuantidade,
            entulhoVolume: formData.entulhoVolume,
            originAddress: formData.originAddress,
            destinationAddress: formData.destinationAddress,
            originAccess: formData.originAccess,
            destinationAccess: formData.destinationAccess,
          },
          ficheiros: totalDeFotos,
        })
      : null;
  useEffect(() => {
    if (!pedidoParaAReguaDoServidor) return;
    const controlo = new AbortController();
    const espera = setTimeout(() => {
      fetch("/api/simulador/o-que-falta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: pedidoParaAReguaDoServidor,
        signal: controlo.signal,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { faltam?: unknown } | null) => {
          setFaltaParaSeguirJa(Array.isArray(j?.faltam) ? (j!.faltam as unknown[]).filter((x): x is string => typeof x === "string") : null);
        })
        .catch(() => {});
    }, 700);
    return () => {
      clearTimeout(espera);
      controlo.abort();
    };
  }, [pedidoParaAReguaDoServidor]);

  /*
   * O que não IMPEDE, mas custa.
   *
   * Uma lista à parte, e não um item mais bonito na mesma lista: misturar «não
   * pode enviar sem isto» com «isto ia ajudar» ensina a pessoa a não ler
   * nenhuma das duas.
   */
  const recomendadoNaFase3: string[] = [];
  if (!emailValido(formData.receiver?.email ?? "")) {
    recomendadoNaFase3.push("o email — é por lá que recebe as propostas");
  }

  const handleAnalyze = async () => {
    if (!canAnalyze) {
      setPhase3Attempted(true);
      setError("Por favor, preencha todos os campos obrigatórios");
      return;
    }

    contarPasso("enviar");
    setIsAnalyzing(true);
    setError(null);
    setFalhaNoEnvio(null);
    setPasso("analise");
    setFotosFeitas(0);

    /*
     * Um chão de 2,2s, e não os 20 de antes.
     *
     * Não é para encher tempo: é para o ecrã não piscar. Quando o trabalho
     * acaba em 300ms — e agora acaba, porque a rota deixou de esperar pelos
     * emails — a pessoa vê um clarão e já está no fim, sem perceber que
     * chegou a acontecer alguma coisa.
     */
    const chao = new Promise<void>((resolve) => setTimeout(resolve, 2200));

    // Ou o pedido ficou gravado, com número, ou não ficou — e diz-se porquê.
    const work = (async (): Promise<
      | { id: number; emailDoLink: string | null; contaGuardada: string | null; parceirosEscolhidos: number; novoModelo: boolean; acessoToken: string | null }
      | { erro: string | null }
    > => {
      /*
       * 1) O ENVIO JÁ NÃO ESPERA PELA IA — d59, 16-11-2026. Esperava-se até 12 s
       * pela análise com o modelo e pela pesquisa na internet, e a rota do pedido
       * deitava o resultado fora (calcula a estimativa no servidor, pela grelha,
       * desde a d22). A estimativa que conta é a do servidor; aqui só se regista
       * o número local (a mesma conta do bloco «Estimativa», `referenciaLocal`).
       */
      const local = estimativaLocalDoFormulario(formData);
      trackSimulatorEstimate(formData.serviceType ?? "desconhecido", local.comIva ?? local.semIva ?? 0, formData.address?.city ?? formData.originAddress?.city, {
        estimateMin: local.semIva,
        estimateMax: local.comIva,
        analysisSource: "local",
      });

      // Passo seguinte: se há fotografias, é delas que se está à espera.
      setPasso((formData.files ?? []).some((f) => f?.file instanceof File) ? "fotos" : "guardar");

      // 2) Upload das fotos/vídeos ao Vercel Blob (se existirem) antes de guardar o pedido.
      let uploadedFiles: Array<{ url: string; name: string; size: number; type?: string }> = [];
      const rawFiles = (formData.files ?? []).filter((f) => f?.file instanceof File);
      // Quantas fotos o cliente TENTOU enviar, e quantas ficaram pelo caminho.
      // Sem isto, uma falha no upload dava um pedido sem fotos e sem sinal
      // nenhum de que alguma vez as houve — a equipa via "nenhuma foto" e o
      // cliente jurava tê-las enviado.
      let fotosPerdidas = 0;
      // A RAZÃO por que falharam. Sem isto, o painel diz "falhou o
      // carregamento" e ninguém sabe se foi o tamanho, o formato, a rede ou
      // uma variável de ambiente em falta — e da próxima vez volta-se a
      // adivinhar. Vai com o pedido.
      let motivoFalhaFotos: string | null = null;
      if (rawFiles.length > 0) {
        // UMA FOTO POR ENVIO, e reduzida antes de sair.
        //
        // Iam todas juntas num só pedido, e o Vercel recusa qualquer pedido com
        // mais de 4,5 MB de corpo — recusa-o à entrada, com 413, sem o ficheiro
        // chegar à nossa função. Duas fotos de telemóvel bastavam para rebentar
        // o lote inteiro, e o cliente ficava sem nenhuma.
        //
        // Uma de cada vez: cada envio é pequeno, e uma que falhe não leva as
        // outras atrás. Reduzida a 1920 px, uma foto passa de vários MB para
        // algumas centenas de KB — mais do que suficiente para avaliar um
        // trabalho, e muito mais rápido em dados móveis.
        const motivos: string[] = [];

        for (const f of rawFiles) {
          const original = f.file as File;
          const jaEnviada = fotosJaEnviadas.current.get(original);
          if (jaEnviada) {
            uploadedFiles.push(jaEnviada);
            setFotosFeitas(uploadedFiles.length);
            continue;
          }
          const r = await enviarFicheiro(original);
          if (r.ok) {
            fotosJaEnviadas.current.set(original, r.ficheiro);
            uploadedFiles.push(r.ficheiro);
            setFotosFeitas(uploadedFiles.length);
          } else {
            fotosPerdidas += 1;
            motivos.push(`${original.name}: ${r.motivo}`);
          }
        }

        if (motivos.length > 0) {
          motivoFalhaFotos = motivos.join(" | ");
          console.error(
            `[simulador] ${fotosPerdidas} de ${rawFiles.length} fotos não subiram`,
            motivoFalhaFotos,
          );
        }
      }
      setFotosNaoEnviadas(fotosPerdidas);

      // 3) Guardar o pedido (com a estimativa quando disponível).
      try {
        // Substituir os File objects por metadata + URL (o servidor recebe JSON puro).
        const orderPayload = {
          ...formData,
          // Só ficheiros COM url. Uma entrada sem url não é uma foto: é uma
          // linha que faz o painel dizer que há fotos quando não há nenhuma.
          files: uploadedFiles.map((f, i) => ({
            id: String(i),
            url: f.url,
            name: f.name,
            size: f.size,
            type: f.type,
            mimeType: f.type,
          })),
          // Fica no pedido para a equipa saber que houve fotos e pedi-las
          fotosNaoEnviadas: fotosPerdidas,
          motivoFotosNaoEnviadas: motivoFalhaFotos,
          // De onde veio a visita (14-10-2026) — vai para o rawOrderJson.
          origemDaVisita: origemDaVisita() ?? undefined,
          // A escolha da lista de parceiros numa mudança (10-11-2026): ids opacos, a rota confere-os.
          ...(formData.serviceType === "mudanca" && escolhaDaMudanca && escolhaDaMudanca.ids.length > 0
            ? {
                parceirosEscolhidos: escolhaDaMudanca.ids,
                // O preço que ele viu em cada cartão: se mudou entretanto, a rota manda-o de volta à lista (11-11-2026).
                assinaturasDoPreco: escolhaDaMudanca.assinaturas ?? {},
                pessoas: escolhaDaMudanca.pessoas,
                procurarMaisParceiros: escolhaDaMudanca.procurarMais,
                // As caixas e o embalamento, se os pediu na lista (11-11-2026).
                embalamento: escolhaDaMudanca.embalamento === true,
              }
            : {}),
        };
        setPasso("guardar");
        const saveRes = await fetch("/api/simulador/pedido", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order: orderPayload }),
        });
        // Um 413 ou um 504 chegam em HTML: sem o catch, a resposta do servidor
        // passava por falta de rede.
        const saved = (await saveRes.json().catch(() => ({}))) as {
          id?: unknown;
          emailDoLink?: unknown;
          contaGuardada?: unknown;
          parceirosEscolhidos?: unknown;
          novoModelo?: unknown;
          acessoToken?: unknown;
          error?: unknown;
          campo?: unknown;
        };
        const id = Number(saved.id);
        if (saveRes.ok && Number.isInteger(id) && id > 0) {
          return {
            id,
            emailDoLink: typeof saved.emailDoLink === "string" ? saved.emailDoLink : null,
            contaGuardada: typeof saved.contaGuardada === "string" ? saved.contaGuardada : null,
            parceirosEscolhidos: typeof saved.parceirosEscolhidos === "number" ? saved.parceirosEscolhidos : 0,
            novoModelo: saved.novoModelo === true,
            acessoToken: typeof saved.acessoToken === "string" && /^[A-Za-z0-9_-]{16,}$/.test(saved.acessoToken) ? saved.acessoToken : null,
          };
        }
        // Um parceiro escolhido deixou de estar disponível: volta-se à lista.
        if (saved.campo === "parceirosEscolhidos") setEscolhaDaMudanca(null);
        return { erro: typeof saved.error === "string" && saved.error ? saved.error : null };
      } catch {
        return { erro: "A ligação à internet falhou a meio do envio." };
      }
    })();

    const [resultado] = await Promise.all([work, chao]);
    setIsAnalyzing(false);

    /*
     * A GRAVAÇÃO FALHOU, E ISSO DIZ-SE.
     *
     * Ia para o ecrã de sucesso na mesma — "Guarde o número #-1" e a promessa
     * de um email com o link, de um pedido que não existia. A pessoa ficava à
     * espera de propostas que não podiam chegar, e nós sem saber dela.
     *
     * Fica no passo 3, com tudo o que escreveu, e com duas saídas: tentar
     * outra vez, ou mandar o pedido por WhatsApp.
     */
    if (!("id" in resultado)) {
      setFalhaNoEnvio(resultado.erro ?? "O servidor não conseguiu registar o pedido.");
      return;
    }

    trackSimulatorOrderConfirmed({
      service: formData.serviceType ?? undefined,
      name: formData.receiver?.name ?? undefined,
      phone: formData.receiver?.phone ?? undefined,
      email: formData.receiver?.email ?? undefined,
      city: formData.address?.city ?? formData.originAddress?.city,
      simulatorData: { orderId: resultado.id, serviceType: formData.serviceType },
    });
    contarPedidoNoGoogleAds(resultado.id);

    setEmailDoLink(resultado.emailDoLink);
    setContaGuardada(resultado.contaGuardada);
    setTokenDoPedido(resultado.acessoToken);
    setFoiAosEscolhidos(resultado.parceirosEscolhidos);
    setNoNovoModelo(resultado.novoModelo);
    setSuccessOrderId(resultado.id);
    // Enviado: o rascunho já não é de nada, e não pode voltar a abrir-se.
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // silencioso
    }
  };

  const handleReset = () => {
    setFormData({ precisaFatura: false });
    setEscolhaDaMudanca(null);
    setSemListaNaMudanca(false);
    setFoiAosEscolhidos(0);
    setRecuperado(null);
    setSuccessOrderId(null);
    setEmailDoLink(null);
    setTokenDoPedido(null);
    setFalhaNoEnvio(null);
    fotosJaEnviadas.current.clear();
    passosContados.current.clear();
    setPasso("analise");
    setFotosFeitas(0);
    setPhase(1);
    setAddressValue("");
    setError(null);

    // Limpar TODOS os localStorage keys (novos e antigos)
    localStorage.removeItem(DRAFT_KEY);
    localStorage.removeItem("clyon_simulator_form_draft");
    localStorage.removeItem("clyon_simulator_draft");

    // Limpar também qualquer outra chave do simulador antigo
    Object.keys(localStorage).forEach(key => {
      if (key.includes("simulador") || key.includes("simulator")) {
        localStorage.removeItem(key);
      }
    });
  };

  // O link do pedido, para o botão e para o WhatsApp (d53): o endereço deste site.
  const linkDoPedido =
    tokenDoPedido && typeof window !== "undefined" ? `${window.location.origin}/pedido/${tokenDoPedido}` : null;

  // Success Screen
  if (successOrderId) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-gradient-to-br from-blue-50 via-white to-blue-50 px-4 py-6 sm:py-10 flex items-center">
        <div className="mx-auto w-full max-w-md">
          {/* Success Icon */}
          <div className="flex justify-center mb-4 sm:mb-5">
            <div className="relative">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-400 to-cyan-400 rounded-full blur-md opacity-40 animate-pulse" />
              <div className="relative w-14 h-14 sm:w-16 sm:h-16 bg-gradient-to-br from-green-400 to-green-500 rounded-full flex items-center justify-center shadow-lg">
                <CheckCircle className="w-7 h-7 sm:w-8 sm:h-8 text-white" />
              </div>
            </div>
          </div>

          {/* Title */}
          <div className="text-center mb-5">
            <h1 className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-blue-600 to-cyan-600 bg-clip-text text-transparent leading-tight">
              Pedido enviado
            </h1>
            {successOrderId > 0 && (
              <div className="mt-2 inline-flex items-center gap-1.5">
                <span className="text-sm text-gray-500">Nº</span>
                <span className="inline-block bg-gradient-to-r from-blue-600 to-cyan-600 text-white font-bold text-sm px-3 py-0.5 rounded-full">
                  #{successOrderId}
                </span>
              </div>
            )}
          </div>

          {/* As fotos que não subiram: dizê-lo aqui evita a conversa em que
              o cliente jura que as enviou e a equipa jura que não chegaram. */}
          {fotosNaoEnviadas > 0 && (
            <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <p className="text-sm font-semibold text-amber-900">
                {fotosNaoEnviadas === 1
                  ? "Uma foto não chegou a ser enviada"
                  : `${fotosNaoEnviadas} fotos não chegaram a ser enviadas`}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                O pedido foi registado à mesma. Se puder, envie-as por WhatsApp com o número
                do pedido — ajudam-nos a dar um preço mais certo e evitam uma visita.
              </p>
              <a
                href={`${WHATSAPP_DA_CLYON}?text=${encodeURIComponent(
                  `Olá! Envio as fotos do pedido${successOrderId > 0 ? ` #${successOrderId}` : ""}.`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center justify-center rounded-xl bg-[#25D366] px-4 py-2 text-sm font-semibold text-whatsapp-tinta"
              >
                Enviar fotos por WhatsApp
              </a>
            </div>
          )}

          {/*
            O QUE ACONTECE AGORA — e não "a equipa CLYON vai avaliar".
            Dizia-se "A equipa CLYON vai avaliar o pedido em breve e entrar em
            contacto por telefone ou email". Três coisas erradas numa frase: a
            CLYON não avalia nem executa, quem responde são os profissionais; o
            contacto não é um telefonema da CLYON, são propostas; e "em breve"
            não é prazo nenhum.

            E também não "Profissionais da sua zona receberam o pedido": neste
            instante ainda não receberam. O pedido espera que a CLYON confira a
            informação e carregue em "Enviar aos profissionais" (ver o portão
            da análise em api/simulador/pedido). Conferir não é orçamentar —
            o preço continua a ser dos profissionais.
          */}
          <ol className="mb-5 list-none space-y-4 rounded-2xl border border-[#E2EEF3] bg-white p-5 shadow-sm">
            {[
              {
                Icone: CheckCircle,
                cor: "text-green-600",
                // Os textos vêm de textos-do-pedido.ts — os mesmos que a app recebe (S12).
                // Numa mudança enviada logo aos escolhidos, os passos dessa (10-11-2026).
                ...passosDepoisDeEnviar[0],
                ...(foiAosEscolhidos > 0 ? passosDaMudancaComEscolha(foiAosEscolhidos, momentoDoModelo)[0] : {}),
              },
              {
                Icone: Clock,
                cor: "text-acao",
                ...passosDepoisDeEnviar[1],
                ...(foiAosEscolhidos > 0 ? passosDaMudancaComEscolha(foiAosEscolhidos, momentoDoModelo)[1] : {}),
              },
              /*
                «SÓ PAGA DEPOIS DE CONFIRMAR QUE FICOU FEITO» SAIU — 29-09-2026.
                Os pedidos do simulador pagam-se pela plataforma: a referência
                chega depois de aceitar, e é o PROFISSIONAL que só recebe depois
                da confirmação. Ver `pagamento-na-plataforma.ts`.
              */
              {
                Icone: ShieldCheck,
                cor: "text-acao",
                ...passosDepoisDeEnviar[2],
              },
            ].map(({ Icone, cor, titulo, texto }) => (
              <li key={titulo} className="flex items-start gap-3">
                <Icone className={`mt-0.5 h-5 w-5 shrink-0 ${cor}`} aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-tinta">{titulo}</p>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-tinta-fraca">{texto}</p>
                </div>
              </li>
            ))}
          </ol>

          {/*
            ONDE É QUE ELE VÊ AS PROPOSTAS.
            Este ecrã acabava num botão "Novo pedido" — um beco, no instante de
            maior intenção da visita inteira.

            O convite à conta não é promocional, é funcional: `/conta` encontra
            os pedidos pelo EMAIL DA SESSÃO. Entrando com o mesmo email que
            acabou de escrever, o pedido já lá está — não há nada a ligar nem a
            registar. E a quem já entrou não se pede nada: mostra-se a porta.
          */}
          {/*
            O PEDIDO NA MÃO — 16-11-2026 (d53). A rota devolve sempre o link ao
            próprio: o botão principal abre o pedido já, sem esperar por email
            nem por conta. A quem não deu email, o link guarda-se no WhatsApp
            (a conversa com a CLYON, com o n.º e o link). A conta fica por baixo.
          */}
          {linkDoPedido && (
            <div className="mb-4 space-y-2.5">
              <a href={linkDoPedido} className="site-btn-primary flex w-full items-center justify-center py-3.5 text-sm">
                Abrir o meu pedido
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </a>
              {/*
                O LINK GUARDA-SE NO TELEMÓVEL DELE, NÃO NUMA CONVERSA — d53, revisão
                da Segurança (16-11-2026). Um «wa.me?text=» com o token deixava-o
                em claro na base das conversas, à equipa, à Vitória, ao tradutor e
                à Meta. Partilhar (o menu do telemóvel) ou copiar, só do lado dele.
              */}
              {!emailParaMaisTarde && <GuardarOLink url={linkDoPedido} />}
              {emailParaMaisTarde && !session?.user && !contaGuardada && (
                <p className="text-center text-[13px] leading-relaxed text-tinta-fraca">
                  Quando chegar a 1.ª proposta, enviamos-lhe uma ligação nova por email.
                </p>
              )}
            </div>
          )}

          {session?.user ? (
            <a
              href="/conta"
              className={`${linkDoPedido ? "site-btn-secondary" : "site-btn-primary"} flex w-full items-center justify-center py-3.5 text-sm`}
            >
              Ver o pedido na minha conta
              <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
            </a>
          ) : (
            <div className="rounded-2xl border border-[#E2EEF3] bg-[#F4F8FB] p-5">
              {contaGuardada && (
                <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-[13px] leading-relaxed text-emerald-900">
                  Os seus dados ficaram guardados numa conta CLYON com{" "}
                  <span className="font-semibold">{contaGuardada}</span>. Para entrar, use o botão em baixo: com o
                  Google, ou com uma ligação que lhe mandamos para este email.
                </p>
              )}
              <p className="text-sm font-semibold text-tinta">Acompanhe as propostas num só sítio</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-tinta-fraca">
                Entre com o Google usando{" "}
                {emailDoPedido ? (
                  <span className="font-semibold text-tinta">{emailDoPedido}</span>
                ) : (
                  "o mesmo email que indicou"
                )}{" "}
                e este pedido já lá está. Nada para preencher, nada para decorar.
              </p>
              <a
                href="/entrar"
                className={`${linkDoPedido ? "site-btn-secondary" : "site-btn-primary"} mt-4 flex w-full items-center justify-center py-3.5 text-sm`}
              >
                Entrar com o Google
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          )}

          {/*
            O caminho de quem não quer conta nenhuma — e continua a ser válido.

            O email só se promete quando o servidor diz que o vai mandar
            (`emailDoLink` na resposta). Prometia-se a toda a gente, com email
            ou sem ele. Sem email, as propostas chegam pelo telefone: é a
            CLYON que lhas manda por WhatsApp, a partir do backoffice.
          */}
          <p className="mt-4 flex items-start gap-2 text-[13px] leading-relaxed text-tinta-fraca">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-tinta-fraca" aria-hidden="true" />
            <span>
              {emailDoLink ? (
                <>
                  Sem conta também funciona: vai a caminho um email para{" "}
                  <span className="font-semibold text-tinta">{emailDoLink}</span> com a ligação deste
                  pedido.
                </>
              ) : emailParaMaisTarde ? (
                <>
                  A ligação deste pedido segue por email para{" "}
                  <span className="font-semibold text-tinta">{emailParaMaisTarde}</span> quando o
                  pedido for enviado aos parceiros.
                </>
              ) : (
                <>
                  Sem email, as propostas chegam-lhe por WhatsApp ou por telefone, no número que
                  indicou.
                </>
              )}{" "}
              Guarde o número{" "}
              <span className="font-mono font-semibold text-tinta">#{successOrderId}</span>.
            </span>
          </p>

          <button
            onClick={handleReset}
            className="mt-5 w-full cursor-pointer border-none bg-transparent py-3 text-sm font-medium text-tinta-fraca underline underline-offset-4 transition-colors hover:text-acao"
          >
            Fazer outro pedido
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#F7FBFF] to-white py-3 px-3 sm:py-6 sm:px-4">
      <div className="max-w-7xl mx-auto">
        {/* Barra de progresso — % concluído */}
        <div className="mx-auto mb-3 sm:mb-5 max-w-md">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-medium text-slate-500">Passo {phase} de {PHASES.length}</span>
            <span className="text-[11px] sm:text-xs font-semibold text-acao">
              {Math.round((phase / PHASES.length) * 100)}% concluído
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-cyan-600 transition-all duration-500"
              style={{ width: `${(phase / PHASES.length) * 100}%` }}
            />
          </div>
        </div>

        {/* Progress Indicator — versão mobile mostra só ícones, versão desktop com labels */}
        <div className="flex items-center justify-center gap-1 sm:gap-3 mb-4 sm:mb-8 w-full overflow-hidden">
          {PHASES.map((phaseName, idx) => {
            const phaseNum = idx + 1;
            const isActive = phaseNum === phase;
            const isCompleted = phaseNum < phase || (phaseNum === 1 && isPhase1Valid()) || (phaseNum === 2 && isPhase2Valid()) || (phaseNum === 3 && isPhase3Valid());

            return (
              <div key={phaseNum} className="flex items-center min-w-0 shrink">
                <div className="flex items-center gap-1 sm:gap-2 min-w-0 shrink">
                  <div
                    className={`w-7 h-7 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-semibold text-xs sm:text-sm transition-colors shrink-0 ${
                      isActive
                        ? "bg-acao text-white"
                        : isCompleted
                          ? "bg-green-600 text-white"
                          : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {isCompleted && phaseNum < phase ? "✓" : phaseNum}
                  </div>
                  {/* Em mobile só o passo activo mostra label */}
                  <p className={`text-[11px] sm:text-sm text-gray-600 leading-tight break-words min-w-0 ${isActive ? "block" : "hidden sm:block"}`}>{phaseName}</p>
                </div>
                {idx < PHASES.length - 1 && (
                  <div className={`w-3 sm:w-10 h-1 mx-1 sm:mx-2 shrink-0 rounded-full ${isCompleted ? "bg-green-600" : "bg-gray-300"}`} />
                )}
              </div>
            );
          })}
        </div>

        {recuperado ? (
          <div className="mx-auto mb-4 flex max-w-3xl flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-900">
            <span>
              Recuperámos o que tinha começado a preencher.
              {recuperado.fotos > 0
                ? ` As ${recuperado.fotos === 1 ? "fotografia tem" : "fotografias têm"} de ser escolhidas outra vez.`
                : ""}
            </span>
            <button type="button" onClick={handleReset} className="font-semibold underline underline-offset-2">
              Começar de novo
            </button>
          </div>
        ) : null}

        {/* Main Content - 2 Columns on Desktop, 1 on Mobile */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Form Section - 2 columns on desktop */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-3 sm:p-6 space-y-4 sm:space-y-6">
              {/* Phase 1: Service */}
              {phase === 1 && (
                <Phase1Service
                  formData={formData}
                  updateField={updateField}
                />
              )}

              {/* Phase 2: Location & Access */}
              {phase === 2 && (
                <Phase2Location
                  formData={formData}
                  addressValue={addressValue}
                  setAddressValue={escreverAMorada}
                  onAddressSelect={handleAddressSelect}
                  onDistanceCalculated={handleDistanceCalculated}
                  updateField={updateField}
                  onOriginSelect={handleOriginSelect}
                  onDestinationSelect={handleDestinationSelect}
                  onMovingDistanceCalculated={handleMovingDistanceCalculated}
                  updateOriginAccess={updateOriginAccess}
                  updateDestinationAccess={updateDestinationAccess}
                  showValidationErrors={phase2Attempted}
                />
              )}

              {/* A lista de parceiros numa mudança, antes do contacto (10-11-2026). */}
              {aMostrarALista && (
                <ParceirosDaMudanca
                  origem={formData.originAddress}
                  destino={formData.destinationAddress}
                  tipologia={formData.tipologia}
                  origemAcesso={formData.originAccess}
                  destinoAcesso={formData.destinationAccess}
                  inicial={null}
                  onPedir={(e) => {
                    setEscolhaDaMudanca(e);
                    setFalhaNoEnvio(null);
                  }}
                  onSemLista={() => setSemListaNaMudanca(true)}
                />
              )}

              {/* A escolha feita, por cima do contacto: dá para a mudar. */}
              {phase === 3 && !isAnalyzing && escolhaDaMudanca && formData.serviceType === "mudanca" && (
                <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
                  Vai pedir orçamento a {escolhaDaMudanca.nomes.join(", ")} (equipa de {escolhaDaMudanca.pessoas}).{" "}
                  <button
                    type="button"
                    onClick={() => setEscolhaDaMudanca(null)}
                    className="font-semibold underline underline-offset-2"
                  >
                    Mudar a escolha
                  </button>
                </div>
              )}

              {/* Phase 3: Contact & Review — escondido durante o envio (loading) */}
              {phase === 3 && !isAnalyzing && !aMostrarALista && (
                <Phase3Contact
                  formData={formData}
                  updateField={updateField}
                  session={session}
                  showValidationErrors={phase3Attempted}
                  recomendados={recomendadoNaFase3}
                />
              )}

              {/* Loading de envio — contagem regressiva de 20s até ao sucesso */}
              {phase === 3 && isAnalyzing && (
                <div className="flex flex-col items-center justify-center py-12 text-center sm:py-16">
                  <div className="relative mb-6">
                    <div className="absolute inset-0 rounded-full bg-cyan-400/30 blur-xl animate-pulse" />
                    <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-cyan-500 to-cyan-600 shadow-lg">
                      <Loader2 className="h-10 w-10 animate-spin text-white" aria-hidden="true" />
                    </div>
                  </div>
                  <h3 className="text-xl font-bold text-tinta">A enviar o seu pedido</h3>
                  <p className="mt-1.5 max-w-sm text-sm text-tinta-fraca">
                    Não feche esta página.
                  </p>

                  {/*
                    Os passos a sério, anunciados a quem não vê o ecrã.
                    `aria-live="polite"` faz o leitor ler cada mudança sem
                    interromper o que estiver a dizer.
                  */}
                  <ol
                    aria-live="polite"
                    className="mt-7 w-full max-w-xs list-none space-y-3 p-0 text-left"
                  >
                    {passosVisiveis.map(({ id, texto }, i) => {
                      const actual = passosVisiveis.findIndex((x) => x.id === passo);
                      const feito = i < actual;
                      const agora = i === actual;
                      return (
                        <li key={id} className="flex items-center gap-3">
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                              feito ? "bg-green-600" : agora ? "bg-acao" : "bg-slate-200"
                            }`}
                          >
                            {feito ? (
                              <CheckCircle className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                            ) : agora ? (
                              <Loader2 className="h-3 w-3 animate-spin text-white" aria-hidden="true" />
                            ) : null}
                          </span>
                          <span
                            className={`text-sm ${
                              agora ? "font-semibold text-tinta" : feito ? "text-tinta-fraca" : "text-slate-400"
                            }`}
                          >
                            {texto}
                            {id === "fotos" && totalDeFotos > 0 && (
                              <span className="ml-1.5 tabular-nums text-tinta-fraca">
                                {fotosFeitas}/{totalDeFotos}
                              </span>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ol>

                  {/*
                    Uma linha, e não um carrossel.
                    A espera passou de 20 segundos encenados para o tempo real
                    do trabalho — poucos segundos sem fotografias. Num carrossel
                    ninguém chegaria ao segundo cartão. O que a CLYON tem para
                    dizer está no ecrã seguinte, onde a pessoa fica mesmo.
                  */}
                  <p className="mt-7 flex max-w-xs items-start gap-2 text-left text-[13px] leading-relaxed text-tinta-fraca">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-acao" aria-hidden="true" />
                    O pedido não o compromete a nada. Só paga se aceitar uma proposta.
                  </p>
                </div>
              )}

              {/* Error Message */}
              {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <p className="text-sm text-red-800">{error}</p>
                </div>
              )}

              {/* O pedido não ficou gravado. Tudo o que foi escrito continua
                  no formulário por cima; daqui sai-se de duas maneiras. */}
              {phase === 3 && !isAnalyzing && falhaNoEnvio && (
                <div
                  ref={caixaDaFalha}
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 p-4"
                >
                  <p className="text-sm font-semibold text-red-900">Não foi possível enviar o pedido.</p>
                  <p className="mt-1 text-sm text-red-800">{falhaNoEnvio}</p>
                  <p className="mt-1 text-xs text-red-800">
                    O que preencheu não se perdeu. Tente outra vez, ou envie-nos o pedido por WhatsApp.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAnalyze}
                      className="min-h-[44px] rounded-xl bg-acao px-5 text-sm font-semibold text-white transition-colors hover:bg-acao-hover"
                    >
                      Tentar outra vez
                    </button>
                    <a
                      href={`${WHATSAPP_CLYON}?text=${encodeURIComponent(
                        "Olá! Tentei enviar um pedido pelo simulador do site e não consegui.",
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-whatsapp-tinta"
                    >
                      Enviar por WhatsApp
                    </a>
                  </div>
                </div>
              )}

              {/* Navigation Buttons — escondidos durante o envio */}
              {!isAnalyzing && (
                <div className="flex gap-4 pt-4 border-t border-gray-200">
                  {phase > 1 && (
                    <button
                      onClick={() => setPhase(phase - 1)}
                      className="flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg shadow-sm hover:shadow-md transition-all duration-200 active:scale-95"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      Anterior
                    </button>
                  )}

                  {phase === 1 && !canProceedToPhase2 && faltaNaFase1.length > 0 && (
                    <p className="ml-auto self-center text-xs font-medium text-red-600 text-right">
                      Falta preencher: {faltaNaFase1.join(", ")}.
                    </p>
                  )}
                  {phase < 3 && (
                    <button
                      onClick={() => {
                        if (phase === 1) {
                          // Avança de fase 1 (serviço) para fase 2 (local)
                          contarPasso("passo_2");
                        } else if (phase === 2) {
                          // Marcar tentativa para mostrar erros de validação
                          if (!canProceedToPhase3) {
                            setPhase2Attempted(true);
                            return;
                          }
                          setPhase2Attempted(false);
                          contarPasso("passo_3");
                          trackSimulatorContact({
                            service: formData.serviceType ?? undefined,
                          });
                        }
                        setPhase(phase + 1);
                      }}
                      disabled={!canProceedToPhase2}
                      className={`${phase === 1 && !canProceedToPhase2 ? "" : "ml-auto "}flex items-center gap-2 px-6 py-2.5 text-sm font-semibold bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-700 hover:to-blue-600 disabled:bg-gray-300 text-white rounded-lg shadow-md hover:shadow-lg hover:scale-105 transition-all duration-200 active:scale-95`}
                    >
                      Seguinte
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}

                  {phase === 3 && !aMostrarALista && (
                    <div className="ml-auto flex flex-col items-end gap-2">
                      {/* Um botão cinzento sem explicação é um beco.
                          A pessoa vê que não pode avançar, não vê porquê, e
                          quem não descobre fecha o separador. */}
                      {/*
                        DUAS LINHAS, DUAS CORES.

                        O vermelho impede: enquanto lá estiver, o botão não
                        envia. O dourado não impede nada — diz o que se perde
                        ao saltar, e fica ao lado de um botão que funciona.

                        Juntá-las numa só ensinava a pessoa a ler nenhuma: se
                        metade da lista bloqueia e a outra metade não, a lista
                        deixa de querer dizer alguma coisa.
                      */}
                      {!canAnalyze && faltaNaFase3.length > 0 && (
                        <p className="text-xs font-medium text-red-600">
                          Falta preencher: {faltaNaFase3.join(", ")}.
                        </p>
                      )}
                      {faltaParaSeguirJa && faltaParaSeguirJa.length > 0 && (
                        <p className="text-xs font-medium text-amber-700">
                          Para seguir já para os parceiros, falta: {faltaParaSeguirJa.join(", ")}.
                        </p>
                      )}
                      {canAnalyze && recomendadoNaFase3.length > 0 && (
                        <p className="text-xs font-medium text-amber-700">
                          Pode enviar, mas fica a faltar {recomendadoNaFase3.join(", ")}.
                        </p>
                      )}
                      <button
                        onClick={handleAnalyze}
                        disabled={!canAnalyze}
                        className="flex items-center gap-2 px-6 py-3 bg-acao hover:bg-acao-hover disabled:bg-gray-400 text-white font-semibold rounded-xl transition-colors min-w-[200px] justify-center"
                      >
                        Enviar Pedido
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Summary Sidebar - só no desktop (escondido no telemóvel) */}
          <div className="hidden lg:col-span-1 lg:block">
            <div className="sticky top-8">
              <OrderSummaryCard
                order={formData}
                onEdit={() => setPhase(1)}
              />
              <PedidoDeEmpresaCard />
            </div>
          </div>

          {/*
            No telemóvel a barra lateral inteira está escondida, e com ela ia o
            cartão das empresas. Metade de quem abre o simulador abre-o no
            telefone: aqui ele volta, no fim do formulário, onde quem desistiu
            de preencher ainda o encontra.
          */}
          <div className="lg:hidden">
            <PedidoDeEmpresaCard />
          </div>
        </div>
      </div>
    </div>
  );
}

// Phase 1 Component
function Phase1Service({
  formData,
  updateField,
}: {
  formData: FormState;
  updateField: (field: string, value: unknown) => void;
}) {
  /*
   * «PARECE UM ESVAZIAMENTO» — 15-11-2026 (d43). Mais de 8 peças, 3 ou mais
   * divisões, ou palavras como «casa toda», «herança», «armazém»: pergunta-se
   * uma vez, e a pessoa decide. «Não» fica até mudar de serviço.
   */
  const [semEsvaziamento, setSemEsvaziamento] = useState<string | null>(null);
  const pecasDaLista = pecasDosMoveis(formData) || parseInt(formData.quantityExact ?? "", 10) || 0;
  const esvaziamentoSugerido =
    semEsvaziamento === formData.serviceType
      ? null
      : pareceUmEsvaziamento({ servico: formData.serviceType, pecas: pecasDaLista, texto: formData.description });

  /*
   * UM SÓ CARTÃO PARA O ESVAZIAMENTO DE CASA OU APARTAMENTO — d4, 23-11-2026.
   * Dois cartões quase iguais faziam hesitar no telemóvel. O de apartamento
   * sai da lista; o de casa passa a dizer os dois, e acende também quando o
   * link antigo (`?servico=esvaziamento-apartamento`) já escolheu o apartamento.
   */
  const services = SERVICOS_PUBLICOS.map((category) => ({
    id: category.id as ServiceType,
    label: category.id === "esvaziamento_casa" ? "Esvaziamento de casa ou apartamento" : category.label,
    icon: category.emoji,
  })).filter((s) => s.id !== "esvaziamento_apartamento");
  const cartaoAceso: ServiceType | undefined =
    formData.serviceType === "esvaziamento_apartamento" ? ("esvaziamento_casa" as ServiceType) : formData.serviceType;

  /*
   * DESCER À PRIMEIRA PERGUNTA — d4, 23-11-2026. No telemóvel, tocar num
   * serviço não mudava nada à vista: as perguntas ficavam abaixo do ecrã. Ao
   * escolher (ou ao abrir com `?servico=`), a página desce até elas.
   */
  const descerAPergunta = useRef(false);
  const primeiraPergunta = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (servicoDaLigacao(window.location.search)) descerAPergunta.current = true;
  }, []);
  useEffect(() => {
    if (!formData.serviceType || !descerAPergunta.current) return;
    descerAPergunta.current = false;
    const t = setTimeout(() => primeiraPergunta.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 120);
    return () => clearTimeout(t);
  }, [formData.serviceType]);

  return (
    <div className="space-y-3 sm:space-y-4">
      {/*
        O <h1> da página.

        O /simulador não tinha nenhum — o único <h1> do ficheiro está no ecrã
        de SUCESSO ("Pedido enviado"), que só existe depois de o pedido seguir.
        Ou seja: enquanto a página faz o trabalho dela, não tem título de nível
        1, e a estrutura de cabeçalhos começa num <h2>.

        Fica invisível (`sr-only`) de propósito: o desenho desta página é uma
        sequência de passos e um título grande por cima roubava-lhe espaço no
        telemóvel. Quem navega por cabeçalhos passa a ter por onde entrar, e o
        <h2> abaixo deixa de estar pendurado em nada.
      */}
      <h1 className="sr-only">Simulador de preços CLYON</h1>

      {/* Header */}
      <div>
        <h2 className="text-lg sm:text-xl font-bold text-slate-900">
          Que serviço precisa?
        </h2>
        <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 sm:mt-1">
          Escolha o serviço e adicione detalhes.
        </p>
      </div>

      {/* Service Cards */}
      <ServiceTypeCards
        services={services}
        selected={cartaoAceso}
        onSelect={(serviceType) => {
          if (serviceType !== formData.serviceType) descerAPergunta.current = true;
          updateField("serviceType", serviceType);
          // A garagem e a cave não perguntam o andar (29-10-2026): ficam no rés-do-chão.
          if (PERGUNTAS_DO_ESPACO[serviceType] && !PERGUNTAS_DO_ESPACO[serviceType].perguntaOAndar) {
            updateField("floor", "rés-do-chão");
            updateField("hasElevator", "");
          }
        }}
      />

      {/* O preço de referência, com o IVA ao lado — o mesmo da app (S13, 29-10-2026);
          desde 03-11-2026 (d1) pelo mesmo caminho da R12: o entulho pela quantidade, o acesso, o porquê. */}
      <PrecoDeReferencia servico={formData.serviceType} formulario={formData} />

      {/* Onde a página desce ao escolher o serviço (d4): a primeira pergunta. */}
      <div ref={primeiraPergunta} className="scroll-mt-16" aria-hidden="true" />

      {/* Garagem, sótão e cave (29-10-2026): as perguntas próprias, que escrevem na descrição. */}
      {eEsvaziamentoDeEspaco(formData.serviceType) && (
        <PerguntasDoEspaco
          servico={formData.serviceType as string}
          volume={formData.volumeTier}
          acesso={formData.acessoDoEspaco}
          coisas={formData.coisasDoEspaco}
          onVolume={(v) => {
            updateField("volumeTier", v);
            updateField("quantityExact", undefined);
            updateField("description", comLinha(formData.description, "Quantidade", linhaDaQuantidade(v)));
          }}
          onAcesso={(v) => {
            updateField("acessoDoEspaco", v);
            updateField("description", comLinha(formData.description, "Acesso: ", linhaDoAcesso(formData.serviceType as string, v)));
          }}
          onCoisas={(v) => {
            updateField("coisasDoEspaco", v);
            updateField("description", comLinha(formData.description, "No espaço há: ", linhaDasCoisas(formData.serviceType as string, v)));
          }}
        />
      )}

      {/* Armazém, escritório ou loja (d43, 15-11-2026): o espaço e o «fora de horas», que escrevem na descrição. */}
      {formData.serviceType === ESVAZIAMENTO_DE_EMPRESA && (
        <PerguntasDaEmpresa
          espaco={formData.espacoDaEmpresa}
          foraDeHoras={formData.foraDeHoras}
          onEspaco={(v) => {
            updateField("espacoDaEmpresa", v);
            updateField("description", comOEspacoDaEmpresa(formData.description, v));
          }}
          onForaDeHoras={(v) => {
            updateField("foraDeHoras", v);
            updateField("description", comOsPedidosDaEmpresa(formData.description, { foraDeHoras: v }));
          }}
        />
      )}

      {/* A montagem e desmontagem de móveis (d132, 26-11-2026): a operação, as peças pela tabela, os extras. */}
      {formData.serviceType === "montagem_moveis" && (
        <PerguntasDaMontagem
          operacao={formData.operacaoDaMontagem}
          pecas={formData.pecasDaMontagem}
          fixarAParede={formData.fixarAParede}
          retirarEmbalagens={formData.retirarEmbalagens}
          cozinha={formData.cozinhaNaMontagem}
          onOperacao={(v) => updateField("operacaoDaMontagem", v)}
          onPecas={(p) => updateField("pecasDaMontagem", p)}
          onFixarAParede={(n) => updateField("fixarAParede", n)}
          onRetirarEmbalagens={(v) => updateField("retirarEmbalagens", v)}
          onCozinha={(v) => updateField("cozinhaNaMontagem", v)}
        />
      )}

      {/* Entulho Details (conditional) */}
      {formData.serviceType === "recolha_entulho" && (
        <EntulhoDetails
          state={formData.entulhoState}
          quantity={formData.entulhoQuantidade}
          quantidadeEnsacados={formData.entulhoQuantidadeEnsacados}
          quantidadePorEnsacar={formData.entulhoQuantidadePorEnsacar}
          quantidadeBigBags={formData.entulhoQuantidadeBigBags}
          volume={formData.entulhoVolume}
          onStateChange={(state) => updateField("entulhoState", state)}
          onQuantityChange={(quantity) => {
            updateField("entulhoQuantidade", quantity);
            // Número exato limpa a estimativa por volume e a incerteza.
            updateField("entulhoVolume", undefined);
            if (quantity) updateField("entulhoQuantidadeIncerta", false);
          }}
          onVolumeChange={(vol) => {
            updateField("entulhoVolume", vol);
            // Conversão escondida do cliente: cada tier de volume → nº de sacos
            // (`SACOS_POR_CARGA`, a mesma da app e do pedido desde 03-11-2026).
            if (vol === "incerto") {
              updateField("entulhoQuantidadeIncerta", true);
              updateField("entulhoQuantidade", "");
            } else {
              updateField("entulhoQuantidadeIncerta", false);
              updateField("entulhoQuantidade", String(SACOS_POR_CARGA[vol] ?? ""));
            }
          }}
          onQuantidadeEnsacadosChange={(q) => {
            updateField("entulhoQuantidadeEnsacados", q);
            // Combinar misto: total = ensacados + por ensacar
            const total = (parseInt(q) || 0) + (parseInt(formData.entulhoQuantidadePorEnsacar ?? "0") || 0);
            if (total > 0) updateField("entulhoQuantidade", String(total));
          }}
          onQuantidadePorEnsacarChange={(q) => {
            updateField("entulhoQuantidadePorEnsacar", q);
            const total = (parseInt(formData.entulhoQuantidadeEnsacados ?? "0") || 0) + (parseInt(q) || 0);
            if (total > 0) updateField("entulhoQuantidade", String(total));
          }}
          onQuantidadeBigBagsChange={(q) => {
            updateField("entulhoQuantidadeBigBags", q);
            // Conversão escondida do cliente: 1 big bag = SACOS_POR_BIG_BAG sacos (38, regra do dono a 06-10-2026).
            // O motor de preços recebe sempre sacos em entulhoQuantidade.
            const sacos = sacosDeBigBags(parseInt(q.replace(/[^\d]/g, "")) || 0);
            updateField("entulhoQuantidade", sacos > 0 ? String(sacos) : "");
          }}
        />
      )}

      {/* Seletor Carga vs Item — apenas para recolha de móveis */}
      {formData.serviceType === "recolha_moveis" && (
        <MovelItemSelector
          mode={formData.movelMode}
          pequeno={formData.movelItemsPequeno ?? 0}
          medio={formData.movelItemsMedio ?? 0}
          grande={formData.movelItemsGrande ?? 0}
          onModeChange={(m) => {
            updateField("movelMode", m);
            if (m === "item") {
              // Limpa campos de volume ao entrar no modo item
              updateField("volumeTier", undefined);
              updateField("quantityExact", undefined);
            } else {
              // Limpa campos de item ao voltar ao modo carga
              updateField("movelItemsPequeno", 0);
              updateField("movelItemsMedio", 0);
              updateField("movelItemsGrande", 0);
              updateField("description", comLinhaDasPecas(formData.description, ""));
            }
          }}
          onPequenoChange={(n) => {
            updateField("movelItemsPequeno", n);
            const total = n + (formData.movelItemsMedio ?? 0) + (formData.movelItemsGrande ?? 0);
            updateField("quantityExact", total > 0 ? String(total) : undefined);
            // A linha das peças na descrição, como o modo por volume (11-11-2026).
            updateField("description", comLinhaDasPecas(formData.description, linhaDasPecas(n, formData.movelItemsMedio ?? 0, formData.movelItemsGrande ?? 0)));
          }}
          onMedioChange={(n) => {
            updateField("movelItemsMedio", n);
            const total = (formData.movelItemsPequeno ?? 0) + n + (formData.movelItemsGrande ?? 0);
            updateField("quantityExact", total > 0 ? String(total) : undefined);
            updateField("description", comLinhaDasPecas(formData.description, linhaDasPecas(formData.movelItemsPequeno ?? 0, n, formData.movelItemsGrande ?? 0)));
          }}
          onGrandeChange={(n) => {
            updateField("movelItemsGrande", n);
            const total = (formData.movelItemsPequeno ?? 0) + (formData.movelItemsMedio ?? 0) + n;
            updateField("quantityExact", total > 0 ? String(total) : undefined);
            updateField("description", comLinhaDasPecas(formData.description, linhaDasPecas(formData.movelItemsPequeno ?? 0, formData.movelItemsMedio ?? 0, n)));
          }}
        />
      )}

      {/* Quantidade (volume) — categorias onde "quanto enche" é a pergunta certa.
          Entulho tem o seu próprio seletor acima; recolha_moveis usa MovelItemSelector no modo carga. */}
      {["recolha_moveis", "recolha_monos", "esvaziamento_casa", "esvaziamento_apartamento", ESVAZIAMENTO_DE_EMPRESA].includes(
        formData.serviceType ?? "",
      ) && formData.movelMode !== "item" && (
        <VolumeQuantitySelector
          volume={formData.volumeTier}
          exactValue={formData.quantityExact}
          exactLabel="Sei a quantidade exata"
          exactPlaceholder={
            formData.serviceType === "esvaziamento_casa" || formData.serviceType === "esvaziamento_apartamento"
              ? "Ex.: 3 divisões"
              : "Ex.: 5 móveis"
          }
          onVolumeChange={(vol) => {
            updateField("volumeTier", vol);
            const labels: Record<string, string> = {
              carrinha: "Enche uma carrinha (poucos itens)",
              camiao_caixa: "Enche a caixa de um camião (volume médio)",
              camiao_lixo: "Enche um camião (grande volume)",
              incerto: "Quantidade incerta — a confirmar com o parceiro",
            };
            updateField("quantityExact", undefined);
            const label = `Quantidade estimada: ${labels[vol]}.`;
            const rest = (formData.description ?? "").replace(/^Quantidade( estimada)?:.*\n?/, "");
            updateField("description", [label, rest].filter(Boolean).join("\n").trim());
          }}
          onExactChange={(value) => {
            updateField("quantityExact", value);
            updateField("volumeTier", undefined);
            const label = value ? `Quantidade: ${value}.` : "";
            const rest = (formData.description ?? "").replace(/^Quantidade( estimada)?:.*\n?/, "");
            updateField("description", [label, rest].filter(Boolean).join("\n").trim());
          }}
        />
      )}


      {/* Desmontar antes de levar (d132): as peças pela tabela da montagem, à parte da recolha. */}
      {(formData.serviceType === "recolha_moveis" || formData.serviceType === "recolha_monos") && (
        <PecasADesmontar servico={formData.serviceType} pecas={formData.desmontarPecas} onPecas={(p) => updateField("desmontarPecas", p)} />
      )}

      {/* Order Details with integrated upload */}
      <CompactOrderDetails
        description={formData.description}
        files={formData.files || []}
        onDescriptionChange={(description) => updateField("description", description)}
        onFilesAdd={(files) => updateField("files", [...(formData.files || []), ...files])}
        onFileRemove={(id) => updateField("files", (formData.files || []).filter(f => f.id !== id))}
        maxFiles={10}
        maxSizeMB={50}
        dicaDasFotos={eEsvaziamentoDeEspaco(formData.serviceType) ? DICA_DAS_FOTOS_DO_ESPACO : undefined}
        descricaoPrecisa={calcularFaltaNaFase1(formData).includes(FALTA_A_DESCRICAO)}
      />

      {esvaziamentoSugerido && (
        <PareceUmEsvaziamento
          para={esvaziamentoSugerido}
          onSim={() => {
            // Passa ao esvaziamento com o que já escreveu; o volume pergunta-se de novo.
            updateField("serviceType", esvaziamentoSugerido);
            updateField("movelMode", undefined);
            updateField("movelItemsPequeno", 0);
            updateField("movelItemsMedio", 0);
            updateField("movelItemsGrande", 0);
          }}
          onNao={() => setSemEsvaziamento(formData.serviceType ?? null)}
        />
      )}
    </div>
  );
}

// ── Selector de andar + elevador + estacionamento reutilizável ──────────────
function AccessFields({
  prefix,
  floor,
  hasElevator,
  parkingDistance,
  difficultAccess,
  onChange,
}: {
  prefix: string;
  floor?: string;
  hasElevator?: string;
  parkingDistance?: string;
  difficultAccess?: boolean;
  onChange: (field: keyof MovingAccess, value: unknown) => void;
}) {
  const selectCls = "clyon-select w-full pl-4 py-3 border border-slate-300 bg-white rounded-xl text-sm font-medium text-slate-900 shadow-sm";
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="sim-andar-rapido" className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">Andar *</label>
          <select id="sim-andar-rapido"
            value={floor || ""}
            onChange={(e) => {
              onChange("floor", e.target.value);
              if (eAoNivelDaRua(e.target.value)) onChange("hasElevator", "");
            }}
            className={selectCls}
          >
            <option value="">Seleccione...</option>
            <option value="rés-do-chão">Rés-do-chão</option>
            <option value="loja">Loja (ao nível da rua)</option>
            <option value="1º">1º Andar</option>
            <option value="2º">2º Andar</option>
            <option value="3º">3º Andar</option>
            <option value="4º+">4º Andar ou superior</option>
          </select>
        </div>

        {floor && !eAoNivelDaRua(floor) && (
          <div className="space-y-1.5">
            <label htmlFor="sim-elevador-rapido" className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">Elevador *</label>
            <select id="sim-elevador-rapido"
              value={hasElevator || ""}
              onChange={(e) => onChange("hasElevator", e.target.value)}
              className={selectCls}
            >
              <option value="">Seleccione...</option>
              <option value="yes">Sim, funciona</option>
              <option value="small">Sim, mas é pequeno</option>
              <option value="no">Não tem</option>
              <option value="unknown">Não sei</option>
            </select>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="sim-estacionamento-rapido" className="block text-xs font-semibold text-gray-700 uppercase tracking-wide">Estacionamento *</label>
        <select id="sim-estacionamento-rapido"
          value={parkingDistance || ""}
          onChange={(e) => onChange("parkingDistance", e.target.value)}
          className={selectCls}
        >
          <option value="">Seleccione...</option>
          <option value="door">Sim, mesmo à porta</option>
          <option value="under_20m">Sim, até 20 metros</option>
          <option value="over_30m">Mais de 30 metros</option>
          <option value="difficult">Estacionamento difícil</option>
          <option value="unknown">Não sei</option>
        </select>
      </div>

      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={!!difficultAccess}
          onChange={(e) => onChange("difficultAccess", e.target.checked)}
          className="rounded border-gray-400 accent-cyan-600"
        />
        {/* d132b: só o acesso — a desmontagem pede-se peça a peça, no «Desmontar e montar no destino». */}
        <span className="text-sm text-gray-700">{CAIXA_DO_ACESSO_DIFICIL}</span>
      </label>
    </div>
  );
}

// Phase 2 Component
function Phase2Location({
  formData,
  addressValue,
  setAddressValue,
  onAddressSelect,
  onDistanceCalculated,
  updateField,
  onOriginSelect,
  onDestinationSelect,
  onMovingDistanceCalculated,
  updateOriginAccess,
  updateDestinationAccess,
  showValidationErrors,
}: {
  formData: FormState;
  addressValue: string;
  setAddressValue: (value: string) => void;
  onAddressSelect: (data: AddressData) => void;
  onDistanceCalculated: (distance: DistanceFromBase, status: DistanceStatus) => void;
  updateField: (field: string, value: unknown) => void;
  onOriginSelect: (data: AddressData) => void;
  onDestinationSelect: (data: AddressData) => void;
  onMovingDistanceCalculated: (distance: MovingDistance, status: DistanceStatus) => void;
  updateOriginAccess: (field: keyof MovingAccess, value: unknown) => void;
  updateDestinationAccess: (field: keyof MovingAccess, value: unknown) => void;
  showValidationErrors?: boolean;
}) {
  const isMudanca = formData.serviceType === "mudanca";

  /*
   * O PREÇO PÚBLICO DAS MUDANÇAS — 11-11-2026. O «desde» dos parceiros da
   * lista (ou a referência), o mesmo que as páginas dizem: lido uma vez,
   * quando o serviço é uma mudança.
   */
  const [precoDasMudancas, setPrecoDasMudancas] = useState<PrecoPublicoDasMudancas>(SEM_PARCEIROS);
  useEffect(() => {
    if (formData.serviceType !== "mudanca") return;
    let vivo = true;
    fetch("/api/mudancas/preco-publico")
      .then((r) => (r.ok ? r.json() : null))
      .then((p: unknown) => {
        // O «desde» de 2 e de 3, e a estimativa de cada casa com a proteção (d7): o número do cartão da lista.
        if (vivo && p) setPrecoDasMudancas(precoPublicoDeFora(p));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [formData.serviceType]);

  // ── Percurso da mudança ─────────────────────────────────────────────────
  const [calcStatus, setCalcStatus] = useState<DistanceStatus>("idle");

  const calcSelectCls = "clyon-select w-full pl-4 py-3 border border-slate-300 bg-white rounded-xl text-sm font-medium text-slate-900 shadow-sm";

  const calcMovingRoute = async () => {
    const origin = formData.originAddress;
    const dest = formData.destinationAddress;
    if (!origin || !dest) return;
    setCalcStatus("calculating");
    try {
      const res = await fetch("/api/maps/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ origin, destination: dest }),
      });
      const data = await res.json();
      if (data.ok) {
        const result: MovingDistance = {
          distanceMeters: data.distanceMeters,
          distanceKm: data.distanceKm,
          durationSeconds: data.durationSeconds,
          durationText: data.durationText,
          calculatedAt: new Date().toISOString(),
        };
        setCalcStatus("calculated");
        onMovingDistanceCalculated(result, "calculated");
      } else {
        // Fallback Haversine
        if (origin.lat && origin.lng && dest.lat && dest.lng) {
          const R = 6371;
          const dLat = ((dest.lat - origin.lat) * Math.PI) / 180;
          const dLng = ((dest.lng - origin.lng) * Math.PI) / 180;
          const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos((origin.lat * Math.PI) / 180) * Math.cos((dest.lat * Math.PI) / 180) *
            Math.sin(dLng / 2) ** 2;
          const km = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
          const mins = Math.round((km / 60) * 60);
          const result: MovingDistance = {
            distanceMeters: Math.round(km * 1000),
            distanceKm: km,
            durationSeconds: mins * 60,
            durationText: mins < 60 ? `~${mins} min` : `~${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}min` : ""}`,
            calculatedAt: new Date().toISOString(),
            isEstimate: true,
          };
          setCalcStatus("calculated");
          onMovingDistanceCalculated(result, "calculated");
        } else {
          setCalcStatus("error");
          onMovingDistanceCalculated({}, "error");
        }
      }
    } catch {
      setCalcStatus("error");
      onMovingDistanceCalculated({}, "error");
    }
  };

  // Auto-calcular percurso quando ambas as moradas estiverem selecionadas
  const originReady = !!(formData.originAddress?.formattedAddress);
  const destReady = !!(formData.destinationAddress?.formattedAddress);
  const autoCalcRef = useState(false);
  const [autoCalcDone, setAutoCalcDone] = useState(false);

  useEffect(() => {
    if (isMudanca && originReady && destReady && !autoCalcDone && calcStatus === "idle") {
      setAutoCalcDone(true);
      calcMovingRoute();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isMudanca, originReady, destReady]);

  // Reset autoCalc se as moradas mudarem
  useEffect(() => {
    setAutoCalcDone(false);
    setCalcStatus("idle");
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.originAddress?.formattedAddress, formData.destinationAddress?.formattedAddress]);

  if (isMudanca) {
    return (
      <div className="space-y-6">
        <h2 className="text-2xl font-bold text-gray-900">Local e acesso da mudança</h2>

        {/* Card: Moradas */}
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 rounded-t-2xl">
            <h3 className="text-sm font-semibold text-gray-800">Moradas da mudança</h3>
          </div>
          <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Origem */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-bold">A</span>
                <span className="text-sm font-semibold text-gray-800">Morada de origem</span>
              </div>
              <AddressAutocomplete
                value={formData.originAddressValue || ""}
                onChange={(v) => updateField("originAddressValue", v)}
                onSelect={onOriginSelect}
                placeholder="Rua, número, localidade de origem..."
              />
            </div>

            {/* Destino */}
            <div className="space-y-2">
              <div className="flex items-center gap-2 mb-1">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">B</span>
                <span className="text-sm font-semibold text-gray-800">Morada de destino</span>
              </div>
              <AddressAutocomplete
                value={formData.destinationAddressValue || ""}
                onChange={(v) => updateField("destinationAddressValue", v)}
                onSelect={onDestinationSelect}
                placeholder="Rua, número, localidade de destino..."
              />
            </div>
          </div>

          {/* Percurso */}
          {(originReady && destReady) && (
            <div className="px-5 pb-4">
              {calcStatus === "calculating" && (
                <p className="text-xs text-blue-600 flex items-center gap-1.5">
                  <svg className="w-3 h-3 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  A calcular percurso da mudança...
                </p>
              )}
              {calcStatus === "calculated" && formData.movingDistance?.distanceKm && (
                <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-medium text-blue-800">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                  </svg>
                  Percurso: {formData.movingDistance.distanceKm} km · {formData.movingDistance.durationText}
                  {formData.movingDistance.isEstimate && " (estimativa)"}
                </div>
              )}
              {(calcStatus === "error" || calcStatus === "idle") && (
                <button
                  type="button"
                  onClick={calcMovingRoute}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-800 transition-colors"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                  </svg>
                  Calcular percurso da mudança
                </button>
              )}
            </div>
          )}
        </div>

        {/* Card: Condições de acesso */}
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 rounded-t-2xl">
            <h3 className="text-sm font-semibold text-gray-800">Condições de acesso</h3>
          </div>
          <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Acesso na origem */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-blue-600 text-white text-[10px] font-bold">A</span>
                <span className="text-sm font-semibold text-gray-700">Acesso na origem</span>
              </div>
              <AccessFields
                prefix="origin"
                floor={formData.originAccess?.floor}
                hasElevator={formData.originAccess?.hasElevator}
                parkingDistance={formData.originAccess?.parkingDistance}
                difficultAccess={formData.originAccess?.difficultAccess}
                onChange={updateOriginAccess}
              />
            </div>

            {/* Acesso no destino */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold">B</span>
                <span className="text-sm font-semibold text-gray-700">Acesso no destino</span>
              </div>
              <AccessFields
                prefix="destination"
                floor={formData.destinationAccess?.floor}
                hasElevator={formData.destinationAccess?.hasElevator}
                parkingDistance={formData.destinationAccess?.parkingDistance}
                difficultAccess={formData.destinationAccess?.difficultAccess}
                onChange={updateDestinationAccess}
              />
            </div>
          </div>
        </div>

        {/*
          O TAMANHO DA CASA E A TABELA — 13-10-2026. A mudança paga-se à hora, e
          as horas habituais contam-se pela tipologia. Mostra-se a tabela e a
          estimativa com o que ele já escolheu: é o número que o site publica.
        */}
        <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 rounded-t-2xl">
            <h3 className="text-sm font-semibold text-gray-800">Tamanho da casa</h3>
          </div>
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap gap-2">
              {([...TIPOLOGIAS] as Tipologia[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => updateField("tipologia", t)}
                  className={`rounded-full border px-3 py-1.5 text-sm transition ${
                    formData.tipologia === t
                      ? "border-emerald-500 bg-emerald-50 font-semibold text-emerald-800"
                      : "border-gray-300 bg-white text-gray-700 hover:border-gray-400"
                  }`}
                >
                  {TIPOLOGIA_POR_EXTENSO[t]}
                </button>
              ))}
            </div>
            {/* Desmontar e montar no destino, peça a peça pela tabela da montagem (d132). */}
            <PecasADesmontar servico="mudanca" pecas={formData.desmontarPecas} onPecas={(p) => updateField("desmontarPecas", p)} />
            {(() => {
              const conta = orcamentoDaMudanca({
                // Com a proteção, como a lista dos parceiros (11-11-2026).
                protecao: true,
                tipologia: (formData.tipologia as Tipologia | undefined) ?? null,
                // d132b: o acesso difícil não soma horas; desmontar e montar é o extra pela tabela (linha à parte).
                desmontagem: false,
                kmPercurso: formData.movingDistance?.distanceKm ?? null,
                origem: formData.originAccess,
                destino: formData.destinationAccess,
              });
              return (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                  <TabelaDasMudancas compacta preco={precoDasMudancas} />
                  {formData.tipologia && (
                    <p className="mt-3 text-sm text-gray-800">
                      {/* A mesma frase que a R12 dá à app (preco-de-referencia.ts, S13), pelo preço público. */}
                      {ROTULO_DA_ESTIMATIVA_DA_MUDANCA}:{" "}
                      <strong>
                        {estimativaDaMudanca(conta, precoDasMudancas, {
                          horas: horasDaMudanca((formData.tipologia as Tipologia | undefined) ?? null, false, 2),
                          pessoas: pessoasParaACasa((formData.tipologia as Tipologia | undefined) ?? null, 2),
                        }, {
                          // A conta do cartão da lista para esta casa, com a proteção (d7).
                          tipologia: (formData.tipologia as Tipologia | undefined) ?? null,
                          desmontagem: false,
                        })}
                      </strong>
                    </p>
                  )}
                  {(() => {
                    // O extra da desmontagem pela tabela da montagem (d132), numa linha à parte — como a R12.
                    const extra = extraDaDesmontagem("mudanca", lerPecasDaMontagem(formData.desmontarPecas));
                    return extra ? (
                      <p className="mt-1 text-sm text-gray-800">
                        {rotuloDoExtraDaDesmontagem("mudanca")}: <strong>{valorSemEComIva(extra.valor)}</strong>
                      </p>
                    ) : null;
                  })()}
                </div>
              );
            })()}
          </div>
        </div>

        {/* Validation hint */}
        {(!originReady || !destReady) && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
            Preencha a origem e o destino da mudança para continuar.
          </p>
        )}
      </div>
    );
  }

  // ── Outros serviços: layout original ────────────────────────────────────
  const missingAddress = showValidationErrors && !formData.address?.formattedAddress;
  const numeroEscrito = formData.address?.streetNumber ?? "";
  const numeroMauFeitio = numeroEscrito.trim() !== "" && !numeroDePortaValido(numeroEscrito);
  const missingFloor = showValidationErrors && !formData.floor;
  const semAndar = !!formData.serviceType && PERGUNTAS_DO_ESPACO[formData.serviceType]?.perguntaOAndar === false;
  const missingElevator = showValidationErrors && formData.floor && !eAoNivelDaRua(formData.floor) && !formData.hasElevator;
  const missingParking = showValidationErrors && !formData.parkingDistance;

  // Calcular lista de campos em falta para mostrar mensagem única
  const precisao = precisaoDaMorada(formData.address ?? {});

  const missingFields: string[] = [];
  if (precisao === "nenhuma" || precisao === "localidade") missingFields.push("Morada");
  else if (precisao === "rua") missingFields.push("Número de porta");
  if (!formData.floor) missingFields.push("Andar");
  if (formData.floor && !eAoNivelDaRua(formData.floor) && !formData.hasElevator) missingFields.push("Elevador");
  if (!formData.parkingDistance) missingFields.push("Estacionamento");

  /* O mesmo vermelho da fase 3: se a cor quer dizer «isto impede», tem de ser
     a mesma cor nos dois sítios. Duas intensidades leem-se como dois graus. */
  const errorBorderCls =
    "border-2 border-red-500 bg-red-50/40 focus:ring-red-400 focus:border-red-500";

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Morada e condições de acesso</h2>

      {/* Validation summary */}
      {showValidationErrors && missingFields.length > 0 && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3">
          <p className="text-sm font-semibold text-red-800 mb-1">Campos obrigatórios por preencher:</p>
          <ul className="list-disc list-inside space-y-0.5">
            {missingFields.map((f) => (
              <li key={f} className="text-sm text-red-700">{f}</li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <AddressAutocomplete
          value={addressValue}
          onChange={setAddressValue}
          onSelect={onAddressSelect}
          onDistanceCalculated={onDistanceCalculated}
          placeholder="Escreva a rua, número e localidade..."
        />
        {missingAddress && <p className="text-xs text-red-600 mt-1">Morada obrigatória</p>}

        {/* Só aparece a quem falta.
            Pedir o número a toda a gente seria pedir duas vezes o mesmo à
            maioria — a pesquisa já o traz quando existe. Quem escolheu uma
            localidade não vê um campo de número: vê que tem de escrever a rua,
            que é o passo que lhe falta mesmo. */}
        {precisao === "rua" && (
          <div className="mt-3 rounded-xl border-2 border-[#00B4CC] bg-cyan-50/60 p-3">
            <label
              htmlFor="numero-de-porta"
              className="block text-sm font-semibold text-tinta"
            >
              Número de porta *
            </label>
            <p className="mt-0.5 text-xs text-gray-600">
              A morada ficou sem número. Sem ele não sabemos a que porta bater.
            </p>
            <input
              id="numero-de-porta"
              type="text"
              inputMode="text"
              autoComplete="address-line2"
              value={numeroEscrito}
              onChange={(e) =>
                updateField("address", {
                  ...formData.address,
                  streetNumber: e.target.value,
                })
              }
              placeholder="Ex.: 12, 12-A, Lote 4"
              className={`mt-2 min-h-[48px] w-full rounded-xl border-2 px-4 text-base outline-none ${
                numeroMauFeitio
                  ? "border-red-400 focus:border-red-400"
                  : "border-gray-300 focus:border-[#00B4CC]"
              }`}
            />
            {numeroMauFeitio && (
              <p className="mt-1 text-xs text-red-600">
                Escreva só o número, não a morada toda.
              </p>
            )}
          </div>
        )}

        {precisao === "localidade" && formData.address?.formattedAddress && (
          <p className="mt-2 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2 text-xs text-orange-800">
            Isto é uma localidade, não uma morada. Escreva o nome da rua e
            escolha-a na lista.
          </p>
        )}
      </div>

      {/* A garagem e a cave não perguntam o andar (29-10-2026). */}
      {!semAndar && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label htmlFor="sim-andar" className="block text-sm font-medium text-gray-900">Andar *</label>
          <select id="sim-andar"
            value={formData.floor || ""}
            onChange={(e) => {
              const newFloor = e.target.value;
              updateField("floor", newFloor);
              if (eAoNivelDaRua(newFloor)) {
                updateField("hasElevator", "");
              }
            }}
            className={`${calcSelectCls} ${missingFloor ? errorBorderCls : ""}`}
          >
            <option value="">Seleccione...</option>
            <option value="rés-do-chão">Rés-do-chão</option>
            <option value="loja">Loja (ao nível da rua)</option>
            <option value="1º">1º Andar</option>
            <option value="2º">2º Andar</option>
            <option value="3º">3º Andar</option>
            <option value="4º+">4º Andar ou superior</option>
          </select>
        </div>

        {!eAoNivelDaRua(formData.floor) && formData.floor && (
          <div className="space-y-2">
            <label htmlFor="sim-elevador" className="block text-sm font-medium text-gray-900">Elevador *</label>
            <select id="sim-elevador"
              value={formData.hasElevator || ""}
              onChange={(e) => updateField("hasElevator", e.target.value)}
              className={`${calcSelectCls} ${missingElevator ? errorBorderCls : ""}`}
            >
              <option value="">Seleccione...</option>
              <option value="yes">Sim, funciona</option>
              <option value="small">Sim, mas é pequeno</option>
              <option value="no">Não tem</option>
              <option value="unknown">Não sei</option>
            </select>
            {missingElevator && <p className="text-xs text-red-600 mt-1">Elevador obrigatório</p>}
          </div>
        )}

        {/* A peça grande que não cabe no elevador desce pela escada (d60, 16-11-2026): só nos móveis e nos monos. */}
        {(formData.serviceType === "recolha_moveis" || formData.serviceType === "recolha_monos") &&
          !eAoNivelDaRua(formData.floor) &&
          (formData.hasElevator === "yes" || formData.hasElevator === "small") && (
            <div className="space-y-2">
              <label htmlFor="sim-pecas-no-elevador" className="block text-sm font-medium text-gray-900">
                {TITULO_DAS_PECAS_NO_ELEVADOR}
              </label>
              <select
                id="sim-pecas-no-elevador"
                value={formData.pecasNoElevador || ""}
                onChange={(e) => updateField("pecasNoElevador", (e.target.value || undefined) as OrderData["pecasNoElevador"])}
                className={calcSelectCls}
              >
                <option value="">Seleccione...</option>
                {PECAS_NO_ELEVADOR.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.nome}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-600">Se não couber, desce pela escada e conta como um andar sem elevador.</p>
            </div>
          )}
      </div>
      )}

      <div className="space-y-2">
        <label htmlFor="sim-estacionamento" className="block text-sm font-medium text-gray-900">Estacionamento *</label>
        <select id="sim-estacionamento"
          value={formData.parkingDistance || ""}
          onChange={(e) => updateField("parkingDistance", e.target.value)}
          className={`${calcSelectCls} ${missingParking ? errorBorderCls : ""}`}
        >
          <option value="">Seleccione...</option>
          <option value="door">Sim, mesmo à porta</option>
          <option value="under_20m">Sim, até 20 metros</option>
          <option value="over_30m">Mais de 30 metros</option>
          <option value="difficult">Estacionamento difícil</option>
          <option value="unknown">Não sei</option>
        </select>
        {missingParking && <p className="text-xs text-red-600 mt-1">Estacionamento obrigatório</p>}
      </div>

      {/* A referência com o andar, o elevador e o estacionamento — a mesma conta da app (d1, 03-11-2026). */}
      <PrecoDeReferencia servico={formData.serviceType} formulario={formData} />

      {/* Na garagem, no sótão e na cave o acesso já foi perguntado (29-10-2026). */}
      {!eEsvaziamentoDeEspaco(formData.serviceType) && (
      <div className="space-y-2">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={!!formData.needsDismantling && formData.needsDismantling !== "no"}
            onChange={(e) => updateField("needsDismantling", e.target.checked ? "simple" : "no")}
            className="rounded border-gray-400"
          />
          <span className="text-sm text-gray-700">Acesso difícil ou desmontagem necessária</span>
        </label>
      </div>
      )}
    </div>
  );
}

// Phase 3 Component
function Phase3Contact({
  formData,
  updateField,
  session,
  showValidationErrors,
  recomendados = [],
}: {
  formData: FormState;
  updateField: (field: string, value: unknown) => void;
  session: any;
  showValidationErrors?: boolean;
  recomendados?: string[];
}) {
  const isLoggedIn = !!session?.user?.email;
  const emailEscrito = (formData.receiver?.email ?? "").trim().length > 0;
  const emailEstaBem = emailValido(formData.receiver?.email ?? "");
  /* Um número escrito e errado diz-se ao sair do campo — enquanto se escreve
     o primeiro dígito, "número inválido" é ruído. */
  const [telefoneTocado, setTelefoneTocado] = useState(false);
  const telefoneEscrito = (formData.receiver?.phone ?? "").trim();
  const erroDoTelefone = telefoneEscrito ? problemaDoTelefone(telefoneEscrito) : null;
  /* d211: o segundo contacto — opcional; o erro diz-se ao sair do campo ou ao tentar enviar. */
  const [segundoTocado, setSegundoTocado] = useState(false);
  const segundo = lerSegundoContacto(formData.segundoContacto?.name, formData.segundoContacto?.phone, "publica");
  const erroDoSegundo = !segundo.ok && (segundoTocado || !!showValidationErrors) ? segundo : null;

  /*
   * DUAS CORES, DUAS COISAS DIFERENTES.
   *
   * "Os campos não preenchidos devem ficar vermelhos; no caso dos recomendados
   * devem ficar dourados."
   *
   * Vermelho é o que IMPEDE: sem isto o pedido não sai. Dourado é o que CUSTA:
   * o pedido sai na mesma, mas fica pior — e a pessoa tem direito a saber a
   * diferença antes de decidir saltar.
   *
   * As duas só aparecem depois de ele tentar enviar. Pintar um campo em que
   * ninguém tocou é ralhar antes de a pessoa fazer nada.
   */
  const emFalta = (vazio: boolean) => showValidationErrors && vazio;
  const CAIXA = "w-full px-4 py-2 border-2 bg-white rounded-xl shadow-sm outline-none transition";
  const VERMELHO = "border-red-500 bg-red-50/40 focus:ring-2 focus:ring-red-400 focus:border-red-500";
  const DOURADO = "border-amber-500 bg-amber-50/50 focus:ring-2 focus:ring-amber-400 focus:border-amber-500";
  const NORMAL = "border-gray-400 focus:ring-2 focus:ring-cyan-600 focus:border-cyan-600";

  const semNome = emFalta(!formData.receiver?.name);
  const semTelefone =
    emFalta(!telefoneEscrito) || (!!erroDoTelefone && (telefoneTocado || !!showValidationErrors));
  const semUrgencia = emFalta(!formData.urgency);
  const semFatura = emFalta(typeof formData.precisaFatura !== "boolean");
  /* Dourado: falta ou está errado, mas não impede. */
  const emailPorPor = showValidationErrors && !emailEstaBem;

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Contacto e revisão</h2>

      {/* Precisa de fatura?
          Antes do valor, porque é a resposta que decide quem pode fazer o
          trabalho — e é a que não se pode adivinhar. Duas escolhas explícitas
          em vez de uma caixa: uma caixa por marcar é indistinguível de uma
          pergunta que a pessoa não viu. */}
      <div
        className={`rounded-xl border-2 bg-white p-4 ${
          semFatura ? "border-red-500 bg-red-50/40" : "border-gray-200"
        }`}
      >
        {/*
          QUER O NIF NA FACTURA — 01-10-2026. Era «Precisa de fatura?» com
          «acrescem 23 % de IVA». Com os preços a IVA incluído há factura em
          todas as vendas e o preço não muda; a pergunta passou a ser só se
          a factura leva o NIF (a coluna `precisaFatura` guarda a resposta).
          Desde 15-11-2026 (d30), as duas faturas do trabalho: a do parceiro e a da taxa.
          Desde 16-12-2026 (d163), uma só, do parceiro, pelo total (pela data do browser).
        */}
        <p className="text-sm font-semibold text-gray-900">Quer o seu NIF na fatura? *</p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
          {faturasPorTrabalhoCurta(new Date())} {O_NIF_E_OPCIONAL_E_O_IVA_DEPENDE}
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          {[
            { valor: true, rotulo: "Sim, com NIF" },
            { valor: false, rotulo: "Não, sem NIF" },
          ].map((op) => {
            const activo = formData.precisaFatura === op.valor;
            return (
              <button
                key={String(op.valor)}
                type="button"
                onClick={() => updateField("precisaFatura", op.valor)}
                aria-pressed={activo}
                className={`min-h-[48px] rounded-xl border-2 px-4 text-sm font-semibold transition ${
                  activo
                    ? "border-cyan-600 bg-cyan-50 text-cyan-900"
                    : "border-gray-300 bg-white text-slate-700 hover:border-cyan-400"
                }`}
              >
                {op.rotulo}
              </button>
            );
          })}
        </div>
      </div>

      {/* Quanto conta gastar.
          Opcional, e sem efeito nenhum no preço — tem de o dizer com todas as
          letras. A pergunta a seguir a uma estimativa parece um regateio: quem
          escrever 80 fica à espera de pagar 80, e quem escrever 500 receia
          que o orçamento suba para lá. Nenhuma das duas coisas acontece: o
          número que damos sai das medidas do trabalho, e este só nos diz se
          estamos longe do que a pessoa tinha em mente. */}
      <div className="rounded-xl border-2 border-gray-200 bg-white p-4">
        <label
          htmlFor="valorDesejadoCliente"
          className="block text-sm font-semibold text-gray-900"
        >
          {/* COM IVA desde o corte — decisão do dono, 01-10-2026 (`orcamento-do-cliente.ts`). */}
          {temIvaIncluido(modeloDeHoje()) ? "Quanto conta gastar, com IVA?" : "Quanto conta gastar?"}{" "}
          <span className="font-normal text-slate-500">(opcional)</span>
        </label>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
          <strong className="font-semibold text-slate-600">Não entra no cálculo.</strong>{" "}
          O valor do orçamento é calculado a partir do que nos disse — volume, distância,
          andar, acesso — e não muda por causa do que escrever aqui. Isto fica só para nós,
          para sabermos se o que temos a propor está longe do que tinha em mente.
        </p>
        <div className="relative mt-2 max-w-[12rem]">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-tinta-fraca">
            €
          </span>
          <input
            id="valorDesejadoCliente"
            type="text"
            inputMode="decimal"
            value={formData.valorDesejadoCliente ?? ""}
            onChange={(e) => updateField("valorDesejadoCliente", e.target.value)}
            placeholder="150"
            className="w-full rounded-xl border-2 border-gray-300 bg-white py-3 pl-10 pr-4 text-lg font-semibold text-slate-900 outline-none transition focus:border-cyan-600"
          />
        </div>
      </div>

      {/* Info Box: Not Logged In */}
      {!isLoggedIn && (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 flex items-start gap-3">
          <span className="text-lg">ℹ️</span>
          <div className="flex-1">
            <p className="text-sm text-amber-900">
              Tem conta CLYON?{" "}
              <a
                href="/entrar"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-acao hover:text-acao-hover underline"
              >
                Entrar com Google
              </a>{" "}
              para acompanhar o seu pedido online.
            </p>
          </div>
        </div>
      )}

      {/* Info Box: Logged In */}
      {isLoggedIn && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 flex items-start gap-3">
          <span className="text-lg">✓</span>
          <div>
            <p className="text-sm text-emerald-900">
              <strong>Sessão ativa</strong> — poderá acompanhar este pedido em{" "}
              <a href="/conta" className="font-semibold text-acao hover:text-acao-hover underline">
                clyon.pt/conta
              </a>{" "}
              após a conclusão.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label htmlFor="sim-nome" className="block text-sm font-medium text-gray-900">Nome completo *</label>
          <input id="sim-nome"
            type="text"
            value={formData.receiver?.name || ""}
            onChange={(e) => updateField("receiver", { ...formData.receiver, name: e.target.value })}
            placeholder="Ex.: Eugénia Almeida"
            aria-invalid={semNome || undefined}
            className={`${CAIXA} ${semNome ? VERMELHO : NORMAL}`}
          />
          {semNome && <p className="text-xs font-medium text-red-600">Falta o nome.</p>}
        </div>

        <div className="space-y-2">
          <label htmlFor="sim-telefone" className="block text-sm font-medium text-gray-900">Telefone *</label>
          <input id="sim-telefone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            maxLength={30}
            value={formData.receiver?.phone || ""}
            onChange={(e) => updateField("receiver", { ...formData.receiver, phone: e.target.value })}
            onBlur={() => setTelefoneTocado(true)}
            placeholder="Ex.: 912 345 678"
            aria-invalid={semTelefone || undefined}
            aria-describedby={semTelefone ? "sim-telefone-erro" : undefined}
            className={`${CAIXA} ${semTelefone ? VERMELHO : NORMAL}`}
          />
          {semTelefone && (
            <p id="sim-telefone-erro" className="text-xs font-medium text-red-600">
              {erroDoTelefone ?? "Falta o telefone."}
            </p>
          )}
        </div>
      </div>

      {/* d211: outra pessoa a contactar no dia — opcional. Nunca recebe mensagens automáticas. */}
      <fieldset className="space-y-2">
        <legend className="block text-sm font-medium text-gray-900">{ROTULO_DO_SEGUNDO_CONTACTO}</legend>
        <p className="text-xs text-gray-600">
          Por exemplo, quem abre a porta. Só o parceiro contratado vê este contacto.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label htmlFor="sim-segundo-nome" className="block text-sm font-medium text-gray-900">Nome</label>
            <input id="sim-segundo-nome"
              type="text"
              maxLength={120}
              value={formData.segundoContacto?.name || ""}
              onChange={(e) => updateField("segundoContacto", { ...formData.segundoContacto, name: e.target.value })}
              onBlur={() => setSegundoTocado(true)}
              aria-invalid={erroDoSegundo?.campo === "segundoContactoNome" || undefined}
              className={`${CAIXA} ${erroDoSegundo?.campo === "segundoContactoNome" ? VERMELHO : NORMAL}`}
            />
          </div>
          <div className="space-y-2">
            <label htmlFor="sim-segundo-telefone" className="block text-sm font-medium text-gray-900">Telefone</label>
            <input id="sim-segundo-telefone"
              type="tel"
              inputMode="tel"
              maxLength={30}
              value={formData.segundoContacto?.phone || ""}
              onChange={(e) => updateField("segundoContacto", { ...formData.segundoContacto, phone: e.target.value })}
              onBlur={() => setSegundoTocado(true)}
              aria-invalid={erroDoSegundo?.campo === "segundoContactoTelefone" || undefined}
              className={`${CAIXA} ${erroDoSegundo?.campo === "segundoContactoTelefone" ? VERMELHO : NORMAL}`}
            />
          </div>
        </div>
        {erroDoSegundo && <p className="text-xs font-medium text-red-600">{erroDoSegundo.erro}</p>}
      </fieldset>

      <div className="space-y-2">
        <label htmlFor="sim-email" className="block text-sm font-medium text-gray-900">
          Email{" "}
          <span className="font-semibold text-amber-700">(recomendado)</span>
        </label>
        <p className="text-xs text-gray-600">
          É por aqui que recebe as propostas, e é a forma mais simples de as
          acompanhar. Sem email tratamos de si pelo telefone — mas tem de estar
          atento, porque não lhe podemos mandar o link.
        </p>
        <input id="sim-email"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={formData.receiver?.email || ""}
          onChange={(e) => updateField("receiver", { ...formData.receiver, email: e.target.value })}
          placeholder="Ex.: exemplo@email.com"
          aria-invalid={emailEscrito && !emailEstaBem ? true : undefined}
          className={`${CAIXA} ${
            emailEscrito && !emailEstaBem
              ? VERMELHO
              : emailPorPor
                ? DOURADO
                : NORMAL
          }`}
        />
        {/*
          Três estados, e não dois.
          · Um email ESCRITO e mal escrito é um erro: vermelho, sempre.
          · Um email em falta depois de tentar enviar é uma escolha que custa:
            dourado, com a consequência escrita.
          · Um campo em branco em que ainda ninguém tocou não diz nada — ralhar
            antes de a pessoa fazer alguma coisa é a maneira mais rápida de a
            perder.
        */}
        {emailEscrito && !emailEstaBem ? (
          <p className="text-xs font-medium text-red-600">Este email não parece estar certo.</p>
        ) : emailPorPor ? (
          <p className="text-xs font-medium text-amber-700">
            Pode enviar sem email — mas as propostas só lhe chegam por telefone.
          </p>
        ) : null}
      </div>

      {/*
        «GUARDAR OS MEUS DADOS» — 17-10-2026. Desmarcada, e só para quem ainda
        não entrou: marcar é o consentimento para a conta nascer com o pedido.
        Sem email não há conta (é por ele que se entra), e diz-se logo.
      */}
      {!isLoggedIn && (
        <div className="space-y-1.5">
          <label htmlFor="sim-guardar-dados" className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
            <input
              id="sim-guardar-dados"
              type="checkbox"
              checked={formData.guardarDados === true}
              onChange={(e) => updateField("guardarDados", e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#00B4CC]"
            />
            <span className="text-sm text-gray-800">
              <span className="font-semibold">Guardar os meus dados</span> numa conta CLYON (opcional). Fica com este
              pedido e os próximos num só sítio, e não volta a escrever o nome e o contacto.
            </span>
          </label>
          {formData.guardarDados === true && !emailEstaBem && (
            <p className="text-xs font-medium text-amber-700">Para guardar os dados, escreva o email: é por ele que entra.</p>
          )}
        </div>
      )}

      {/* Só aparece a quem juntou fotos; desmarcada (21-10-2026). */}
      {(formData.files ?? []).length > 0 && (
        <label htmlFor="sim-autoriza-fotos" className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
          <input
            id="sim-autoriza-fotos"
            type="checkbox"
            checked={formData.autorizaFotos === true}
            onChange={(e) => updateField("autorizaFotos", e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#00B4CC]"
          />
          <span className="text-sm text-gray-800">
            <span className="font-semibold">Podem mostrar as minhas fotos</span> no site e nas redes da CLYON (opcional),
            sem nada que me identifique — nem pessoas, nem morada.
          </span>
        </label>
      )}

      <div className="space-y-2">
        <label htmlFor="sim-urgencia" className="block text-sm font-medium text-gray-900">Quando precisa do serviço? *</label>
        <select id="sim-urgencia"
          value={formData.urgency || ""}
          onChange={(e) => updateField("urgency", e.target.value)}
          aria-invalid={semUrgencia || undefined}
          className={`${CAIXA} ${semUrgencia ? VERMELHO : NORMAL}`}
        >
          <option value="">Seleccione...</option>
          <option value="today">Hoje</option>
          <option value="tomorrow">Amanhã</option>
          <option value="this_week">Esta semana</option>
          <option value="flexible">Flexível</option>
        </select>
        {/* «Hoje» vai como pedido urgente, sem prometer o dia — a mesma frase da app e da FAQ (d8, 31-10-2026). */}
        {formData.urgency === "today" && <p className="text-xs text-gray-600">{PEDIDO_URGENTE}</p>}
        {semUrgencia && (
          <p className="text-xs font-medium text-red-600">Falta dizer quando precisa.</p>
        )}
      </div>

      {(formData.serviceType === "jardinagem" || formData.serviceType === "manutencao_casa") && (
        <div className="space-y-2">
          <label htmlFor="sim-recorrencia" className="block text-sm font-medium text-gray-900">
            {/* "Poupe 15 %" / "poupe 10 %" prometiam um desconto que ninguém
                aplica: o preço é o da proposta de cada profissional. Fica a
                pergunta, que serve a quem propõe (30-09-2026). */}
            Frequência do serviço <span className="text-gray-500 font-normal">(opcional — diga-nos se o serviço é para repetir)</span>
          </label>
          <select id="sim-recorrencia"
            value={formData.recurrenceFrequency || ""}
            onChange={(e) => updateField("recurrenceFrequency", e.target.value || null)}
            className="w-full px-4 py-2 border border-gray-300 rounded-xl focus:ring-2 focus:ring-cyan-600 focus:border-transparent"
          >
            <option value="">Pontual (serviço único)</option>
            <option value="semanal">Semanal</option>
            <option value="quinzenal">Quinzenal</option>
          </select>
        </div>
      )}

      {/*
        O QUE ACONTECE DEPOIS DE ENVIAR, dito como o código o faz.

        Dizia que "a equipa CLYON irá analisar os dados e entrar em contacto
        através do telefone ou email" — o mesmo erro que o ecrã de sucesso já
        tinha corrigido. O pedido espera que a CLYON o confira e o envie aos
        profissionais (o portão da análise); as propostas são deles, e chegam
        pelo link do email ou, sem email, pelo WhatsApp que a CLYON manda a
        partir do backoffice.
      */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <p className="text-sm text-blue-900">
          <strong>Depois de enviar:</strong> a CLYON confere o pedido e envia-o aos parceiros
          da sua zona. As propostas chegam em menos de {PRAZO_DE_RESPOSTA.porExtenso} — por email, com
          a ligação do pedido, ou, se não deixar email, por WhatsApp ou telefone, no número que
          indicou.
        </p>
      </div>
    </div>
  );
}

/**
 * «GUARDAR O LINK» — d53 (16-11-2026). O menu de partilhar do telemóvel
 * (`navigator.share`) e, sem ele, copiar para a área de transferência. Nada sai
 * para um servidor: o link (com o token) fica só com quem o pediu.
 */
function GuardarOLink({ url }: { url: string }) {
  const [copiado, setCopiado] = useState<"sim" | "falhou" | null>(null);
  const podePartilhar = typeof navigator !== "undefined" && typeof navigator.share === "function";

  async function guardar() {
    if (podePartilhar) {
      try {
        await navigator.share({ title: "O meu pedido na CLYON", url });
        return;
      } catch (e) {
        // Fechou o menu: não é erro. Outra falha: tenta copiar.
        if (e instanceof Error && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopiado("sim");
    } catch {
      setCopiado("falhou");
    }
  }

  return (
    <div>
      <button type="button" onClick={guardar} className="site-btn-secondary flex w-full items-center justify-center py-3 text-sm">
        {podePartilhar ? "Guardar a ligação" : "Copiar a ligação"}
      </button>
      {copiado === "sim" && <p className="mt-1.5 text-center text-[13px] text-tinta-fraca">Ligação copiada. Guarde-a nas suas notas.</p>}
      {copiado === "falhou" && (
        <p className="mt-1.5 break-all text-center text-[13px] text-tinta-fraca">Não deu para copiar. A ligação é: {url}</p>
      )}
    </div>
  );
}
