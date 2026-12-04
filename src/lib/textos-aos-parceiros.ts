import { FOLGA_DO_RELOGIO_MS, MINUTOS_DO_ARREDONDAMENTO, minimoDeHorasEmPalavras } from "./horas-do-trabalho";
import { CONTRATADOS_ATE_CURTA, FATURA_UNICA_DESDE, FATURA_UNICA_DESDE_CURTA } from "./taxas-plataforma";
import { dataPorExtensoEmLisboa } from "./hora-de-lisboa";
import { REGIME_DE_IVA_OBRIGATORIO_DESDE } from "./novo-modelo";
import { ATENDIMENTO_POR_EXTENSO } from "./horario-de-atendimento";

/**
 * OS TEXTOS DOS PARCEIROS QUE A VITÓRIA E A AJUDA DIZEM IGUAL — d10 (CEO e dono,
 * 27-11-2026). Puro. O que a Vitória responde no WhatsApp a quem tem ficha de
 * parceiro e o que a Ajuda do painel e da app CLYON Pro lê (`ajuda-plataforma.ts`)
 * vêm daqui: uma só redacção, para nunca divergirem (a mensagem do aviso d134
 * também usa as frases do iPhone e do Gmail).
 *
 * «Parceiro» ao cliente e ao público; sem «no próprio dia», sem garantias.
 */

/** «de segunda a sábado, das 9h às 20h» — o horário de atendimento (`ATENDIMENTO`). */
export const HORARIO_DE_RESPOSTA = ATENDIMENTO_POR_EXTENSO;

/** Quando respondem — a pergunta da Ajuda e a resposta da Vitória. */
export const QUANDO_RESPONDEM =
  `Respondemos ${HORARIO_DE_RESPOSTA}, por aqui e por email. ` +
  "Fora desse horário, respondemos quando voltarmos a abrir. Se for urgente, ligue-nos.";

/** A frase que a app mostra depois de enviar um pedido de ajuda. */
export const RESPOSTA_AO_PEDIDO_DE_AJUDA = `Respondemos ${HORARIO_DE_RESPOSTA}, por aqui e por email. Se for urgente, ligue-nos.`;
export const PEDIDO_DE_AJUDA_ENVIADO = `Recebemos o seu pedido. ${RESPOSTA_AO_PEDIDO_DE_AJUDA}`;

/**
 * «Não me aparecem pedidos» — serviços, raio, avisos, valor em atraso e a zona
 * de trabalho. `limiteKm` é o das Configs (`zona_km_maximo`); sem ele (a Ajuda
 * não o lê) diz-se a regra sem número, para nunca haver um 200 escrito à mão.
 */
export function textoSemPedidos(limiteKm: number | null): string {
  const zona =
    limiteKm != null && limiteKm > 0
      ? `A CLYON só trabalha até ${limiteKm} km de Lisboa (numa mudança conta a origem): um pedido mais longe não chega aos parceiros. `
      : "A CLYON só trabalha numa zona à volta de Lisboa (numa mudança conta a origem): um pedido muito longe não chega aos parceiros. ";
  return (
    "Um pedido só lhe aparece se for de um serviço que a CLYON tem ativo e que o parceiro escolheu fazer, e se a morada ficar dentro do seu raio. " +
    "Em Serviços e raio confirme as categorias e o raio: apertar o raio ou tirar uma categoria faz os pedidos desaparecerem sem aviso. " +
    "Confirme também que tem as notificações ligadas. " +
    "Se tem um valor em atraso, continua a ver os pedidos, mas não pode propor até o pagar. " +
    zona +
    "Se está tudo certo e passaram dias sem nenhum, diga-nos o seu raio e as categorias que escolheu."
  );
}

/** Entrar e a palavra-passe. */
export const ENTRAR_E_PALAVRA_PASSE =
  "Entre na app CLYON Pro ou no painel com o mesmo email e palavra-passe. " +
  "Se não se lembra da palavra-passe, carregue em «Esqueci-me da palavra-passe» no ecrã de entrada: chega-lhe um email para escolher outra. " +
  "Se continuar sem conseguir entrar, diga-nos o email com que se inscreveu.";

/** iPhone: o painel no browser. */
export const IPHONE_USA_O_PAINEL =
  "A app CLYON Pro está, por agora, em teste só para Android. No iPhone faz tudo no painel, no browser do telemóvel, com o mesmo email e palavra-passe.";

/** A linha do iPhone no aviso d134. */
export const FRASE_DO_IPHONE_NO_AVISO =
  "Se tem iPhone, a app ainda não está para si: use o painel no browser do telemóvel, com o mesmo email e palavra-passe.";

/** A Play pede o Gmail — a frase do aviso: responde-se à própria mensagem. */
export const RESPONDA_COM_O_GMAIL = "responda a esta mensagem com o Gmail do seu telemóvel e pomo-lo na lista.";

/** O Gmail do teste: já recebido (nunca o repete) — passa à equipa. */
export const GMAIL_RECEBIDO =
  "Obrigada. Já passei o seu Gmail à equipa para o pôr na lista de testadores; assim que estiver, avisamos por aqui.";

/** O Gmail do teste: falta dizê-lo. */
export const PEDIR_O_GMAIL =
  "Para a Play lhe mostrar a app, a equipa tem de pôr o seu Gmail na lista de testadores. Responda só com o Gmail que usa no telemóvel e passo-o à equipa.";

/** A etiqueta com que a conversa passa à equipa (o que há a fazer). */
export const ETIQUETA_DO_GMAIL_DO_TESTE = "Parceiro enviou o Gmail do teste — pôr na lista de testadores";

/** Parar e voltar a receber avisos. */
export const PARAR_E_VOLTAR_A_RECEBER_AVISOS =
  "Para deixar de receber os avisos de pedido novo por WhatsApp, responda PARAR a um deles. " +
  "Para voltar a recebê-los, ligue os avisos de pedido novo no WhatsApp em A minha conta, na app CLYON Pro ou no painel. " +
  "As notificações da app mudam-se nas definições do telemóvel.";

/*
 * d55 (04-12-2026, CEO e dono) — O REGIME DE IVA E A FATURA ÚNICA, DITOS IGUAL
 * na Ajuda e (o I&D liga-o) na Vitória. As datas saem TODAS das constantes de
 * `taxas-plataforma.ts`: nunca «16/12» nem «15/12» escritos aqui. Nunca se
 * aconselha o regime: quem não sabe qual é confirma com o contabilista.
 */

/** O dia do bloqueio, da constante que o código usa para bloquear («16 de dezembro de 2026»). */
export const DIA_DO_BLOQUEIO_DO_REGIME = dataPorExtensoEmLisboa(REGIME_DE_IVA_OBRIGATORIO_DESDE);

/** O ecrã onde se indica o tipo de fatura (app CLYON Pro: Conta › Faturação e IVA; no painel, o mesmo nome). */
export const ECRA_DO_REGIME = "Conta › Faturação e IVA";

/** O regime de IVA (frase revista pelo Jurídico, 04-12-2026): sem «regime confirmado», sem aconselhar. */
export const REGIME_DE_IVA_OBRIGATORIO_TEXTO =
  `A partir de ${DIA_DO_BLOQUEIO_DO_REGIME}, às 00h de Lisboa, se não tiver indicado no seu perfil o tipo de fatura que emite (com IVA ou com isenção de IVA), não poderá aceitar pedidos nem enviar propostas. ` +
  `Indique-o em ${ECRA_DO_REGIME}; tem de corresponder à verdade. Se não souber qual é o seu regime, confirme com o seu contabilista.`;

/**
 * d56 (04-12-2026) — O «SAIBA MAIS» POR BAIXO DA ESCOLHA DO REGIME (painel e app CLYON Pro
 * leem estas constantes). Diz o tipo de fatura de cada opção; nunca aconselha um regime.
 */
export const REGIME_DE_IVA_SAIBA_MAIS_ROTULO = "Saiba mais";
export const REGIME_DE_IVA_EXPLICACAO =
  "Isento de IVA (art. 53.º do CIVA): as faturas que emite saem sem IVA. " +
  "Normal — 23 %: as faturas que emite saem com IVA. " +
  "Se não souber qual é o seu regime, confirme com o seu contabilista.";

/** «15/12/2026» e «16/12/2026», das constantes. */
const ANO_DA_FATURA_UNICA = FATURA_UNICA_DESDE.getUTCFullYear();
export const CONTRATADOS_ATE_COM_ANO = `${CONTRATADOS_ATE_CURTA}/${ANO_DA_FATURA_UNICA}`;
export const FATURA_UNICA_DESDE_COM_ANO = `${FATURA_UNICA_DESDE_CURTA}/${ANO_DA_FATURA_UNICA}`;

/** Quantas faturas tem um trabalho, antes e depois da fatura única (frase revista pelo Jurídico). */
export const FATURA_UNICA_TEXTO =
  `Os trabalhos contratados até ${CONTRATADOS_ATE_COM_ANO} mantêm as duas faturas; nos contratados a partir de ${FATURA_UNICA_DESDE_COM_ANO} há uma só fatura ao cliente, a do parceiro, e a CLYON fatura ao parceiro apenas a taxa da plataforma, isenta de IVA.`;

/**
 * A ressalva que a Ajuda leva sempre depois da fatura única: pode haver trabalhos
 * contratados até à véspera ainda em curso (a ordem fala em 60 dias; tirar a
 * ressalva é uma decisão, não um prazo automático).
 */
export const RESSALVA_DOS_CONTRATADOS_ANTES =
  `Um trabalho contratado até ${CONTRATADOS_ATE_COM_ANO} continua com as duas faturas, mesmo que feche depois.`;

/** A resposta completa da pergunta das faturas, com a ressalva. */
export const FATURAS_DO_TRABALHO_RESPOSTA = `${FATURA_UNICA_TEXTO} ${RESSALVA_DOS_CONTRATADOS_ANTES}`;

/*
 * d57 (04-12-2026) — A FOLHA DE HORAS NUMA MUDANÇA. Os números saem de
 * `horas-do-trabalho.ts` (arredondamento, folga do «agora», mínimo): nunca à mão.
 */
export const FOLHA_DE_HORAS_RESPOSTA =
  "Preenche-se no dia do trabalho: a hora de início e a de fim de cada dia (se o trabalho teve mais de um dia, acrescente os dias). " +
  `A hora de fim pode ser «agora», com ${FOLGA_DO_RELOGIO_MS / 60_000} minutos de folga. ` +
  `Conta-se ao quarto de hora, para cima (${MINUTOS_DO_ARREDONDAMENTO} minutos), com o mínimo da tarifa do parceiro (${minimoDeHorasEmPalavras()} se não tiver outra). ` +
  "O cliente confirma ou contesta as horas. Sem a folha, o trabalho não se dá por feito; e não é preciso carregar em «Cheguei».";
