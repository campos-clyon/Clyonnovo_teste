import type { MeusPedidos, Trabalho } from "./trabalhos";
import type { Perfil, RespostaDaCarteira } from "./conta";
import { diaEmLisboa, instanteEmLisboa } from "../../../src/lib/hora-de-lisboa";
import { DIAS_ATE_LIBERTAR_SOZINHO, mensagemDepoisDeFeito } from "../../../src/lib/trabalho";
import { indisponibilidadeParaAApi, lerIndisponibilidade, NOTA_DA_DATA_VAGA, type Indisponibilidade } from "../../../src/lib/indisponibilidade";
import {
  estadoDasHorasParaQuemFez,
  intervaloDasHoras,
  resumoDasHoras,
  totalDasHoras,
} from "../../../src/lib/horas-do-trabalho";
import { valorFinalParaOParceiro } from "../../../src/lib/valor-final-para-o-parceiro";
import { lerQuantidadesUsadas, materiaisParaOProfissional, materiaisUsados, type MateriaisDaProposta } from "../../../src/lib/materiais-da-proposta";

/**
 * MODO DE DEMONSTRAÇÃO — só para ver os ecrãs no navegador durante o
 * desenvolvimento (`EXPO_PUBLIC_DEMO=1`). O navegador não pode chamar o
 * clyon.pt a partir de outro endereço, e os ecrãs não devem ser testados com
 * pedidos verdadeiros. Os trabalhos daqui são EXEMPLOS inventados.
 */
export const EM_DEMO = process.env.EXPO_PUBLIC_DEMO === "1";

const agora = Date.now();
const haHoras = (h: number) => new Date(agora - h * 3_600_000).toISOString();
const daquiADias = (d: number) => new Date(agora + d * 86_400_000).toISOString().slice(0, 10);

const BASE: Omit<Trabalho, "negociacaoId" | "pedidoId" | "estado" | "fase" | "serviceType" | "city"> = {
  propostas: "[]",
  valorAcordado: null,
  querPagar: null,
  recebeSeAceitar: null,
  recebeSeFechado: null,
  valorDaClyon: null,
  sugestao: null,
  taxas: { cliente: 0, profissional: 0.1 },
  // d182: os exemplos seguem o modelo de 15-11 (o cliente paga ao parceiro), com IVA.
  noNovoModelo: true,
  regimeParaAConta: "normal",
  reservaCent: 0,
  formaDePagamento: "na_plataforma",
  ofertaClyon: null,
  valorFixo: null,
  concorrentes: 3,
  pedidoCancelado: false,
  description: null,
  filesJson: null,
  urgency: "this_week",
  dataAgendada: null,
  dataCombinada: null,
  criadoEm: haHoras(2),
  criadaEm: haHoras(2),
  floor: null,
  hasElevator: null,
  parkingDistance: null,
  localidadeDestino: null,
  andarDestino: null,
  percursoKm: null,
  entulhoEstado: null,
  entulhoQuantidade: null,
  baseDoPreco: "total",
  distanciaKm: null,
  minutosDeCarro: null,
  distanciaMedidaPor: "estrada",
  precisaFatura: false,
  precisaGuiaTransporte: false,
  clientePagou: null,
  cargaNaSuaCarrinha: null,
  avaliadoEm: null,
  estrelas: null,
  morada: null,
  moradaDestino: null,
  contactoNome: null,
  contactoTelefone: null,
  abertoEm: null,
  arquivadoEm: null,
  actualizadoEm: haHoras(1),
  confirmadoEm: null,
  confirmadoPor: null,
  pagoEm: null,
  aCaminhoEm: null,
  chegouEm: null,
  ajuste: null,
  execucaoEnviadaEm: null,
  provaJson: null,
  diasAteLibertar: null,
  duracaoMinutos: null,
};

const AJUSTE_LIVRE = { pendente: null, ultimo: null, restantes: 2, porqueNao: null };
const MATERIAIS_DO_EXEMPLO: MateriaisDaProposta = {
  incluidos: false,
  itens: [
    { id: "caixa", nome: "Caixa", preco: 2, unidade: "unidade" },
    { id: "filme", nome: "Filme / plástico", preco: 10, unidade: "rolo" },
  ],
};
const JA_PEDIU_DOIS = "Já pediu 2 ajustes neste trabalho. A partir daqui é outro orçamento: fale com a CLYON.";

/** As 23:59 de hoje em Lisboa — a mesma conta do site (`expiraEm`). */
function fimDoDiaEmLisboa(): string {
  const fim = instanteEmLisboa(`${diaEmLisboa(new Date())}T23:59`);
  return new Date((fim ?? new Date()).getTime() + 59_999).toISOString();
}

let trabalhos: Trabalho[] = [
  {
    ...BASE,
    negociacaoId: 901,
    pedidoId: 4101,
    estado: "aberta",
    indisponibilidadeNoPedido: NOTA_DA_DATA_VAGA,
    fase: "a_negociar",
    serviceType: "recolha_entulho",
    city: "Almada (exemplo)",
    description: "Exemplo: 25 sacos de entulho de obra de casa de banho, já ensacados, na garagem.",
    floor: "R/C",
    hasElevator: "no",
    parkingDistance: "door",
    entulhoEstado: "ensacado",
    entulhoQuantidade: "25",
    distanciaKm: 14.2,
    dataAgendada: daquiADias(3),
    precisaGuiaTransporte: true,
    // Com valor da CLYON (250 € sem IVA, menos 10 %) e a conta dele a dar outro — o caso do #469.
    valorDaClyon: 225,
    valorDoTrabalhoDaClyon: 250,
    sugestao: {
      horas: 2,
      pessoas: 2,
      custoMinimo: 95,
      precoSugerido: 140,
      recebeSePropuser: 126,
      lucroEstimado: 36.6,
      porCarga: false,
      // As parcelas, para mudar as horas e as pessoas como no painel.
      custoHoraPessoa: 15,
      custoKm: 0.4,
      kmDeCarro: 28,
      custoCombustivel: 11.2,
      custoPessoal: 60,
      custosFixos: 15,
      seguroDeRisco: 3.57,
      riscoPercent: 5,
      margem: 0.45,
      taxas: { cliente: 0, profissional: 0.1 },
      pressupostos: [
        "Combustível: 28 km × 0,40 € = 11,20 €",
        "Pessoal: 2 h × 2 pessoas × 15,00 €/h = 60,00 € (tempo estimado pela CLYON)",
        "Custos fixos por trabalho: 15,00 €",
        "Seguro de risco: 5 % de 71,20 € = 3,57 €",
      ],
    },
  },
  {
    ...BASE,
    negociacaoId: 902,
    pedidoId: 4102,
    estado: "aberta",
    fase: "a_negociar",
    serviceType: "recolha_monos",
    city: "Seixal (exemplo)",
    description: "Exemplo: um sofá de três lugares e um colchão de casal.",
    floor: "3.º",
    hasElevator: "yes",
    parkingDistance: "under_20m",
    distanciaKm: 4.8,
    urgency: "tomorrow",
    ofertaClyon: "distribuida",
    valorFixo: 70,
    valorDaClyon: 56,
    valorDoTrabalhoDaClyon: 70,
    taxas: { cliente: 0, profissional: 0.2 },
    propostas: JSON.stringify([{ por: "cliente", valor: 70, criadaEm: haHoras(1), estado: "pendente" }]),
  },
  {
    ...BASE,
    negociacaoId: 903,
    pedidoId: 4095,
    estado: "aberta",
    fase: "a_negociar",
    serviceType: "mudanca",
    city: "Lisboa (exemplo)",
    description: "Exemplo: mudança de um T2, com desmontagem de dois roupeiros.",
    floor: "2.º",
    hasElevator: "small",
    localidadeDestino: "Amadora",
    andarDestino: "1.º",
    percursoKm: 12,
    distanciaKm: 22,
    baseDoPreco: "hora",
    abertoEm: haHoras(5),
    propostas: JSON.stringify([
      { por: "profissional", valor: 260, criadaEm: haHoras(6), estado: "recusada" },
      { por: "cliente", valor: 230, criadaEm: haHoras(3), estado: "pendente" },
    ]),
    querPagar: 230,
    recebeSeAceitar: 207,
  },
  {
    ...BASE,
    negociacaoId: 904,
    pedidoId: 4080,
    estado: "acordada",
    fase: "a_executar",
    serviceType: "esvaziamento_casa",
    city: "Barreiro (exemplo)",
    description: "Exemplo: 2 camas individuais, 2 camas de casal, armários, roupeiros e secretárias. Livros.",
    distanciaKm: 9,
    valorAcordado: 380,
    recebeSeFechado: 342,
    dataCombinada: `${daquiADias(1)}T09:30:00.000Z`,
    abertoEm: haHoras(30),
    morada: "Rua de Exemplo, 10, Barreiro",
    contactoNome: "Cliente de exemplo",
    contactoTelefone: "+351 900 000 000",
    ajuste: AJUSTE_LIVRE,
    clientePagou: false,
    filesJson: JSON.stringify([
      { url: "https://example.com/exemplo-da-sala.mp4", name: "sala.mp4" },
      { url: "https://example.com/lista.pdf", name: "lista.pdf" },
    ]),
    propostas: JSON.stringify([
      { por: "profissional", valor: 420, criadaEm: haHoras(50), estado: "recusada" },
      { por: "cliente", valor: 380, criadaEm: haHoras(40), estado: "aceite" },
    ]),
  },
  {
    ...BASE,
    negociacaoId: 905,
    pedidoId: 4110,
    estado: "aberta",
    fase: "a_negociar",
    serviceType: "esvaziamento_apartamento",
    city: "Vila Franca de Xira (exemplo)",
    description: "Exemplo: esvaziamento completo de um T3 com arrecadação.",
    floor: "0",
    hasElevator: "no",
    parkingDistance: "near",
    distanciaKm: 38.6,
    baseDoPreco: "carga",
    ofertaClyon: "distribuida",
    valorFixo: 350,
    valorDaClyon: 297.5,
    valorDoTrabalhoDaClyon: 350,
    taxas: { cliente: 0, profissional: 0.15 },
    propostas: JSON.stringify([{ por: "cliente", valor: 350, criadaEm: haHoras(20), estado: "pendente" }]),
  },
  {
    // Um ajuste que o cliente recusou: o ecrã mostra as três saídas.
    ...BASE,
    negociacaoId: 906,
    pedidoId: 4071,
    estado: "acordada",
    fase: "a_executar",
    serviceType: "recolha_entulho",
    city: "Amora (exemplo)",
    distanciaKm: 3.2,
    valorAcordado: 135,
    recebeSeFechado: 121.5,
    dataCombinada: `${daquiADias(0)}T08:00:00.000Z`,
    criadaEm: haHoras(50),
    abertoEm: haHoras(48),
    aCaminhoEm: haHoras(1.5),
    chegouEm: haHoras(1),
    morada: "Rua de Exemplo, 2, Amora",
    contactoNome: "Outro cliente de exemplo",
    contactoTelefone: "+351 900 000 001",
    ajuste: {
      pendente: null,
      ultimo: {
        pedidoEm: haHoras(0.8),
        valorAntigo: 135,
        valorNovo: 300,
        motivo: "Exemplo: eram 50 sacos, não 20.",
        fotos: [],
        estado: "recusado",
        respondidoEm: haHoras(0.5),
        respondidoPor: "cliente",
      },
      restantes: 1,
      porqueNao: null,
    },
  },
  {
    // Um trabalho já entregue, à espera de o cliente confirmar.
    ...BASE,
    negociacaoId: 907,
    pedidoId: 4060,
    estado: "acordada",
    fase: "a_confirmar",
    serviceType: "recolha_monos",
    city: "Corroios (exemplo)",
    distanciaKm: 6,
    valorAcordado: 90,
    recebeSeFechado: 84.6,
    // Um trabalho de antes de 15-11 (o cliente pagou à CLYON): sem «o cliente paga-lhe».
    taxas: { cliente: 0.05, profissional: 0.06 },
    noNovoModelo: false,
    regimeParaAConta: null,
    criadaEm: haHoras(80),
    abertoEm: haHoras(79),
    execucaoEnviadaEm: haHoras(20),
    diasAteLibertar: 6.2,
    provaJson: JSON.stringify({ fotos: [], nota: "Exemplo: tudo levado, escada limpa.", em: haHoras(20) }),
    morada: "Rua de Exemplo, 7, Corroios",
    contactoNome: "Cliente de exemplo",
    ajuste: AJUSTE_LIVRE,
  },
  {
    // Uma mudança por hora, com a chegada confirmada: falta marcar as horas (31-10-2026).
    ...BASE,
    negociacaoId: 908,
    pedidoId: 4050,
    estado: "acordada",
    fase: "a_executar",
    serviceType: "mudanca",
    city: "Almada (exemplo)",
    description: "Exemplo: mudança de um T2 para a Amadora.",
    distanciaKm: 8,
    baseDoPreco: "hora",
    valorAcordado: 47.62,
    recebeSeFechado: 42.38,
    taxas: { cliente: 0, profissional: 0.11 },
    horasPrevistas: 4,
    criadaEm: haHoras(30),
    abertoEm: haHoras(29),
    aCaminhoEm: haHoras(2),
    proximoEm: haHoras(1.8),
    chegouEm: haHoras(1.5),
    chegadaConfirmadaEm: haHoras(1.4),
    morada: "Rua de Exemplo, 3, Almada",
    contactoNome: "Cliente de exemplo",
    ajuste: AJUSTE_LIVRE,
    materiais: MATERIAIS_DO_EXEMPLO,
    materiaisTexto: materiaisParaOProfissional(MATERIAIS_DO_EXEMPLO),
    porHora: {
      valorPorHora: 47.62,
      recebePorHora: 42.38,
      podeMarcar: true,
      marcadas: false,
      confirmadas: false,
      confirmadasPor: null,
      contestadas: false,
      contestacao: null,
      estadoTexto: null,
      resumo: null,
      campos: { dia: null, inicio: "", fim: "", materiais: {} },
      podeDarPorFeito: false,
    },
  },
];

// ── A conta e a carteira de exemplo (fase 4) ────────────────────────────────

let perfil: Perfil = {
  nome: "Profissional de exemplo",
  email: "exemplo@clyon.pt",
  telefone: "912345678",
  nif: "",
  cidade: "Rua de Exemplo 1, Seixal",
  baseLat: 38.64,
  baseLng: -9.1,
  moradaFiscal: "",
  codigoPostalFiscal: "",
  localidadeFiscal: "",
  tipoVeiculo: "carrinha_media",
  fotoViaturaUrl: null,
  fotosViatura: [],
  categorias: ["recolha_entulho", "recolha_monos", "esvaziamento_casa"],
  raioKm: 100,
  custoKm: null,
  custoHoraPessoa: null,
  pessoasNaEquipa: null,
  custosFixosAnuais: null,
  trabalhosPorMes: null,
  margemPercent: null,
  horasPorTrabalho: null,
  riscoPercent: null,
  avisosNoWhatsApp: false,
  avisosNoWhatsAppEm: null,
  emiteFatura: false,
  regimeIva: "isento",
  emiteGuiaTransporte: true,
  numeroTransportador: "EXEMPLO-123",
  guiaVerificada: false,
  estado: "aprovado",
  iban: "PT50 ···· 3233",
  temIban: true,
  ibanTitular: "Profissional de exemplo",
  mbway: "",
  desde: haHoras(24 * 120),
  avaliacao: 4.9,
  quantasAvaliacoes: 11,
  trabalhosConcluidos: 22,
  ultimasAvaliacoes: [
    { estrelas: 5, comentario: "Exemplo: pontual e cuidadoso com as escadas.", em: haHoras(48) },
    { estrelas: 5, comentario: null, em: haHoras(24 * 9) },
    { estrelas: 4, comentario: "Exemplo: chegou um pouco atrasado, mas avisou.", em: haHoras(24 * 20) },
  ],
};

let carteira: RespostaDaCarteira = {
  carteira: {
    porCobrar: 0,
    cativo: 357.2,
    disponivel: 420.5,
    aCaminho: 0,
    levantado: 1200,
    recebidoEmMao: 112.8,
    abatidoEmDividas: 0,
    totalGanho: 2090.5,
  },
  aPagarAClyon: 37.2,
  levantavel: 383.3,
  // O cativo do exemplo é todo do 904, ainda por fazer.
  cativoPorFazer: 357.2,
  bloqueioEmDinheiro: null,
  // d182: os trabalhos um a um, com o valor final dos do modelo de 15-11 (exemplos).
  trabalhos: [
    {
      negociacaoId: 904, pedidoId: 4080, servico: "Esvaziamento de casa", cliente: null, diaDoTrabalhoTexto: null,
      valor: 380, taxa: 38, recebe: 342, grupo: "retido", razao: "o trabalho está por fazer", falta: 342, recebidoEmTexto: null, como: null,
      valorFinal: valorFinalParaOParceiro(380, { cliente: 0, profissional: 0.1 }, "normal"),
    },
    {
      negociacaoId: 899, pedidoId: 4031, servico: "Recolha de móveis", cliente: null, diaDoTrabalhoTexto: "20/11/2026",
      valor: 150, taxa: 15, recebe: 135, grupo: "recebido", razao: "recebido em mão — pago pelo cliente no local", falta: 0, recebidoEmTexto: "20/11/2026", como: "em dinheiro, no local",
      valorFinal: valorFinalParaOParceiro(150, { cliente: 0, profissional: 0.1 }, "isento"),
    },
    {
      negociacaoId: 860, pedidoId: 3990, servico: "Recolha de monos", cliente: null, diaDoTrabalhoTexto: "02/11/2026",
      valor: 90, taxa: 5.4, recebe: 84.6, grupo: "recebido", razao: "pago", falta: 0, recebidoEmTexto: "06/11/2026", como: "transferência",
      valorFinal: null,
    },
  ],
  dividas: [
    {
      negociacaoId: 880,
      pedidoId: 4002,
      titulo: "Recolha de monos (exemplo)",
      total: 37.2,
      iva: 22.62,
      comissao: 14.58,
      recebidoDoCliente: 120,
      paga: false,
      abatida: false,
      abatidaNoLevantamento: false,
      nasceuEm: haHoras(30),
      venceEm: new Date(agora + 5 * 86_400_000).toISOString(),
      referencia: null,
    },
  ],
  // d167: o «Pagar» da carteira (o total, os trabalhos, a referência viva).
  pagar: {
    total: 37.2,
    dividas: [{ negociacaoId: 880, pedidoId: 4002, titulo: "Recolha de monos (exemplo)", total: 37.2 }],
    vivo: null,
    telemovel: "912345678",
  },
  movimentos: [
    { tipo: "trabalho", id: 904, pedidoId: 4080, titulo: "Esvaziamento de casa", zona: "Barreiro", valor: 357.2, fase: "a_executar", data: haHoras(30) },
    { tipo: "levantamento", id: 12, pedidoId: null, titulo: "Transferência para o IBAN", zona: null, valor: -600, fase: "pago", data: haHoras(24 * 6) },
    { tipo: "trabalho", id: 870, pedidoId: 3990, titulo: "Recolha de entulho", zona: "Almada", valor: 131.6, fase: "confirmado", data: haHoras(24 * 8) },
    { tipo: "trabalho", id: 860, pedidoId: 3950, titulo: "Recolha de monos", zona: "Seixal", valor: 112.8, fase: "pago", data: haHoras(24 * 35) },
  ],
  iban: "PT50 ···· 3233",
  temIban: true,
  titular: "Profissional de exemplo",
  temPedidoPendente: false,
};

const pedidosDeAjuda: Array<Record<string, unknown>> = [
  {
    id: 1,
    assunto: "pagamento",
    mensagem: "Exemplo: quando é que a transferência do pedido #3990 chega?",
    estado: "closed",
    respostas: [{ texto: "Exemplo: foi feita hoje de manhã; o banco costuma demorar um dia útil.", em: haHoras(24 * 7), por: "CLYON" }],
    createdAt: haHoras(24 * 8),
  },
];

/** Os dias indisponíveis do exemplo (d35), com as regras do site. */
let indisponiveis: Indisponibilidade[] = [];
let proximaIndisponibilidade = 1;

/** Responde como o site responderia, com os exemplos daqui. */
export async function pedirEmDemo<T>(caminho: string, metodo: string, corpo: unknown): Promise<T> {
  await new Promise((r) => setTimeout(r, 300));
  const c = (corpo ?? {}) as Record<string, unknown>;
  if (caminho === "/api/profissionais/entrar" || caminho === "/api/profissionais/sessao") {
    return { ok: true, nome: "Profissional de exemplo", token: "demo" } as T;
  }
  // O link do email da palavra-passe, e a candidatura do ecrã «registo».
  if (caminho === "/api/profissionais/definir-senha") {
    return { ok: true, nome: "Profissional de exemplo", token: "demo" } as T;
  }
  if (caminho === "/api/parceiros/candidatura") return { ok: true, repetida: false } as T;
  // As fotografias da carrinha da candidatura (d17, 04-11-2026): o endereço é o do próprio ficheiro.
  if (caminho === "/api/parceiros/candidatura/fotografias") return { ok: true, url: c.url } as T;
  // Mudar a palavra-passe devolve a sessão nova (25-10-2026); o «Sair» da Conta chama o sair-de-todos e ignora-a (d74, 20-11-2026).
  if (caminho === "/api/profissionais/palavra-passe" || caminho === "/api/profissionais/sair-de-todos") {
    return { ok: true, token: "demo" } as T;
  }
  if (caminho.startsWith("/api/profissionais/indisponibilidades")) {
    const id = Number(new URL(caminho, "https://exemplo.invalid").searchParams.get("id"));
    if (metodo === "DELETE") indisponiveis = indisponiveis.filter((i) => i.id !== id);
    if (metodo === "POST") {
      const lido = lerIndisponibilidade(c);
      // O ecrã já não deixa marcar o que a regra recusa; aqui, o recusado simplesmente não entra.
      if (lido.ok) {
        indisponiveis = [...indisponiveis, { id: proximaIndisponibilidade++, providerId: 0, ...lido.valor }].sort(
          (a, b) => a.inicioEm.getTime() - b.inicioEm.getTime(),
        );
      }
    }
    return { ok: true, indisponibilidades: indisponiveis.map(indisponibilidadeParaAApi) } as T;
  }
  if (caminho === "/api/profissionais/meus-pedidos") {
    return { nome: "Profissional de exemplo", pedidos: trabalhos } satisfies MeusPedidos as T;
  }
  if (caminho === "/api/profissionais/perfil") {
    if (metodo === "PUT") {
      const { iban, ...resto } = c;
      perfil = { ...perfil, ...(resto as Partial<Perfil>) };
      if (typeof iban === "string" && iban.length >= 8) {
        const limpo = iban.replace(/\s/g, "");
        perfil = { ...perfil, iban: `${limpo.slice(0, 4)} ···· ${limpo.slice(-4)}`, temIban: true };
        carteira = { ...carteira, iban: perfil.iban, temIban: true };
      }
      return { ok: true, guiaPorVerificar: false } as T;
    }
    return { perfil } as T;
  }
  if (caminho === "/api/profissionais/carteira") return carteira as T;
  if (caminho === "/api/profissionais/levantamento") {
    const valor = Number(c.valor);
    carteira = {
      ...carteira,
      carteira: { ...carteira.carteira, disponivel: carteira.carteira.disponivel - valor, aCaminho: carteira.carteira.aCaminho + valor },
      levantavel: Math.max(0, carteira.levantavel - valor),
      temPedidoPendente: true,
    };
    return { ok: true, id: 99 } as T;
  }
  if (caminho === "/api/profissionais/divida") {
    // d167: um pagamento na carteira pelo total (ou pelos marcados), com a referência na hora.
    const todas = carteira.pagar?.dividas ?? [];
    const marcadas = Array.isArray(c.negociacoes) ? (c.negociacoes as number[]) : todas.map((d) => d.negociacaoId);
    const valor = todas.filter((d) => marcadas.includes(d.negociacaoId)).reduce((t, d) => t + d.total, 0);
    const referencia = {
      metodo: (c.metodo === "mbway" ? "mbway" : "multibanco") as "mbway" | "multibanco",
      entidade: c.metodo === "mbway" ? null : "21921",
      referencia: "123 456 789",
      expiraEm: new Date(agora + 3 * 86_400_000).toISOString(),
      valor,
    };
    if (carteira.pagar && referencia.metodo === "multibanco") {
      carteira = { ...carteira, pagar: { ...carteira.pagar, vivo: { id: 1, ...referencia, negociacoes: marcadas } } };
    }
    return { ok: true, reaproveitada: false, referencia, pagamento: { id: 1, total: valor, negociacoes: marcadas } } as T;
  }
  if (caminho === "/api/profissionais/avisos-whatsapp") {
    perfil = { ...perfil, avisosNoWhatsApp: c.quer === true, avisosNoWhatsAppEm: c.quer === true ? new Date().toISOString() : null };
    return { ok: true, avisosNoWhatsApp: perfil.avisosNoWhatsApp } as T;
  }
  if (caminho === "/api/profissionais/foto-viatura") {
    const url = String(c.url ?? "");
    perfil = {
      ...perfil,
      fotosViatura: metodo === "DELETE" ? perfil.fotosViatura.filter((u) => u !== url) : [...perfil.fotosViatura, url],
    };
    return { ok: true, url, fotos: perfil.fotosViatura } as T;
  }
  if (caminho === "/api/profissionais/trabalho/fotos") return { url: c.url } as T;
  if (caminho === "/api/profissionais/ajuda") {
    if (metodo === "POST") {
      pedidosDeAjuda.unshift({ id: Date.now(), assunto: c.assunto, mensagem: c.mensagem, estado: "open", respostas: [], createdAt: new Date().toISOString() });
      return { ok: true, id: 2 } as T;
    }
    return { pedidos: pedidosDeAjuda } as T;
  }
  if (caminho === "/api/maps/autocomplete") {
    const q = String(c.input ?? "");
    return {
      predictions: [
        { placeId: "a", description: `${q}, Seixal, Portugal`, mainText: q, secondaryText: "Seixal, Portugal (exemplo)" },
        { placeId: "b", description: `${q}, Almada, Portugal`, mainText: q, secondaryText: "Almada, Portugal (exemplo)" },
      ],
    } as T;
  }
  if (caminho === "/api/maps/place-details") {
    return { ok: true, formattedAddress: c.placeId === "b" ? "Rua de Exemplo 2, Almada" : "Rua de Exemplo 1, Seixal", lat: 38.65, lng: -9.11 } as T;
  }
  if (caminho === "/api/profissionais/agenda/duracao") {
    trabalhos = trabalhos.map((t) => (t.negociacaoId === c.negociacaoId ? { ...t, duracaoMinutos: Number(c.minutos) } : t));
    return { ok: true, duracaoMinutos: Number(c.minutos) } as T;
  }
  if (caminho === "/api/profissionais/arquivar") {
    trabalhos = trabalhos.map((t) =>
      t.negociacaoId === c.negociacaoId ? { ...t, arquivadoEm: c.arquivar === false ? null : new Date().toISOString() } : t,
    );
    return { ok: true, arquivado: c.arquivar !== false } as T;
  }
  if (caminho === "/api/profissionais/negociacao" && metodo === "POST") {
    trabalhos = trabalhos.map((t) => {
      if (t.negociacaoId !== c.negociacaoId) return t;
      if (c.accao === "desistir" || c.accao === "recusar") return { ...t, estado: "desistida" };
      if (c.accao === "aceitar") return { ...t, estado: "aguarda_contratacao", valorAcordado: t.querPagar ?? t.valorFixo };
      const propostas = [...JSON.parse(t.propostas ?? "[]"), { por: "profissional", valor: c.valor, criadaEm: new Date().toISOString(), estado: "pendente" }];
      return { ...t, propostas: JSON.stringify(propostas) };
    });
    return { ok: true } as T;
  }

  // ── O trabalho contratado (fase 3): uma imitação simples das regras do site ──
  const mudar = (fn: (t: Trabalho) => Trabalho) => {
    trabalhos = trabalhos.map((t) => (t.negociacaoId === c.negociacaoId ? fn(t) : t));
  };
  const agoraIso = new Date().toISOString();
  if (caminho === "/api/profissionais/agenda" && metodo === "POST") {
    // Vazio desmarca (versão 12), como no site.
    mudar((t) => ({ ...t, dataCombinada: c.quando ? `${String(c.quando)}:00+01:00` : null }));
    return { ok: true } as T;
  }
  // d144: «Adicionar à minha agenda» — na demonstração, o Google Agenda sem dados de ninguém.
  if (caminho.startsWith("/api/profissionais/pedidos/") && caminho.endsWith("/agenda") && metodo === "POST") {
    return {
      ok: true,
      google: "https://calendar.google.com/calendar/render?action=TEMPLATE&text=CLYON%20%23900",
      ics: "https://calendar.google.com/calendar/render?action=TEMPLATE&text=CLYON%20%23900",
    } as T;
  }
  if (caminho === "/api/profissionais/pedido-do-link") return { ok: true, negociacaoId: 901 } as T;
  if (caminho === "/api/profissionais/esqueci-palavra-passe") {
    return {
      ok: true,
      mensagem: "Se este email tiver conta de profissional na CLYON, a ligação chega dentro de instantes. Serve uma vez e dura 24 horas.",
    } as T;
  }
  if (caminho === "/api/profissionais/trabalho/etapa") {
    mudar((t) =>
      c.etapa === "a_caminho"
        ? { ...t, aCaminhoEm: t.aCaminhoEm ?? agoraIso }
        : { ...t, aCaminhoEm: t.aCaminhoEm ?? agoraIso, chegouEm: t.chegouEm ?? agoraIso },
    );
    // Como a rota desde 28-10-2026 (d11): diz se o WhatsApp saiu — num Trabalho CLYON, nunca.
    const clyon = trabalhos.find((t) => t.negociacaoId === c.negociacaoId)?.ofertaClyon != null;
    return { ok: true, primeiraVez: true, whatsapp: !clyon } as T;
  }
  if (caminho === "/api/profissionais/trabalho/ajuste") {
    mudar((t) => {
      const v = t.ajuste ?? AJUSTE_LIVRE;
      if (metodo === "DELETE" && v.pendente) {
        // Retirar não conta para os dois.
        const ultimo = { ...v.pendente, estado: "cancelado" as const };
        const restantes = v.restantes + 1;
        return { ...t, ajuste: { pendente: null, ultimo, restantes, porqueNao: restantes > 0 ? null : JA_PEDIU_DOIS } };
      }
      const antigo = t.valorAcordado ?? 0;
      const novo = Number(c.valorNovo);
      const ajuste = { pedidoEm: agoraIso, valorAntigo: antigo, valorNovo: novo, motivo: String(c.motivo), fotos: (c.fotos as string[]) ?? [] };
      const restantes = v.restantes - 1;
      if (novo < antigo) {
        const ultimo = { ...ajuste, estado: "descida" as const };
        return {
          ...t,
          valorAcordado: novo,
          recebeSeFechado: novo * (1 - t.taxas.profissional),
          ajuste: { pendente: null, ultimo, restantes, porqueNao: restantes > 0 ? null : JA_PEDIU_DOIS },
        };
      }
      const pendente = { ...ajuste, estado: "pendente" as const, expiraEm: fimDoDiaEmLisboa() };
      return { ...t, ajuste: { pendente, ultimo: pendente, restantes, porqueNao: "Já tem um pedido de ajuste à espera do cliente." } };
    });
    return { ok: true } as T;
  }
  if (caminho === "/api/profissionais/trabalho/horas") {
    // Como a rota de 31-10-2026: conta as horas (quarto de hora, mínimo MINIMO_DE_HORAS) e o total.
    const t = trabalhos.find((x) => x.negociacaoId === c.negociacaoId);
    if (!t?.porHora || t.valorAcordado == null) return { ok: false } as T;
    const lido = intervaloDasHoras({ dia: diaEmLisboa(new Date()), inicio: c.inicio, fim: c.fim });
    if (!lido.ok) throw new Error(lido.erro);
    const m = t.materiais ?? null;
    const q = lerQuantidadesUsadas(c.materiais, m);
    const valorDasHoras = totalDasHoras(t.valorAcordado, lido.intervalo.horasFaturadas, materiaisUsados(m, q).total);
    const linha = {
      horasInicioEm: lido.intervalo.inicioEm,
      horasFimEm: lido.intervalo.fimEm,
      horasMinutos: lido.intervalo.minutos,
      horasFaturadas: lido.intervalo.horasFaturadas,
      valorPorHora: t.valorAcordado,
      valorDasHoras,
      horasMarcadasEm: agoraIso,
      materiaisJson: m ? JSON.stringify(m) : null,
      materiaisUsadosJson: JSON.stringify(q),
    };
    const resumo = resumoDasHoras(linha, t.taxas, "iva_incluido");
    mudar((x) =>
      x.porHora
        ? {
            ...x,
            porHora: {
              ...x.porHora,
              marcadas: true,
              resumo,
              estadoTexto: estadoDasHorasParaQuemFez(linha),
              campos: { dia: null, inicio: String(c.inicio), fim: String(c.fim), materiais: q },
              podeDarPorFeito: true,
            },
          }
        : x,
    );
    return { ok: true, primeiraVez: true, horas: resumo, mensagem: resumo?.textoParaQuemFez ?? null } as T;
  }
  if (caminho === "/api/profissionais/trabalho" && metodo === "POST") {
    // Como a rota desde 30-10-2026: sem fotografias, e o prazo corre sempre.
    const fotografias = Array.isArray(c.fotos) ? c.fotos.length : 0;
    const dias = DIAS_ATE_LIBERTAR_SOZINHO;
    mudar((t) => ({
      ...t,
      fase: "a_confirmar",
      execucaoEnviadaEm: agoraIso,
      provaJson: JSON.stringify({ fotos: c.fotos ?? [], nota: c.nota, em: agoraIso }),
      diasAteLibertar: dias,
    }));
    // A frase do caminho certo, como a rota desde 28-10-2026 (d4).
    const ofertaClyon = trabalhos.find((t) => t.negociacaoId === c.negociacaoId)?.ofertaClyon != null;
    const mensagem = mensagemDepoisDeFeito({ comFotografias: fotografias > 0, ofertaClyon });
    return { ok: true, mensagem, fotografias, confirmacaoAutomaticaEmDias: dias } as T;
  }
  return { ok: true } as T;
}
