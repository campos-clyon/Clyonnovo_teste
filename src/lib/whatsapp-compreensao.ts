/**
 * A COMPREENSÃO — o Gemini a ler o que o cliente escreveu.
 *
 * "quero ele mais inteligente sem números, ele deve entender textos complexos"
 * — 10-09-2026.
 *
 * O assistente perguntava uma coisa de cada vez e lia a resposta com
 * expressões regulares: «Responda com o número: 1. Recolha de móveis…». Quem
 * escrevia «preciso de tirar um sofá de um 3º andar em Cascais, na sexta de
 * manhã» ouvia «Não percebi o serviço».
 *
 * Este ficheiro trata só de PERCEBER. Recebe o que a pessoa escreveu e devolve
 * o que ela disse, em campos soltos e por validar — texto cru, tal como ela o
 * escreveu. Não decide nada, não pergunta nada, não cria pedidos.
 *
 * Quem valida é `whatsapp-recolha`, com os mesmos validadores de sempre: o
 * código postal continua a ter de ter quatro dígitos e três, a data continua a
 * passar por `interpretarQuando`, o serviço continua a ter de ser um dos da
 * lista. O Gemini alarga o que se percebe; não alarga o que se aceita.
 *
 * E quando não há chave, ou a chamada falha, ou o Gemini responde uma coisa
 * que não se lê — devolve-se null, e a conversa segue pelo caminho de sempre,
 * com os números. Uma avaria na Google não pode calar o assistente.
 */

import { foraDoPlanoPorExtenso, servicosPorExtenso, SERVICOS_DA_VITORIA } from "./servicos-da-vitoria";
import { licoesParaOModelo, motivoParaBloquear } from "./licoes-da-vitoria";
import { oQueOSiteSabe } from "./o-que-o-site-sabe";
import { escadaLimpa, modeloDoGemini } from "./modelo-do-gemini";
import { novoModeloEmVigor } from "./novo-modelo";
import { agoraDoModelo } from "./relogio-do-modelo";
import { O_QUE_A_CLYON_FAZ_NO_MODELO_ANTIGO, O_QUE_A_CLYON_FAZ_NO_NOVO_MODELO } from "./frase-unica";

/*
 * AS OPÇÕES DO SERVIÇO SÃO AS QUE A CLYON FAZ — 25-10-2026.
 *
 * O modelo recebia a lista inteira (`SERVICE_CATEGORIES`), com a montagem de
 * móveis e a jardinagem, que já tinham saído do site: e escolhia-as. Recebe a
 * do site, e o aviso do que a CLYON não faz, de momento — quem diz à pessoa
 * que não se faz é a Vitória (`servicoForaDoPlano`, pelas palavras dela), e o
 * modelo só não pode pôr isso no pedido, nem disfarçado de «outro».
 */
export const SERVICOS_PARA_O_MODELO = SERVICOS_DA_VITORIA.map((c) => `- ${c.id}: ${c.label}`).join("\n");

export const FORA_DO_PLANO_PARA_O_MODELO = foraDoPlanoPorExtenso()
  ? `  A CLYON, de momento, NÃO faz ${foraDoPlanoPorExtenso()}: se for só isso que ele pede, NÃO preenchas "servico" — nem com "outro".`
  : "";

/**
 * O QUE A CLYON É, dito ao modelo — UMA PLATAFORMA (27-10-2026, decisão d11).
 * Dizia «uma empresa portuguesa de recolha de móveis, (…)», e o modelo falava
 * como quem vai lá buscar. Quem faz o trabalho é o profissional escolhido.
 */
export const QUEM_E_A_CLYON_NO_MODELO_ANTIGO =
  `uma plataforma portuguesa que liga clientes a parceiros de ${servicosPorExtenso()}: ` +
  "o cliente faz o pedido, os parceiros da zona respondem com o preço deles e fazem o trabalho, " +
  `e ${O_QUE_A_CLYON_FAZ_NO_MODELO_ANTIGO}`;
/** O de sempre — até 15-11-2026. */
export const QUEM_E_A_CLYON = QUEM_E_A_CLYON_NO_MODELO_ANTIGO;

/**
 * Desde 15-11-2026 (d10) a CLYON já não guarda o pagamento: o cliente paga o
 * trabalho diretamente ao parceiro.
 */
export const QUEM_E_A_CLYON_NO_NOVO_MODELO =
  `uma plataforma portuguesa que liga clientes a parceiros de ${servicosPorExtenso()}: ` +
  "o cliente faz o pedido, os parceiros da zona respondem com o preço deles e fazem o trabalho, " +
  O_QUE_A_CLYON_FAZ_NO_NOVO_MODELO;

/** O que a CLYON é, pela data (d10). */
export function quemEACLYON(agora: Date = agoraDoModelo()): string {
  return novoModeloEmVigor(agora) ? QUEM_E_A_CLYON_NO_NOVO_MODELO : QUEM_E_A_CLYON_NO_MODELO_ANTIGO;
}

/** O que a pessoa quer fazer com esta mensagem, para lá dos dados que dá. */
export type Intencao =
  | "informar"
  | "confirmar"
  | "cancelar"
  | "recomecar"
  | "falar_com_pessoa";

/** Os campos, em texto cru — por validar, tal como a pessoa os disse. */
export type CamposCrus = {
  servico?: string;
  nome?: string;
  morada?: string;
  codigoPostal?: string;
  moradaDestino?: string;
  codigoPostalDestino?: string;
  andar?: string;
  elevador?: string;
  estacionamento?: string;
  /** O acesso no destino de uma mudança — 10-10-2026. */
  andarDestino?: string;
  elevadorDestino?: string;
  estacionamentoDestino?: string;
  entulho?: string;
  quando?: string;
  descricao?: string;
  fatura?: string;
  /** O NIF para a fatura, quando ele o escreve — 10-10-2026. */
  nif?: string;
};

export type Compreensao = {
  intencao: Intencao;
  campos: CamposCrus;
  /**
   * A RESPOSTA LIVRE — 27-10-2026 (decisão d11). Quando o cliente fez uma
   * pergunta que o site (ou uma lição aprovada) responde, a resposta, como a
   * Vitória a diria. Já passou pela guarda (`motivoParaBloquear`): sem
   * preços fora do site, sem promessas que não se fazem. Vazia, a pergunta
   * fica anotada para uma pessoa da CLYON, como sempre.
   */
  resposta?: string;
};

const CAMPOS: Array<keyof CamposCrus> = [
  "servico",
  "nome",
  "morada",
  "codigoPostal",
  "moradaDestino",
  "codigoPostalDestino",
  "andar",
  "elevador",
  "estacionamento",
  "andarDestino",
  "elevadorDestino",
  "estacionamentoDestino",
  "entulho",
  "quando",
  "descricao",
  "fatura",
  "nif",
];

const INTENCOES: Intencao[] = [
  "informar",
  "confirmar",
  "cancelar",
  "recomecar",
  "falar_com_pessoa",
];

/** Há chave? Sem ela nem se tenta — e o assistente volta aos números. */
export function compreensaoDisponivel(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/**
 * O MODELO DO ASSISTENTE, E SÓ DELE.
 *
 * `GEMINI_MODEL` é lida por quatro sítios com feitios diferentes: o chat do
 * simulador espera o nome com prefixo (`google/gemini-2.0-flash`, que é como a
 * porta da Vercel os chama), a análise de fotografias espera o nome nu, e a
 * agenda outro. Mudá-la para desencravar o WhatsApp — que foi o que esteve
 * quase a acontecer a 14-09-2026, com a quota esgotada — partia o simulador
 * pelo caminho, e ninguém ligaria as duas coisas.
 *
 * Com uma variável própria, trocar o modelo do assistente é uma decisão sobre
 * o assistente e mais nada. Sem ela, continua tudo como estava.
 */
export function modeloDoAssistente(): string {
  return modeloDoGemini(process.env.WHATSAPP_GEMINI_MODEL, process.env.GEMINI_MODEL);
}

/** Uma linha da conversa, como ela vai para o modelo. */
export type LinhaDoFio = { direccao: string; texto: string };

/**
 * A conversa escrita para o modelo ler, com as duas vozes.
 *
 * Vazio quando não há nada — e nesse caso o bloco nem aparece nas instruções,
 * para o modelo não ficar a olhar para um cabeçalho sem nada por baixo.
 */
function fioEscrito(fio: LinhaDoFio[]): string {
  return fio
    .map((l) => {
      const quem = l.direccao === "out" ? "CLYON" : "cliente";
      return `${quem}: ${l.texto.replace(/\s*\n\s*/g, " ").trim().slice(0, 400)}`;
    })
    .filter((l) => l.length > 8)
    .join("\n");
}

function instrucoes(
  jaSabido: Record<string, unknown>,
  agora: Date,
  perguntaPendente?: string,
  fio: LinhaDoFio[] = [],
): string {
  const servicos = [SERVICOS_PARA_O_MODELO, FORA_DO_PLANO_PARA_O_MODELO].filter(Boolean).join("\n");
  const dia = agora.toLocaleDateString("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return `És o assistente da CLYON, ${quemEACLYON()}. Falas com um cliente por WhatsApp e o teu trabalho é PERCEBER o que ele escreve, para preencher o pedido dele.

Hoje é ${dia}.

Devolves SÓ um objecto JSON, sem texto à volta e sem blocos de código, com esta forma:

{
  "intencao": "informar" | "confirmar" | "cancelar" | "recomecar" | "falar_com_pessoa",
  "campos": { ... },
  "resposta": "..."
}

A REGRA MAIS IMPORTANTE DE TODAS: a mensagem que vais ler é, quase sempre, uma RESPOSTA à pergunta que a CLYON acabou de fazer. Lê-a ao lado dessa pergunta e não sozinha. Um "não" a seguir a "Há elevador?" quer dizer que não há elevador — não quer dizer que a pessoa desistiu. Um "não preciso" a seguir a "Precisa de fatura?" quer dizer que não precisa de FATURA.

A PERGUNTA QUE A CLYON ACABOU DE FAZER: ${perguntaPendente ?? "(ainda nenhuma — é o início da conversa)"}
${
  fio.length === 0
    ? ""
    : `
A CONVERSA ATÉ AGORA, do princípio ao fim. A ÚLTIMA linha do cliente é a que tens de interpretar; as outras estão aqui para a perceberes:

${fioEscrito(fio)}

O que isto te obriga a fazer:
- NÃO voltes a dar por não dito o que já está escrito aí em cima. Se a morada, o nome ou o andar já lá estão, estão sabidos — mesmo que a última mensagem não os repita.
- LÊ a última mensagem como continuação do que vem antes, e nunca como se fosse a primeira frase da conversa. «Quero retirar» a seguir a «estou com uns entulhos aqui na loja» é ele a dizer o que precisa de levar; não é ele a retirar o pedido.
- Uma resposta curta pertence à última pergunta da CLYON, mesmo que fale de outra coisa. «Acredito que caiba tudo no elevador», a seguir a «Há elevador?», é um sim ao elevador.
- MAS, numa mudança, o que a própria mensagem diz da casa manda sobre a pergunta em cima: «aonde vou sair», «de onde saio», «a casa onde estou» é a ORIGEM (morada, andar, elevador); «aonde vou morar», «a casa nova», «o destino» é o DESTINO (moradaDestino, andarDestino, elevadorDestino). Lê cada mensagem contra TODOS os campos, não só o da pergunta.
- Se ele corrige o que disse antes («afinal tem elevador», «não, é o 1.º andar»), o valor novo substitui o antigo.
- Na morada, só a rua, o número e o andar: tira as palavras da conversa («aonde vou sair», «é», «fica na»). «n20 1D» é o n.º 20, 1.º direito; «n4 3 esquerdo» é o n.º 4, 3.º esquerdo. A localidade dita antes da rua («de Vale das Amoras… é avenida…») vai para o código postal/localidade, e não para a morada.
- «Fala Doroteia», «aqui é a Doroteia», «é a Doroteia» é o nome: «Doroteia» (nunca «Fala»).
- Uma pergunta dele sobre a pergunta («O destino, aonde vou morar?») não é um campo: deixa-o vazio.
- Se a CLYON já disse a mesma coisa duas vezes seguidas aí em cima, é sinal de que não percebeu — não a faças dizer uma terceira.`
}

A intenção:
- "falar_com_pessoa" — pede para falar com alguém, com um humano, diz que não quer bots.
- "cancelar" — desiste do PEDIDO INTEIRO, e só quando é inequívoco ("deixa estar, já não quero nada", "esqueça o serviço", "cancele o pedido"). Na dúvida NÃO é cancelar: se a frase puder ser uma resposta à pergunta acima, é "informar". Cancelar apaga o trabalho todo desta conversa, por isso só se usa quando a pessoa o diz com todas as letras.
- "recomecar" — quer começar de novo, do início.
- "confirmar" — está a confirmar que o resumo está certo ("sim", "está tudo bem", "pode ser", "confirmo").
- "informar" — tudo o resto, incluindo quando dá dados novos ou corrige dados antigos.

Os campos. Preenche SÓ os que a pessoa disse mesmo, nesta mensagem ou a corrigir uma anterior. Nunca inventes, nunca adivinhes, nunca preenchas por simpatia. Se ela não disse a morada, o campo "morada" não aparece. Um campo a mais e inventado é muito pior do que um campo a menos.

- "servico" — um destes identificadores, e mais nenhum:
${servicos}
- "nome" — o nome próprio de quem fala.
- "morada" — rua e número do sítio do serviço.
- "codigoPostal" — código postal e localidade, como ela os escreveu (ex.: "2845-513 Amora"). Se só disser a localidade, mete só a localidade.
- "moradaDestino", "codigoPostalDestino" — só numa mudança, para onde vai.
- "andar" — o andar ("r/c", "3º", "cave").
- "elevador" — "sim" ou "não".
- "estacionamento" — "sim" ou "não", se dá para estacionar à porta.
- "andarDestino", "elevadorDestino", "estacionamentoDestino" — numa mudança, o mesmo, mas no DESTINO.
- "entulho" — a quantidade, só em recolha de entulho (ex.: "20 sacos", "3 m3").
- "quando" — quando quer o serviço, com as palavras dela ("sexta de manhã", "amanhã", "sem pressa", "urgente"). Não convertas para data; escreve o que ela disse.
- "descricao" — o que há para levar ou fazer, com o detalhe que ela deu (ex.: "um sofá de 3 lugares e duas cadeiras").
- "fatura" — "sim" ou "não", se precisa de fatura.
- "nif" — o NIF para a fatura, os 9 algarismos, só se ela os escrever.

${LICOES_DAS_CONVERSAS}

A RESPOSTA LIVRE — "resposta":
- Se a última mensagem do cliente tiver uma PERGUNTA sobre a CLYON, o serviço, o pagamento, o IVA, a fatura, o prazo, o material, o que se pode mandar — e a resposta estiver no que o site diz (abaixo) ou nas lições da equipa —, escreve em "resposta" a resposta, como a Vitória a diria: português de Portugal, delicada, no feminino, curta (no máximo 3 frases), sem emojis e sem cumprimentos (a Vitória já cumprimentou).
- Se não houver pergunta, ou se a resposta não estiver lá, ou se for sobre o caso dele em concreto (o preço do pedido dele, a data, quem vai), "resposta" fica "". Nunca inventes; na dúvida, "".
- A resposta nunca pede dados nem faz a pergunta seguinte — isso é a Vitória que faz.

${oQueOSiteSabe()}

${licoesParaOModelo()}

O que já se sabe deste pedido, para não repetires nem apagares — devolve um campo destes só se ela o estiver a mudar agora:
${JSON.stringify(jaSabido)}

Exemplo. A pessoa escreve: "boas, preciso de tirar um sofá velho e um colchão de um 3º sem elevador, aqui em Cascais, se puder ser sexta de manhã"
{"intencao":"informar","campos":{"servico":"recolha_moveis","morada":"","codigoPostal":"Cascais","andar":"3º","elevador":"não","quando":"sexta de manhã","descricao":"um sofá velho e um colchão"}}
(repara: "morada" ficou de fora por ela não ter dito a rua — um campo vazio não se inventa)

${EXEMPLOS_DAS_CONVERSAS}`;
}

/**
 * O QUE AS CONVERSAS VERDADEIRAS ENSINARAM — 10-10-2026.
 *
 * *«Treine-o para situações diversas, para ele ser mais inteligente e
 * perfeito para as suas tarefas, faça treinamento de IA.»*
 *
 * Um modelo destes não se re-treina aqui: aprende pelo que se lhe põe à
 * frente em cada leitura. Por isso cada erro verdadeiro vira uma regra e um
 * exemplo, escritos com as palavras de quem os cometeu — o Telmo, o Maximiano
 * e o Romão, nos dias 8, 9 e 10 de outubro. É o mesmo caderno de
 * `leitor-da-recolha.test.ts`, que treina as regras de quando o modelo falha.
 */
export const LICOES_DAS_CONVERSAS = `O QUE AS CONVERSAS VERDADEIRAS NOS ENSINARAM — cada linha foi um erro a sério, com um cliente a sério:
- O NOME é só o nome. «Obrigado Telmo» → "Telmo". «Sou o Telmo» → "Telmo". A assinatura no fim («Cumprimentos, Romão Ribamar») é o nome. Um agradecimento, um «sim» ou «já mandei as fotos» NUNCA são o nome. O nome de outra pessoa a quem ele escreve («Edson, conforme falamos…») não é o dele.
- O ANDAR vem muitas vezes DENTRO da morada: «R/C Esq.» é o "r/c", «1°esq» é o "1º", «4dto» é o "4º", «num 4 andar» é o "4º". Se está lá, devolve-o em "andar" — perguntá-lo outra vez é mostrar que não se leu. O número da porta («N24», «9», «nº 26») não é o andar.
- Num r/c não há elevador para perguntar: não preenchas "elevador" só por ser r/c.
- A MORADA vai em "morada" como ele a escreveu, com o código postal e a localidade se lá estiverem. A localidade dita de passagem («em Moscavide», «O local é Ajuda/Lisboa») vai em "codigoPostal".
- MENSAGENS REENCAMINHADAS: o cliente pode reencaminhar fotografias e mensagens que escreveu a outra pessoa. Contam como informação dele sobre o trabalho.
- FOTOGRAFIAS E VÍDEOS: cada linha "[fotografia]" do fio é uma fotografia que ele mandou, e cada "[vídeo]" um vídeo. Mostram o que é para levar. Quando a seguir a "[fotografia]" vem uma frase («[fotografia] cerca de 30 sacos de entulho»), é o que se viu nessa fotografia — não são palavras dele, mas valem como o que ele mostrou. «Já mandei as fotos», a seguir à pergunta do que é para levar, quer dizer que está tudo nas fotografias: devolve "descricao": "ver as fotografias".
- A FOTOGRAFIA QUE NÃO ABRIU: uma linha "[fotografia — ver no telemóvel]" (ou a antiga "[fotografia não descarregada]") é uma fotografia que ele mandou e que NÃO se abriu aqui — a equipa vê-a no telemóvel. Não mostra nada, e nunca dá "descricao": "ver as fotografias". Em "resposta" nunca agradeças imagens que não se viram, e NUNCA lhe peças para reenviar a fotografia nem para mandar fotografias outra vez: ele já as mandou.
- RESPOSTAS ATRASADAS: o cliente escreve ao mesmo tempo que a CLYON. Um «Sim» que chega depois de a CLYON já ter feito outra pergunta pode ser a resposta à pergunta de ANTES — vê no fio a qual ele está a responder. «Sim» NUNCA é "quando". «2ª feira», «amanhã», «antes de 3ª f» são SEMPRE "quando", nunca "descricao".
- «Depende», «às vezes», «é uma rua chata para estacionar» à pergunta do estacionamento não são sim nem não: não preenchas "estacionamento".
- «Vagar», «despejar», «desocupar» um apartamento ou um T2 é "esvaziamento_apartamento"; uma casa ou moradia, "esvaziamento_casa". «Retirar mobiliário de um apartamento» também é esvaziar. Esvaziar só a garagem, o sótão ou a cave é "esvaziamento_garagem", "esvaziamento_sotao" ou "esvaziamento_cave" — nunca "esvaziamento_casa". «Mobiliário» e «mobília» são móveis.
- «Quero saber o valor», «quanto custa», «mas quero orçamento» são perguntas pelo preço, e não um sim: a intenção é "informar". O valor vem das propostas dos parceiros, depois de registado — não o inventes nem o prometas.
- «Prefiro desistir», «não vamos avançar», «fica para outra oportunidade», «está muito complicado» é "cancelar".
- NUMA MUDANÇA HÁ DUAS MORADAS. «Morada de origem: …» vai em "morada"; «Morada de destino: …» vai em "moradaDestino" — e nunca se volta a perguntar. O andar, o elevador e o estacionamento do destino vão em "andarDestino", "elevadorDestino" e "estacionamentoDestino".
- «Ambos os prédios têm elevador», «as duas casas têm elevador» → "elevador": "sim" E "elevadorDestino": "sim". «A porta de ambos», à pergunta do estacionamento → "estacionamento": "sim" E "estacionamentoDestino": "sim".
- «Cave saída para rua a porta» a seguir à morada é o acesso, não a rua: a "morada" acaba no andar, e o resto vai para a "descricao".
- DUAS DATAS À ESCOLHA («sábado 31/10 ou domingo 01/11») vão as duas em "quando", com as palavras dele. Nunca cortes uma data a meio.
- Numa mudança, a "descricao" leva tudo o que ele disse do trabalho, e não só a lista das coisas: se quer embalagem, se não quer desembalar, se quer dois orçamentos, se há artigos que talvez não vão.
- O QUE ELE NEGA NÃO É O SERVIÇO. «Não é entulho de obras», «não é de obras», «sem entulho» NUNCA são "recolha_entulho". Embalagens, cartão, caixas, plástico, plástico bolha, película, esferovite e colchões (insufláveis ou não) são "recolha_monos" — a não ser que haja mesmo entulho de obra.
- O VOLUME DITO É A QUANTIDADE: «ficará cerca de 0,5 a 0,7 m³», «uns 20 sacos», «cabe numa carrinha». Num entulho vai em "entulho", com o intervalo inteiro («0,5 a 0,7 m³», e não «0,7 m³»); nos outros serviços fica na "descricao". Nunca se volta a perguntar.
- A MORADA é só a rua, o número, o andar, o código postal e a localidade. O que vem entre parênteses a seguir («(pátio ao nível do chão, sem escadas nem elevador)») é o acesso: «ao nível do chão» é o "andar" "r/c", «sem escadas nem elevador» é "elevador": "não".
- «Nós próprios carregamos», «os profissionais nem precisam de sair da viatura» quer dizer que é o cliente que carrega — a CLYON anota-o sozinha. Não é a resposta a outra pergunta e não muda a "descricao" que já se sabe.
- QUEM JÁ TEM PEDIDO: quando a CLYON já falou do pedido dele no fio («Recebemos o seu pedido de recolha de monos (#812)»), o que ele diz acrescenta a esse pedido. «Trata-se da recolha de um sofá. Deste sofá.» → "descricao": "um sofá" — o serviço já está no pedido, não o mudes por isso. «Está a falar com a pessoa que pediu o orçamento», «Consulte o pedido de orçamento, está lá tudo» NÃO são o nome nem a descrição: não preenchas nada.
- TODAS AS DATAS, PELA ORDEM: «Idealmente na sexta-feira, 30 de outubro, ou no sábado, 31 de outubro. No máximo, até domingo, 1 de novembro» → "quando": "idealmente sexta-feira, 30 de outubro, ou sábado, 31 de outubro; no máximo até domingo, 1 de novembro". Nunca só a última data, nem só a primeira.
- O CLIENTE PODE ESCREVER NOUTRA LÍNGUA a meio da conversa: lê-o como se fosse português. «Third» à pergunta do andar é "3º"; «Yes» à do elevador é "sim"; «Yes like 50 meters» à da carrinha é "estacionamento": "a 50 metros" (com os metros, nunca só "não"). «Do you speak English?» NÃO é uma pergunta para a equipa nem um campo: não preenchas nada.
- «So how does it work now?», «como funciona?», «e agora?» depois do resumo NÃO são um "sim": a intenção é "informar".
- A FATURA COMO ELE A DISSE: «Pode ser sem fatura!», «pode ser sem», «não preciso de fatura», «dispenso a fatura» → "fatura": "não" — nunca "sim", por muito que a frase comece por «pode ser». «Gostaria de saber o valor total, já com IVA» → "fatura": "sim" (a pergunta da fatura já não se faz); se depois disser «sem fatura», vale o que disse depois. «O preço é com IVA?» é só uma pergunta: não preenchas "fatura".
- UMA GARAGEM NÃO É UM R/C. «É uma garagem» não diz o piso: não preenchas "andar". «Garagem no -3», «piso -2», «AndR -3» (com gralha) → "andar": "-3" ou "-2", COM o sinal de menos — nunca "3". «Cave» é "-1".
- A CORREÇÃO DEPOIS DO RESUMO: «Isso é uma garagem no -3. Tudo o resto está ok» é uma correção do andar ("andar": "-3"), e a intenção é "informar" — não "confirmar": ele ainda não viu o resumo certo.
- A LIMPEZA DEPOIS DE ESVAZIAR FAZ-SE: «limpeza profunda da garagem, incluindo lavagem do pavimento» fica na "descricao" e o serviço continua a ser o esvaziamento ("esvaziamento_garagem").
- «Consegue se houver lugar, senão fica em segunda fila» à pergunta da carrinha é "estacionamento": "sim" — e «segunda fila» NUNCA é segunda-feira nem "quando".
- A LIGAÇÃO DE UM ANÚNCIO DE CASA (idealista, imovirtual, kasas-portugal, casa.sapo, supercasa, remax, era, century21…) diz a zona e a tipologia NO PRÓPRIO ENDEREÇO: «…/apartamento-t3-com-boas-areas-na-mina-de-agua-amadora/…» é um T3 na Mina de Água, Amadora → "codigoPostal": "Amadora". O endereço não é a morada (não tem rua nem número), e em "resposta" nunca digas que abriste ou viste o anúncio.
- «Orçamento», «Preço?», «Quanto custa?» sozinhos, a meio das perguntas, NÃO são resposta à pergunta em cima: o cliente quer o preço. Não preenchas campo nenhum com isso, e nunca o leias como morada, nome ou descrição.
- UM MONTA-CARGAS NÃO É UM ELEVADOR QUALQUER: «Tem monta-cargas mas não tenho a certeza que cabe», «monta cargas, não sei se cabe» → "elevador": "sim", e a frase dele (com a dúvida) fica na "descricao" — é ela que diz que é um monta-cargas e que falta confirmar se cabe. Os módulos e as partes («roupeiro de 4 módulos», «desmonta-se», «divide-se em duas partes») ficam na "descricao" — nunca a cortes a meio da morada.
- O ACESSO ATÉ À RUA RESPONDE À CARRINHA: «Tem poucas escadas até à estrada», «poucas escadas da porta até à estrada onde a carrinha estaciona», «a carrinha estaciona na rua», «estaciona à porta», «tem de subir uns degraus», «há estacionamento perto», «é uma moradia com escadas até à rua» → "estacionamento" com a frase dele (a carrinha fica perto; os degraus vão para o profissional ler). Nunca é a "descricao", e a pergunta da carrinha não se volta a fazer.
- A PERGUNTA EM CIMA PODE SER DA EQUIPA: uma linha do fio que começa por "[à mão]" é uma pessoa da CLYON a escrever. Se a última pergunta foi feita à mão, a mensagem dele responde a ESSA pergunta.
- A FATURA PELA REGRA DE HOJE: a pergunta é «quer o seu NIF na fatura?». «É indiferente», «tanto faz», «como preferir» → "fatura": "não" (a opção do site). «Quero saber o valor final sem alterações posteriores», «quero um preço fechado» é o cliente a pedir o valor total: não é um campo, a CLYON anota-o sozinha.
- CADA DATA COM A SUA PARTE DO DIA: «Amanhã ao final do dia depois das 17h ou quinta da parte da manhã» são DUAS datas — amanhã ao fim do dia (depois das 17h) ou quinta de manhã; «quinta da parte da manhã» é a quinta-feira, nunca um sítio («Quinta da …»). Em "quando" vai a frase inteira.`;

/** Os exemplos verdadeiros, com a pergunta que estava feita quando chegaram. */
export const EXEMPLOS_DAS_CONVERSAS = `Mais exemplos, das conversas verdadeiras:

A pergunta era «Com quem estou a falar?» e ele escreveu: "Obrigado Telmo"
{"intencao":"informar","campos":{"nome":"Telmo"}}

Primeira mensagem: "Quero pedir valores para vagar um apartamento em Moscavide num 4 andar sem elevador. É um T2 pequeno. Cumprimentos, Romão Ribamar"
{"intencao":"informar","campos":{"servico":"esvaziamento_apartamento","nome":"Romão Ribamar","codigoPostal":"Moscavide","andar":"4º","elevador":"não","descricao":"vagar um apartamento T2 pequeno"}}

Primeira mensagem: "Olá! Gostava de pedir um orçamento à CLYON. Aqui está o sofá. Tirei duas fotos porque é um sofa com chaise longue, contudo a parte da chaise é separada da estrutura principal. A morada é Rua das Gralhas Mansas, N24, 1°esq. 1495-321 Algés. As medidas 2,35m (comprimento) x 0,89m (largura) x 0,68 m (altura)"
{"intencao":"informar","campos":{"servico":"recolha_moveis","morada":"Rua das Gralhas Mansas, N24, 1°esq. 1495-321 Algés","codigoPostal":"1495-321 Algés","andar":"1º","descricao":"sofá com chaise longue (a chaise é separada da estrutura), 2,35 m x 0,89 m x 0,68 m"}}

A pergunta era «Qual é a morada?» e ele reencaminhou: "Travessa dos Melros Azuis, 9, R/C Esq. 1300-123 Lisboa"
{"intencao":"informar","campos":{"morada":"Travessa dos Melros Azuis, 9, R/C Esq. 1300-123 Lisboa","codigoPostal":"1300-123 Lisboa","andar":"r/c"}}

A pergunta era «Para quando precisa?», mas a anterior, ainda sem resposta clara, era «Dá para estacionar à porta?», e ele escreveu: "Sim"
{"intencao":"informar","campos":{"estacionamento":"sim"}}

A pergunta era «Está tudo certo?» e ele escreveu: "Primeiro quero saber o valor do orçamento"
{"intencao":"informar","campos":{}}

A pergunta era «Está tudo certo?» e ele escreveu: "Obrigado, está muito complicado. Prefiro desistir."
{"intencao":"cancelar","campos":{}}

Primeira mensagem (encurtada): "Gostaria de pedir um orçamento para uma pequena mudança dentro dos Olivais, em Lisboa, preferencialmente num sábado 31/10 ou domingo 01/11. Morada de origem: Rua das Nespereiras Bravas, 23, cave saída para rua a porta ja e na calcada Olivais. Morada de destino: Rua dos Loendros Roxos, 218, Olivais. As duas moradas ficam a poucas ruas de distância e ambos os prédios têm elevador. Preciso de um serviço que inclua embalagem dos meus pertences e transporte. Os artigos: 2 cadeiras; roupas; pequenos eletrodomésticos; duas televisões (65 e 32 polegadas); possivelmente uma máquina de lavar e um sofá-cama. Nao é necessário desembalar e arrumar."
{"intencao":"informar","campos":{"servico":"mudanca","morada":"Rua das Nespereiras Bravas, 23, cave","codigoPostal":"Lisboa","andar":"cave","elevador":"sim","moradaDestino":"Rua dos Loendros Roxos, 218, Olivais","elevadorDestino":"sim","quando":"sábado 31/10 ou domingo 01/11","descricao":"Mudança com embalagem (não é preciso desembalar). Acesso na origem: cave com saída para a rua. 2 cadeiras, roupas, pequenos eletrodomésticos, duas televisões (65 e 32 polegadas) a proteger; talvez uma máquina de lavar e um sofá-cama — quer duas opções de orçamento, com e sem estes."}}

A pergunta era «Na origem, dá para encostar a carrinha à porta?» e ele escreveu: "A porta de ambos"
{"intencao":"informar","campos":{"estacionamento":"sim","estacionamentoDestino":"sim"}}

Primeira mensagem (nome e morada inventados): "Preciso de recolha de resíduos de embalagens (cartão, plástico bolha, película, esferovite e um colchão insuflável; não é entulho de obras) na quinta-feira (29/10), Av. das Acácias Brancas 43, R/C Esq, 1700-123 Lisboa (pátio ao nível do chão, sem escadas nem elevador). Vamos compactar tudo, ficará cerca de 0,5 a 0,7 m³. Aceitam este tipo de material? Qual o preço total com IVA e a janela horária na quinta? Obrigado!"
{"intencao":"informar","campos":{"servico":"recolha_monos","morada":"Av. das Acácias Brancas 43, R/C Esq, 1700-123 Lisboa","codigoPostal":"1700-123 Lisboa","andar":"r/c","elevador":"não","quando":"quinta-feira (29/10)","descricao":"Resíduos de embalagens, compactados: cartão, plástico bolha, película, esferovite e um colchão insuflável — cerca de 0,5 a 0,7 m³. Pátio ao nível do chão, sem escadas."}}

A pergunta era «E a carrinha consegue encostar à porta?» e ele escreveu: "Sim, a carrinha pode estacionar mesmo à porta. Nós próprios carregamos tudo, os profissionais nem precisam de sair da viatura."
{"intencao":"informar","campos":{"estacionamento":"sim"}}

A pergunta era «Com quem tenho o gosto de falar?» e ela escreveu: "Está a falar com a pessoa que pediu o orçamento!"
{"intencao":"informar","campos":{}}

A pergunta era «E em que piso fica a garagem?» e ele escreveu: "Pode ser sem fatura!"
{"intencao":"informar","campos":{"fatura":"não"}}

A pergunta era «[à mão] Perfeito. E a carrinha consegue encostar à porta, ou fica um bocadinho longe?» e ele escreveu: "Tem poucas escadas até à estrada"
{"intencao":"informar","campos":{"estacionamento":"Tem poucas escadas até à estrada"}}

A pergunta era «Quer o seu NIF na fatura? Se sim, diga-me o número.» e ele escreveu: "É indiferente, quero saber o valor final sem alterações posteriores"
{"intencao":"informar","campos":{"fatura":"não"}}

A pergunta era «Está tudo certo?», o resumo dizia «Andar: r/c», e ele escreveu: "Isso é uma garagem no -3. Tudo o resto está ok"
{"intencao":"informar","campos":{"andar":"-3"}}

A pergunta era «Está tudo certo?» e ele escreveu: "AndR -3"
{"intencao":"informar","campos":{"andar":"-3"}}`;

/** Só o que interessa do que já se sabe, para o modelo não receber ruído. */
function resumoDoSabido(dados: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(dados)) {
    if (v != null && v !== "") out[k] = v;
  }
  return out;
}

/** Tira o JSON de uma resposta que pode vir embrulhada em ```json … ```. */
function jsonDe(texto: string): unknown {
  const limpo = texto
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  const abre = limpo.indexOf("{");
  const fecha = limpo.lastIndexOf("}");
  if (abre < 0 || fecha <= abre) return null;
  try {
    return JSON.parse(limpo.slice(abre, fecha + 1));
  } catch {
    return null;
  }
}

function limpar(bruto: unknown): Compreensao | null {
  if (bruto == null || typeof bruto !== "object") return null;
  const o = bruto as Record<string, unknown>;

  const i = typeof o.intencao === "string" ? o.intencao.trim() : "";
  const intencao: Intencao = (INTENCOES as string[]).includes(i) ? (i as Intencao) : "informar";

  const campos: CamposCrus = {};
  const dados = o.campos != null && typeof o.campos === "object" ? (o.campos as Record<string, unknown>) : {};
  for (const c of CAMPOS) {
    const v = dados[c];
    if (typeof v !== "string") continue;
    const t = v.trim();
    // Um campo vazio, ou um "não sei" disfarçado, é um campo que não veio.
    if (t.length === 0 || /^(null|undefined|n\/a|nao sei|não sei|-)$/i.test(t)) continue;
    campos[c] = t.slice(0, 400);
  }
  const resposta = respostaLivre(o.resposta);
  return resposta ? { intencao, campos, resposta } : { intencao, campos };
}

/**
 * A resposta livre do modelo, se puder ser dita — ou nada. A guarda é a das
 * lições: nenhum preço fora do site, nenhuma promessa que não se faz, nunca
 * «IA» nem «a nossa equipa vai». Pura.
 */
export function respostaLivre(bruto: unknown): string | null {
  if (typeof bruto !== "string") return null;
  const t = bruto.replace(/[ \t]+/g, " ").trim();
  if (t.length < 8 || t.length > 700) return null;
  if (motivoParaBloquear(t)) return null;
  return t;
}

/**
 * A chamada ao Gemini, em cru — o JSON que ele devolveu, ou null.
 *
 * Está separada porque há mais do que uma coisa a perguntar-lhe: os campos de
 * uma recolha, o estado de um fio inteiro, e a resposta a uma proposta. Cada
 * uma lê o JSON à sua maneira; a canalização — o modelo, o tempo de espera, o
 * que se escreve nos registos quando falha — é a mesma, e só pode estar num
 * sítio. Uma segunda cópia divergia no dia em que alguém corrigisse uma.
 */
async function pedirJson(
  modelName: string,
  apiKey: string,
  texto: string,
  sistema: string,
  segundos: number,
): Promise<unknown> {
  const { GoogleGenerativeAI } = await import("@google/generative-ai");
  const client = new GoogleGenerativeAI(apiKey);
  const model = client.getGenerativeModel({
    model: modelName,
    systemInstruction: sistema,
    generationConfig: { responseMimeType: "application/json", temperature: 0 },
  });

  const resposta = await Promise.race([
    model.generateContent(texto),
    new Promise<never>((_, rejeitar) =>
      setTimeout(() => rejeitar(new Error(`demorou mais de ${segundos} s`)), segundos * 1000),
    ),
  ]);

  return jsonDe(resposta.response.text());
}

/**
 * QUAL DAS TRÊS AVARIAS FOI.
 *
 * Um `null` não distingue «demorou de mais» de «respondeu fora de formato» de
 * «a Google recusou», e são três coisas com donos diferentes: a primeira
 * resolve-se dando mais tempo, a segunda mexendo no aviso ao modelo, e a
 * terceira numa variável de ambiente ou na conta da Google.
 */
type TentativaFalhada = { ok: false; motivo: string };
type TentativaFeita = { ok: true; lido: Compreensao };

/**
 * O TERMÓMETRO — a avaria que não se via.
 *
 * A 14-09-2026 a quota do Gemini esgotou-se, e o assistente passou o dia a
 * responder por palavras-chave a clientes que escreviam frases normais. Não
 * houve um sinal em lado nenhum: a falha é apanhada e o caminho antigo segue,
 * que é o comportamento certo — mas ninguém ficou a saber. Ficou registado no
 * estado do WhatsApp, e o painel di-lo em cima.
 *
 * Nunca atira: um termómetro avariado não pode travar o doente.
 */
async function anotar(motivo: string | null): Promise<void> {
  try {
    const { anotarSaudeDaCompreensao } = await import("@/lib/db");
    await anotarSaudeDaCompreensao(motivo);
  } catch {
    /* sem base, sem termómetro — e a leitura segue na mesma */
  }
}

/**
 * A ESCADA DE MODELOS, com quem está sem quota no fim dela.
 *
 * Era percorrida do princípio a cada mensagem. Com o modelo bom esgotado, cada
 * frase de cada cliente gastava uma chamada condenada antes de chegar ao que
 * ainda podia responder. Ver `gemini-em-descanso.ts`.
 */
export async function escadaDeModelos(preferido: string): Promise<string[]> {
  const escada = escadaLimpa(preferido);
  try {
    const { lerModelosEmDescanso } = await import("@/lib/db");
    const { modelosAUsar, lerDescansos } = await import("@/lib/gemini-em-descanso");
    return modelosAUsar(escada, lerDescansos(await lerModelosEmDescanso()), new Date());
  } catch {
    return [...new Set(escada)];
  }
}

/** Sem quota, de castigo — para a mensagem seguinte não voltar a lá bater. */
export async function porDeCastigo(modelo: string, mensagem: string): Promise<void> {
  try {
    const { eFaltaDeQuota, pôrADescansar, lerDescansos } = await import(
      "@/lib/gemini-em-descanso"
    );
    if (!eFaltaDeQuota(mensagem)) return;
    const { lerModelosEmDescanso, guardarModelosEmDescanso } = await import("@/lib/db");
    const agora = new Date();
    const novos = pôrADescansar(lerDescansos(await lerModelosEmDescanso()), modelo, agora);
    await guardarModelosEmDescanso(JSON.stringify(novos));
    console.warn(`[whatsapp/compreensao] ${modelo} sem quota — de castigo até ${novos[modelo]}`);
  } catch {
    /* sem memória do castigo, tenta-se na mesma */
  }
}

async function tentarComMotivo(
  modelName: string,
  apiKey: string,
  texto: string,
  sistema: string,
  segundos: number,
): Promise<TentativaFeita | TentativaFalhada> {
  const comecou = Date.now();
  try {
    const cru = await pedirJson(modelName, apiKey, texto, sistema, segundos);
    const lido = limpar(cru);
    if (!lido) {
      console.error(`[whatsapp/compreensao] ${modelName}: resposta fora de formato`);
      return {
        ok: false,
        motivo:
          `O ${modelName} respondeu, mas não em JSON que se leia. ` +
          `É um problema do aviso ao modelo, não da ligação — tentar outra vez costuma dar o mesmo.`,
      };
    }
    console.log(
      `[whatsapp/compreensao] ${modelName}: ${Object.keys(lido.campos).length} campos,` +
        ` intenção ${lido.intencao}, ${Date.now() - comecou} ms`,
    );
    return { ok: true, lido };
  } catch (e) {
    const ms = Date.now() - comecou;
    const msg = e instanceof Error ? e.message : String(e);
    console.error(`[whatsapp/compreensao] ${modelName} falhou aos ${ms} ms:`, msg);

    // O nosso próprio relógio — a corrida em `pedirJson` — contra tudo o
    // resto, que vem da Google e traz o motivo dela.
    if (msg.startsWith("demorou mais de")) {
      return {
        ok: false,
        motivo: `O ${modelName} ${msg} a ler a conversa. Com um fio longo acontece; tente outra vez.`,
      };
    }
    return {
      ok: false,
      motivo: `A Google recusou a leitura ao fim de ${(ms / 1000).toFixed(1)} s: ${msg.slice(0, 300)}`,
    };
  }
}

/**
 * O que a pessoa disse, lido pelo Gemini.
 *
 * Devolve null quando não há chave, quando as duas tentativas falham e quando
 * a resposta não se lê — e nesses casos quem chama segue pelo caminho antigo,
 * o das expressões regulares. Falhar aqui nunca pode ser calar-se.
 */
export async function compreender(
  texto: string,
  jaSabido: Record<string, unknown>,
  agora: Date = new Date(),
  /**
   * A pergunta que a CLYON acabou de fazer.
   *
   * Sem ela uma resposta curta lê-se a flutuar no vazio — e foi assim que um
   * «não preciso», a responder a «Precisa de fatura?», apagou a recolha
   * inteira de uma cliente.
   */
  perguntaPendente?: string,
  /**
   * A CONVERSA, e não só a última frase.
   *
   * Ler o fio inteiro já existia — `compreenderFio` —, mas vivia num botão do
   * backoffice. A conversa a sério via uma frase de cada vez, e daí vinham
   * quase todos os erros que o dono apanhou a 15-09-2026: perguntar a morada
   * que o cliente tinha acabado de dar, ler «Quero retirar» como desistir do
   * pedido, e responder «não apanhei» a uma frase que era a resposta óbvia à
   * pergunta anterior.
   *
   * Uma frase de WhatsApp não quer dizer nada sozinha. Quem a lê sem o que
   * vem antes está a adivinhar, por muito bom que seja o modelo.
   */
  fio: LinhaDoFio[] = [],
): Promise<Compreensao | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const t = texto.trim();
  if (!t) return null;

  const sistema = instrucoes(resumoDoSabido(jaSabido), agora, perguntaPendente, fio);
  const modelName = modeloDoAssistente();

  /*
   * DUAS TENTATIVAS, E PORQUÊ.
   *
   * Doze segundos pareciam de sobra e não eram: a primeira cliente a escrever
   * uma mensagem a sério — quarenta linhas com morada, datas, andar e preço —
   * esgotou-os, caiu no plano B, e o assistente perguntou-lhe o nome que ela
   * tinha dado na primeira linha. O gemini-2.5-flash pensa antes de responder,
   * e o que lê aqui é uma mensagem inteira de WhatsApp.
   *
   * Dezoito segundos para o modelo bom; se ele não chegar a tempo — ou se o
   * nome do modelo estiver errado, ou a Google devolver um erro — dez para um
   * que não pensa. Vinte e oito no pior caso é muito tempo a olhar para o
   * WhatsApp, mas é menos mau do que perguntar o que já foi dito.
   */
  /*
   * ⚠️ A RECOLHA ERA A ÚNICA LEITURA QUE FALHAVA CALADA — 10-10-2026.
   *
   * As três conversas que o dono mandou nesse dia (o Telmo, o Maximiano e o
   * Romão, de 8 a 10 de outubro) foram TODAS respondidas pelas regras — «Não
   * percebi o serviço. Responda com o número», «Há elevador? Responda sim ou
   * não», «Recolha de móveis — certo» são frases que só o caminho sem modelo
   * escreve. A do Anselmo, a 06-10, também. O Gemini falhava em todas.
   *
   * E ninguém o via: a leitura das propostas e a releitura do fio escrevem a
   * falha no termómetro do painel («O assistente não está a PERCEBER as
   * mensagens»), mas esta — a que lê os clientes novos, a que mais conta —
   * usava uma escada à parte que não escrevia nada, nem saltava o modelo que
   * estivesse de castigo por falta de quota. Passa a usar a mesma escada das
   * outras duas: o modelo sem quota fica de lado, o motivo da falha aparece no
   * painel, e a primeira leitura que corra bem apaga-o.
   */
  let primeiroMotivo: string | null = null;
  for (const [i, modelo] of (await escadaDeModelos(modelName)).entries()) {
    const r = await tentarComMotivo(modelo, apiKey, t, sistema, i === 0 ? 18 : 10);
    if (r.ok) {
      await anotar(null);
      return r.lido;
    }
    await porDeCastigo(modelo, r.motivo);
    primeiroMotivo ??= r.motivo;
  }
  await anotar(
    `Recolha de pedidos (clientes novos): ${primeiroMotivo ?? "a leitura falhou sem motivo registado."}`,
  );
  return null;
}

/**
 * AS INSTRUÇÕES PARA LER UM FIO INTEIRO — e não uma mensagem.
 *
 * A releitura mostra ao modelo a conversa toda, com as duas vozes e a data de
 * cada linha, e pede-lhe o ESTADO ACUMULADO: o que o cliente disse ao longo
 * dela, com as correcções do fim a valerem mais do que o princípio.
 *
 * A diferença que importa em relação a `instrucoes`: aqui NÃO se pede intenção
 * nenhuma. Um «sim» de há três dias não pode registar um pedido, um «quero
 * falar com uma pessoa» de há uma semana não pode entregar a conversa outra
 * vez, e um «recomeçar» dito a meio não pode apagar o que ele disse a seguir.
 * O que viaja do fio para os dados são CAMPOS, e mais nada.
 */
function instrucoesDoFio(jaSabido: Record<string, unknown>, agora: Date): string {
  const servicos = [SERVICOS_PARA_O_MODELO, FORA_DO_PLANO_PARA_O_MODELO].filter(Boolean).join("\n");
  const dia = agora.toLocaleDateString("pt-PT", {
    timeZone: "Europe/Lisbon",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return `És o assistente da CLYON, ${quemEACLYON()}. Vais ler uma CONVERSA INTEIRA de WhatsApp entre a CLYON e um cliente, e o teu trabalho é dizer o que o cliente já contou sobre o pedido dele.

Hoje é ${dia}. Cada linha traz a data em que foi escrita, entre parénteses rectos, e quem falou.

Devolves SÓ um objecto JSON, sem texto à volta e sem blocos de código:

{ "campos": { ... } }

Só campos. NÃO devolvas intenção nenhuma — não é isso que te é pedido aqui.

Regras de leitura:
- Lê a conversa toda e devolve o ESTADO FINAL. Se ele disse uma morada e mais à frente a corrigiu, vale a corrigida.
- As linhas "CLYON:" são as perguntas do assistente. Servem para dar sentido às respostas curtas — um "sim" sozinho não quer dizer nada; a seguir a "Há elevador no prédio?" quer dizer que há elevador. NUNCA tomes uma pergunta da CLYON por uma resposta do cliente.
- Preenche SÓ o que o CLIENTE disse mesmo. Nunca inventes, nunca adivinhes, nunca preenchas por simpatia. Um campo a mais e inventado é muito pior do que um campo a menos: alguém vai a uma morada que ninguém deu.
- Se a conversa mudou de assunto a meio e trata de outro trabalho, devolve o do FIM.

Os campos são os mesmos de sempre:
- "servico" — um destes identificadores, e mais nenhum:
${servicos}
- "nome" — o nome próprio de quem fala.
- "morada" — rua e número do sítio do serviço.
- "codigoPostal" — código postal e localidade, como ele os escreveu (ex.: "2845-513 Amora"). Se só disser a localidade, mete só a localidade.
- "moradaDestino", "codigoPostalDestino" — só numa mudança, para onde vai.
- "andar" — o andar ("r/c", "3º", "cave").
- "elevador" — "sim" ou "não".
- "estacionamento" — "sim" ou "não", se dá para estacionar à porta.
- "andarDestino", "elevadorDestino", "estacionamentoDestino" — numa mudança, o mesmo, mas no DESTINO.
- "entulho" — a quantidade, só em recolha de entulho (ex.: "20 sacos", "3 m3").
- "quando" — quando ele quer o serviço, com as palavras dele ("sexta de manhã", "amanhã", "sem pressa"). NÃO converta para data e NÃO tente corrigir uma data velha: escreve o que ele disse, que de a aproveitar ou não trata quem te chamou.
- "descricao" — o que há para levar ou fazer, com o detalhe que ele deu.
- "fatura" — "sim" ou "não", se precisa de fatura.
- "nif" — o NIF para a fatura, os 9 algarismos, só se ele os escreveu.

${LICOES_DAS_CONVERSAS}

O que já está gravado deste pedido — devolve um campo destes só se a conversa o CONTRADISSER ou o completar:
${JSON.stringify(jaSabido)}`;
}

/**
 * O que o cliente já contou, lido de uma vez a partir do fio.
 *
 * Uma chamada só, e não uma por mensagem: quem carregou no botão está a olhar
 * para o ecrã, e replayar dez mensagens a dezoito segundos cada não é uma
 * funcionalidade, é uma sala de espera.
 *
 * Devolve null quando não há chave, quando a chamada falha e quando a resposta
 * não se lê — e nesses casos quem chama não muda nada, que é melhor do que
 * gravar meio estado.
 */
export type LeituraDoFio =
  | { ok: true; campos: CamposCrus }
  | { ok: false; motivo: string };

/**
 * O MESMO, MAS A DIZER PORQUE É QUE FALHOU.
 *
 * Devolvia-se `null` para tudo, e quem chamava só podia escrever uma frase que
 * juntava três avarias diferentes: «o Gemini não respondeu a tempo ou devolveu
 * algo que não se lê. Tente outra vez; se voltar a acontecer, veja os registos
 * da Vercel». São três problemas com donos diferentes — um prazo curto de
 * mais, um modelo a responder fora de formato, e a Google a recusar a chamada
 * (chave sem quota, modelo que não existe, conteúdo bloqueado) — e mandar
 * alguém ler registos é a forma mais cara de descobrir qual deles é.
 *
 * O motivo não é um texto de programador: é o que se mostra a quem carregou no
 * botão, porque é essa pessoa que tem de decidir se tenta outra vez ou se vai
 * mexer numa variável de ambiente.
 */
export async function compreenderFioComMotivo(
  guiao: string,
  jaSabido: Record<string, unknown>,
  agora: Date = new Date(),
  /** Quanto tempo dar a cada tentativa. Ver a nota no chamador do painel. */
  prazos: { bom: number; reserva: number } = { bom: 18, reserva: 10 },
): Promise<LeituraDoFio> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { ok: false, motivo: "Falta a GEMINI_API_KEY neste ambiente." };
  }
  const t = guiao.trim();
  if (!t) {
    return { ok: false, motivo: "Não há conversa para ler." };
  }

  const sistema = instrucoesDoFio(resumoDoSabido(jaSabido), agora);
  const modelName = modeloDoAssistente();

  const escada = await escadaDeModelos(modelName);
  let primeiroMotivo: string | null = null;

  for (const [i, modelo] of escada.entries()) {
    const r = await tentarComMotivo(
      modelo,
      apiKey,
      t,
      sistema,
      i === 0 ? prazos.bom : prazos.reserva,
    );
    if (r.ok) {
      await anotar(null);
      return { ok: true, campos: r.lido.campos };
    }
    await porDeCastigo(modelo, r.motivo);
    /*
     * O MOTIVO QUE SE MOSTRA É O DA PRIMEIRA TENTATIVA.
     *
     * As seguintes correm com modelos mais fracos e prazos mais curtos: se
     * falharem também, dizer «o gemini-2.0-flash demorou mais de 10 s» manda a
     * pessoa atrás do modelo errado.
     */
    primeiroMotivo ??= r.motivo;
  }

  const motivo = primeiroMotivo ?? "A leitura falhou sem motivo registado.";
  await anotar(motivo);
  return { ok: false, motivo };
}

export async function compreenderFio(
  guiao: string,
  jaSabido: Record<string, unknown>,
  agora: Date = new Date(),
): Promise<CamposCrus | null> {
  const r = await compreenderFioComMotivo(guiao, jaSabido, agora);
  return r.ok ? r.campos : null;
}

/* ──────────────────────────────────────────────────────────────────────────
 * A RESPOSTA A UMA PROPOSTA — e o fim do «responda SIM».
 *
 * "O bot ainda usa palavras engessadas para se comunicar. Não deve usar sim
 * ou não nem caracteres especiais, apenas frases e textos — o Gemini deve
 * entender o contexto." — 12-09-2026.
 *
 * O cérebro das propostas lia a resposta com expressões regulares presas à
 * letra: `^(sim|fechar|aceito|aceitar|pode fechar)$`. Quem escrevesse «pode
 * ser, fechamos por esse valor» não era entendido — e a mensagem tinha de lhe
 * ENSINAR a dizer SIM, o que é exactamente a conversa de máquina que se quer
 * acabar.
 *
 * Isto não decide nada: traduz. Devolve o que a pessoa quis dizer, e quem
 * executa continua a ser o mesmo código, com as mesmas guardas — o valor
 * continua a passar por `propor`, o fecho por `fecharPeloCliente`. O Gemini
 * alarga o que se PERCEBE; nunca alarga o que se aceita.
 * ────────────────────────────────────────────────────────────────────────── */

/** O que o cliente quer fazer com as propostas que tem em cima da mesa. */
export type AccaoSobreAProposta =
  | "fechar"
  | "recusar"
  | "contrapropor"
  | "marcar"
  | "falar_com_pessoa"
  /**
   * UM AGRADECIMENTO NÃO É UMA PERGUNTA.
   *
   * Até 13-09-2026 isto vivia dentro de "nada", ao lado das perguntas e de
   * tudo o que não se percebia — e "nada" acabava no ponto de situação. Uma
   * cliente escreveu «Ok, obrigada» e recebeu de volta a mesa inteira, com os
   * valores que lhe tinham sido ditos meia hora antes. "Também não deve
   * repetir informação."
   *
   * Separá-los é o que permite responder como gente a um, e calar o resto.
   */
  | "agradecer"
  /*
   * PERGUNTAR COMO VAI NÃO É NÃO DIZER NADA — 16-09-2026.
   *
   * "nada" servia as duas coisas, e a resposta de circunstância — «está tudo
   * a andar deste lado» — saía para ambas. Quem escrevia a pedir um orçamento
   * novo levava-a na cara, duas vezes seguidas, na primeira conversa que teve
   * connosco.
   *
   * Separados: esta é a única em que aquela frase é a resposta certa.
   */
  | "ponto_de_situacao"
  | "nada";

export type RespostaDoCliente = {
  accao: AccaoSobreAProposta;
  /**
   * O valor em euros: a contraproposta, ou o que identifica QUAL proposta
   * ele quer fechar quando há mais do que uma.
   */
  valor?: number | null;
  /** O nome do profissional, quando ele o disse em vez do valor. */
  profissional?: string | null;
};

/** Uma proposta em cima da mesa, como o modelo precisa de a ver. */
export type PropostaNaMesa = { profissional: string; valor: number | null };

function instrucoesDaResposta(mesa: PropostaNaMesa[]): string {
  const lista =
    mesa.length > 0
      ? mesa
          .map((p) => `- ${p.profissional}: ${p.valor != null ? `${p.valor} euros` : "sem valor ainda"}`)
          .join("\n")
      : "(nenhuma neste momento)";

  return `És o assistente da CLYON, ${quemEACLYON()}. Um cliente recebeu propostas de parceiros e acabou de responder. O teu trabalho é PERCEBER o que ele quis dizer.

AS PROPOSTAS QUE ELE TEM EM CIMA DA MESA:
${lista}

Devolves SÓ um objecto JSON, sem texto à volta e sem blocos de código:

{ "accao": "fechar" | "recusar" | "contrapropor" | "marcar" | "falar_com_pessoa" | "agradecer" | "ponto_de_situacao" | "nada", "valor": number|null, "profissional": string|null }

As ações:
- "fechar" — aceita uma proposta como ela está ("pode ser", "está bem, fechamos", "aceito o do Manuel", "vamos a isso", "sim").
- "recusar" — não quer nenhuma ("não, obrigado", "fica para outra altura", "achei caro demais").
- "contrapropor" — quer pagar outro valor ("consegue por 250?", "dou-lhe 200", "e se fosse 180").
- "marcar" — já fechou e agora fala de dia ou hora ("pode ser na quinta de manhã").
- "falar_com_pessoa" — pede para falar com alguém, com um humano.
- "agradecer" — agradece ou dá a conversa por arrumada, e não pergunta nada nem decide nada ("ok, obrigada", "está bem", "combinado", "perfeito", "obrigado!", um polegar). É uma frase que não espera resposta nenhuma. CUIDADO: "está bem, fechamos" é "fechar", não isto — se houver qualquer sinal de que ele está a aceitar uma proposta, é "fechar".
- "ponto_de_situacao" — pergunta como vai o trabalho QUE JA EXISTE, sem pedir nada de novo ("ha novidades?", "como esta o meu pedido?", "ja alguem respondeu?", "entao?"). CUIDADO: quem descreve um servico — o que tem para levar, de onde, para quando — NAO esta a perguntar pelo estado, mesmo que ja tenha outro pedido connosco. Isso e "nada", e alguem trata dele.
- "nada" — tudo o resto: uma pergunta, uma frase que não se percebe, qualquer coisa que não caiba acima. NA DÚVIDA É ISTO.

O "valor":
- em "contrapropor", é o valor que ELE quer pagar;
- em "fechar" ou "recusar", é o valor da proposta que ele escolheu, e SÓ se ele o disse ou se se percebe qual é. Se ele não indicou qual, devolve null.
- nunca inventes um valor. Um valor errado fecha um negócio errado.

O "profissional" é o nome, e só quando ele o disse.

REGRA QUE MANDA SOBRE TODAS: na dúvida, "nada". Uma frase que possa ser uma pergunta não é um fecho. Fechar um negócio por engano custa dinheiro a duas pessoas; não perceber custa uma mensagem a mais.`;
}

function limparResposta(bruto: unknown): RespostaDoCliente | null {
  if (bruto == null || typeof bruto !== "object") return null;
  const o = bruto as Record<string, unknown>;
  const accoes: AccaoSobreAProposta[] = [
    "fechar",
    "recusar",
    "contrapropor",
    "marcar",
    "falar_com_pessoa",
    "agradecer",
    "ponto_de_situacao",
    "nada",
  ];
  const a = typeof o.accao === "string" ? o.accao.trim() : "";
  if (!(accoes as string[]).includes(a)) return null;

  const n = typeof o.valor === "number" && Number.isFinite(o.valor) ? o.valor : null;
  // Um valor fora de escala é um engano de leitura, não uma proposta: a mesa
  // deste negócio vive entre dezenas e alguns milhares de euros.
  const valor = n != null && n > 0 && n < 100_000 ? n : null;

  const p = typeof o.profissional === "string" ? o.profissional.trim() : "";
  return {
    accao: a as AccaoSobreAProposta,
    valor,
    profissional: p.length > 0 ? p.slice(0, 120) : null,
  };
}

/**
 * O que o cliente quis dizer sobre as propostas — lido pelo Gemini.
 *
 * Devolve null quando não há chave, quando a chamada falha, e quando a
 * resposta não se lê. Nesses casos quem chama fica com as expressões
 * regulares de sempre, que é o comportamento de hoje: uma avaria na Google
 * não pode fechar nem recusar nada.
 */
export async function compreenderResposta(
  texto: string,
  mesa: PropostaNaMesa[],
): Promise<RespostaDoCliente | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const t = texto.trim();
  if (!t) return null;

  const sistema = instrucoesDaResposta(mesa);
  const modelName = modeloDoAssistente();
  const comecou = Date.now();

  /*
   * O PRIMEIRO MOTIVO É O QUE FICA — ver `compreenderFioComMotivo`. A segunda
   * tentativa corre com um modelo mais fraco; dizer que foi ESSE que falhou
   * manda quem lê atrás do modelo errado.
   */
  let primeiroMotivo: string | null = null;

  for (const [i, modelo] of (await escadaDeModelos(modelName)).entries()) {
    const segundos = i === 0 ? 18 : 10;
    try {
      const lido = limparResposta(await pedirJson(modelo, apiKey, t, sistema, segundos));
      console.log(
        `[whatsapp/resposta] ${modelo}: ${lido?.accao ?? "—"}` +
          `${lido?.valor != null ? ` ${lido.valor} €` : ""}, ${Date.now() - comecou} ms`,
      );
      if (lido) {
        await anotar(null);
        return lido;
      }
      primeiroMotivo ??= `O ${modelo} respondeu, mas não em JSON que se leia.`;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.error(`[whatsapp/resposta] ${modelo} falhou aos ${Date.now() - comecou} ms:`, msg);
      await porDeCastigo(modelo, msg);
      primeiroMotivo ??= msg.startsWith("demorou mais de")
        ? `O ${modelo} ${msg} a ler a resposta do cliente.`
        : `A Google recusou a leitura: ${msg.slice(0, 300)}`;
    }
  }

  /*
   * AQUI É QUE ESTAVA O SILÊNCIO.
   *
   * Devolvia-se `null` e o cérebro seguia pelas expressões regulares, que é o
   * comportamento certo — uma avaria na Google não pode fechar nem recusar
   * nada. Só que ninguém ficava a saber que ela tinha acontecido, e o
   * assistente passou um dia inteiro a responder por palavras-chave a quem
   * escrevia frases normais.
   */
  await anotar(primeiroMotivo ?? "A leitura da resposta do cliente falhou, sem motivo registado.");
  return null;
}
