import { GRUPOS_DE_SERVICOS, SERVICE_CATEGORIES, gruposDe, normalizarCategorias } from "./service-categories";
import { destinoDosResiduosLimpo } from "./guia-de-residuos";
import { novoModeloEmVigor } from "./novo-modelo";
import { ibanValido, normalizarIban } from "./iban";
import { lerMbway } from "./mbway";
import { ERRO_SEM_VIATURA, TIPOS_ANTIGOS_MAPEADOS, lerViaturas, textoDasViaturas, tipoDasViaturas, viaturasDoTipoAntigo } from "./viaturas";

/**
 * O que se pede a quem se quer inscrever como profissional.
 *
 * A inscrição é a porta por onde entra quem vai a casa dos clientes. Vale a
 * pena ser exigente aqui e não depois: um registo incompleto transforma-se
 * numa conversa por telefone que alguém tem de ter, e num pedido que não é
 * mostrado a ninguém porque o perfil não tem categorias.
 *
 * O que NÃO se decide aqui: se ele é aprovado, e se a guia de transporte dele
 * é verdadeira. As duas coisas são de uma pessoa, não deste ficheiro.
 */

/*
 * O que se aceita como categoria: os quatro GRUPOS (desde 29-10-2026) e, para
 * as apps e os ecrãs antigos, os ids dos serviços — que se gravam pelo seu
 * grupo (`normalizarCategorias`).
 */
export const CATEGORIAS_VALIDAS: readonly string[] = [
  ...GRUPOS_DE_SERVICOS.map((g) => g.id),
  ...SERVICE_CATEGORIES.map((c) => c.id),
];

/** As categorias que vieram num pedido, já na forma de grupos; vazia se não houver nenhum grupo. */
export function categoriasDoCorpo(lista: readonly string[]): string[] {
  const c = normalizarCategorias(lista.filter((id) => CATEGORIAS_VALIDAS.includes(id)));
  return gruposDe(c).length > 0 ? c : [];
}

/**
 * Até onde um profissional pode dizer que se desloca. Acima disto é engano.
 *
 * Era 200 km. Subiu para 500 a 25-09-2026, a pedido: «Aumente o raio máximo
 * de 200 para 500 km.» Há quem faça mudanças de norte a sul, e com 200 um
 * profissional do Porto nunca via um pedido de Lisboa.
 */
export const RAIO_MAXIMO_KM = 500;

/**
 * Os ids dos tipos ANTIGOS aceites (a app Pro de antes da d36 ainda os manda).
 * Não é uma lista à parte: são os que o mapa de `viaturas.ts` conhece.
 */
export const TIPOS_DE_VEICULO_VALIDOS: readonly string[] = TIPOS_ANTIGOS_MAPEADOS;
/**
 * O RAIO VAI DE 60 A 500 KM, E O RECOMENDADO É 100 — 29-11-2026 (d150, dono).
 *
 * O mínimo era 1 e a conta nascia com 30: um parceiro que marcava 20 km
 * perdia quase todos os pedidos e não percebia porquê. Abaixo de 60 não se
 * aceita; quem já tinha menos (ou nada) subiu para 60, e quem tinha mais de
 * 500 desceu para 500 (`raio-entre-limites.ts`, com cópia antes).
 *
 * Estes três números são a única fonte: o site, o painel, a inscrição, o
 * backoffice e a app Pro (pelo GET do perfil) lêem-nos daqui.
 */
export const RAIO_MINIMO_KM = 60;

/** O que se recomenda a quem escolhe o raio, e com que uma conta nova nasce. */
export const RAIO_RECOMENDADO_KM = 100;

/** A frase de quando o raio sai dos limites — a mesma em todo o lado. */
export const MENSAGEM_DO_RAIO = `O raio vai de ${RAIO_MINIMO_KM} a ${RAIO_MAXIMO_KM} km.`;

/** O texto de ajuda ao lado de onde se escolhe o raio. */
export const AJUDA_DO_RAIO = `Recomendado: ${RAIO_RECOMENDADO_KM} km`;

/** Um raio dentro dos limites (arredondado a km inteiros); `null` se não for número. */
export function raioDentroDosLimites(v: unknown): number | null {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) return null;
  return Math.min(RAIO_MAXIMO_KM, Math.max(RAIO_MINIMO_KM, Math.round(n)));
}

/** Se o raio escrito está entre o mínimo e o máximo. */
export function raioValido(v: unknown): boolean {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && Math.round(n) >= RAIO_MINIMO_KM && Math.round(n) <= RAIO_MAXIMO_KM;
}

/**
 * O raio com que uma conta nasce quando ninguém o escreveu.
 *
 * NUNCA NULO, e a razão é dura: `avaliarElegibilidade` exclui por
 * `fora_de_alcance` quem tem `raioKm` nulo — «raio == null» e «o trabalho fica
 * a 300 km» dão o mesmo resultado. Uma conta criada sem raio não recebe pedido
 * NENHUM, para sempre, e nada no ecrã dela o explica.
 *
 * Foi o que aconteceu às contas criadas a partir de candidaturas a partir de
 * 11-09-2026: o formulário de candidatura não pergunta o raio — de propósito,
 * são seis campos — e a aprovação gravava `null`. Sete profissionais
 * aprovados, e os pedidos a chegar a três ou quatro (12-09-2026).
 *
 * Era 30 até 29-11-2026; desde a d150 é o recomendado (100 km), o mesmo com
 * que o formulário de inscrição nasce preenchido.
 */
export const RAIO_POR_OMISSAO_KM = RAIO_RECOMENDADO_KM;

export type ErroDeInscricao = { campo: string; mensagem: string };

/**
 * O regime de IVA do profissional.
 *
 * Quem presta o serviço é ele, e o IVA é do regime DELE — não nosso. Um
 * profissional em isenção pelo art. 53.º do CIVA não liquida IVA nenhum; um
 * coletado liquida 23 %.
 *
 * Perguntar é a única forma honesta de o saber. A alternativa que esteve em
 * cima da mesa — assumir 23 % para todos — mostrava a quem contrata um isento
 * um imposto que não é devido e que ninguém pode entregar ao Estado.
 *
 * Por omissão, `isento`: entre mostrar imposto a mais e imposto a menos, o
 * primeiro é o que cria um problema a alguém.
 */
export const REGIMES_DE_IVA = ["isento", "normal"] as const;
export type RegimeDeIva = (typeof REGIMES_DE_IVA)[number];

export function regimeDeIvaValido(valor: unknown): valor is RegimeDeIva {
  return typeof valor === "string" && (REGIMES_DE_IVA as readonly string[]).includes(valor);
}

export type DadosDeInscricao = {
  nome: string;
  email: string;
  telefone: string;
  nif: string | null;
  cidade: string;
  /** Morada fiscal — a da declaração, que pode não ser onde ele trabalha. */
  moradaFiscal: string | null;
  codigoPostalFiscal: string | null;
  localidadeFiscal: string | null;
  tipoVeiculo: string | null;
  /** As viaturas da lista única (d36), em texto (`textoDasViaturas`). */
  viaturas: string | null;
  categorias: string[];
  raioKm: number;
  emiteFatura: boolean;
  regimeIva: RegimeDeIva;
  emiteGuiaTransporte: boolean;
  numeroTransportador: string | null;
  /** O operador licenciado onde descarrega o entulho (d5, 12-11-2026). Opcional. */
  destinoDosResiduos: string | null;
  /**
   * DESDE 15-11-2026 (d10): o IBAN (com o titular) e o MB WAY, para o cliente lhe
   * pagar, obrigatórios; e o regime de IVA confirmado na inscrição. Antes, nulos.
   */
  iban: string | null;
  ibanTitular: string | null;
  mbway: string | null;
  regimeConfirmado: boolean;
};

export type ResultadoDeInscricao =
  | { ok: true; dados: DadosDeInscricao }
  | { ok: false; erros: ErroDeInscricao[] };

function texto(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

function listaDeTextos(valor: unknown): string[] {
  if (!Array.isArray(valor)) return [];
  return valor.filter((v): v is string => typeof v === "string").map((v) => v.trim()).filter(Boolean);
}

/**
 * O NIF português tem 9 dígitos e um dígito de controlo.
 *
 * Verificar o dígito apanha o engano de digitação no momento em que ele
 * acontece, que é quando é barato de corrigir — em vez de ficar na base a
 * estragar uma fatura meses depois.
 */
export function nifValido(nif: string): boolean {
  const limpo = nif.replace(/\s/g, "");
  if (!/^\d{9}$/.test(limpo)) return false;
  let soma = 0;
  for (let i = 0; i < 8; i++) soma += Number(limpo[i]) * (9 - i);
  const resto = soma % 11;
  const controlo = resto < 2 ? 0 : 11 - resto;
  return controlo === Number(limpo[8]);
}

/**
 * Código postal português: quatro dígitos, traço, três dígitos.
 *
 * Aceita-se sem traço porque é assim que muita gente o escreve — normaliza-se
 * na saída. Recusar "2950123" era recusar um código postal certo por causa de
 * um traço.
 */
export function codigoPostalValido(cp: string): boolean {
  return /^\d{4}-?\d{3}$/.test(cp.replace(/\s/g, ""));
}

export function normalizarCodigoPostal(cp: string): string {
  const limpo = cp.replace(/[\s-]/g, "");
  return limpo.length === 7 ? `${limpo.slice(0, 4)}-${limpo.slice(4)}` : cp.trim();
}

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/** Telemóvel ou fixo português, com ou sem indicativo e com ou sem espaços. */
export function telefoneValido(telefone: string): boolean {
  const limpo = telefone.replace(/[\s.-]/g, "").replace(/^\+351/, "").replace(/^00351/, "");
  return /^[239]\d{8}$/.test(limpo);
}

/**
 * Isto parece uma morada em vez de um nome?
 *
 * PORQUE E QUE ESTA VERIFICACAO EXISTE
 *
 * O primeiro profissional a inscrever-se ficou com "Rua Capitão Fausto
 * Brás 23" no campo do nome. A causa foi o browser: o formulário tem morada,
 * código postal e localidade, e sem `autoComplete` no campo do nome o Chrome
 * classificou-o como parte da morada e ofereceu a rua guardada.
 *
 * Esse buraco foi tapado no formulário, que é onde se resolve de verdade. Isto
 * é a rede por baixo — porque o nome é o que o CLIENTE vê ao escolher quem lhe
 * entra em casa, e "Rua Capitão Faustino Ribamar 23" não diz a ninguém com quem
 * está a falar.
 *
 * DOIS SINAIS, E SÓ DOIS
 *
 * Reconhece-se pouco de propósito. Há empresas a sério chamadas "Quinta do
 * Anjo Transportes" ou "Largo Mudanças", e recusar uma inscrição legítima é
 * pior do que deixar passar um nome estranho — quem escreve o nome da empresa
 * ao contrário corrige-se com um telefonema; quem é recusado vai-se embora.
 *
 * Por isso exigem-se os dois sinais juntos: começar por um tipo de via E ter
 * um número de porta. Ou conter um código postal, que num nome de empresa não
 * tem explicação nenhuma.
 */
/*
 * Duas alternativas, e não uma, por causa do ponto das abreviaturas.
 *
 * A primeira tentativa juntava tudo num grupo só, com `\b` no fim:
 * `/^(rua|av\.|...)\b/i`. As palavras inteiras funcionavam e as abreviaturas
 * NÃO — "Av. da República 45" passava despercebida.
 *
 * A razão é que `\b` exige uma transição entre carácter de palavra e não-
 * palavra. Depois de "Av." vem um espaço, e tanto o ponto como o espaço são
 * não-palavra: não há transição nenhuma, e a fronteira nunca casa.
 *
 * Por isso as palavras inteiras levam `\b` e as abreviaturas levam o próprio
 * ponto, que já é o terminador delas.
 */
export const TIPOS_DE_VIA =
  /^(?:(rua|avenida|travessa|largo|praceta|estrada|beco|alameda|praça|praca|rotunda|caminho|calçada|calcada|azinhaga|impasse|urbanização|urbanizacao|lote)\b|(r|av|tv|lg|estr|pct)\.)/i;

const CODIGO_POSTAL = /\b\d{4}-\d{3}\b/;

export function pareceMorada(nome: string): boolean {
  const limpo = nome.trim();
  if (CODIGO_POSTAL.test(limpo)) return true;
  // Tipo de via no início E um número de porta algures. Um só não chega.
  return TIPOS_DE_VIA.test(limpo) && /\b\d{1,4}\b/.test(limpo);
}

/**
 * Os sinais de menor e maior não têm lugar num nome nem numa terra.
 *
 * O nome e a cidade vão para a página pública do profissional — o
 * título, o corpo e os dados estruturados. Um `</script>` escrito no nome
 * fechava a etiqueta dos dados estruturados e o resto passava a ser HTML da
 * nossa página. Isso fecha-se em `json-ld.ts`; isto é a segunda tranca, à
 * entrada: não há empresa nem terra com `<` no nome, e recusar aqui custa
 * uma frase a quem se enganou e nada a quem não se enganou.
 */
export function temSinaisDeHtml(texto: string): boolean {
  return /[<>]/.test(texto);
}

export const MENSAGEM_SEM_SINAIS = {
  nome: "O nome não pode ter os sinais < nem >.",
  cidade: "A cidade não pode ter os sinais < nem >.",
} as const;

export function validarInscricao(corpo: unknown, agora: Date = new Date()): ResultadoDeInscricao {
  const erros: ErroDeInscricao[] = [];
  const c = (corpo ?? {}) as Record<string, unknown>;
  // d10: a partir de 15-11-2026 cada parceiro fatura o seu trabalho e recebe do cliente.
  const novo = novoModeloEmVigor(agora);

  const nome = texto(c.nome);
  if (nome.length < 3) {
    erros.push({ campo: "nome", mensagem: "Indique o nome ou a designação da empresa." });
  } else if (temSinaisDeHtml(nome)) {
    erros.push({ campo: "nome", mensagem: MENSAGEM_SEM_SINAIS.nome });
  } else if (pareceMorada(nome)) {
    erros.push({
      campo: "nome",
      mensagem:
        "Isto parece uma morada. Aqui vai o seu nome ou o da empresa — é o que o cliente vê. A morada tem campo próprio mais abaixo.",
    });
  }

  const email = texto(c.email).toLowerCase();
  if (!emailValido(email)) {
    erros.push({ campo: "email", mensagem: "Email inválido." });
  }

  const telefone = texto(c.telefone);
  if (!telefoneValido(telefone)) {
    erros.push({ campo: "telefone", mensagem: "Número de telefone português inválido." });
  }

  const cidade = texto(c.cidade);
  if (cidade.length < 2) {
    erros.push({ campo: "cidade", mensagem: "Indique a cidade onde tem base." });
  } else if (temSinaisDeHtml(cidade)) {
    erros.push({ campo: "cidade", mensagem: MENSAGEM_SEM_SINAIS.cidade });
  }

  const categorias = categoriasDoCorpo(listaDeTextos(c.categorias));
  if (categorias.length === 0) {
    erros.push({ campo: "categorias", mensagem: "Escolha pelo menos um serviço que faça." });
  }

  const raioBruto = typeof c.raioKm === "string" ? Number(c.raioKm) : c.raioKm;
  const raioKm = typeof raioBruto === "number" && Number.isFinite(raioBruto) ? Math.round(raioBruto) : NaN;
  if (!Number.isFinite(raioKm) || raioKm < RAIO_MINIMO_KM || raioKm > RAIO_MAXIMO_KM) {
    erros.push({
      campo: "raioKm",
      mensagem: MENSAGEM_DO_RAIO,
    });
  }

  // O NIF é opcional para quem não emite fatura, e obrigatório para quem
  // emite — sem ele não há fatura nenhuma, e a declaração ficava vazia.
  // d10: desde 15-11-2026 não há «não emito fatura» — o trabalho é faturado por ele.
  const emiteFatura = novo || c.emiteFatura === true;
  const nifBruto = texto(c.nif);
  let nif: string | null = null;
  if (nifBruto) {
    if (!nifValido(nifBruto)) {
      erros.push({ campo: "nif", mensagem: "NIF inválido." });
    } else {
      nif = nifBruto.replace(/\s/g, "");
    }
  } else if (emiteFatura) {
    erros.push({ campo: "nif", mensagem: "Para emitir fatura é preciso o NIF." });
  }

  // Só se pergunta a quem emite fatura: para quem não emite, a pergunta não
  // tem sentido nem consequência.
  let regimeIva: RegimeDeIva = "isento";
  if (emiteFatura) {
    if (!regimeDeIvaValido(c.regimeIva)) {
      erros.push({
        campo: "regimeIva",
        mensagem: "Indique se está isento de IVA ou no regime normal.",
      });
    } else {
      regimeIva = c.regimeIva;
    }
  }

  // A morada fiscal é a da declaração de actividade, e pode não ser onde ele
  // trabalha — daí ser um campo próprio e não a cidade de base. É obrigatória
  // para quem emite fatura: uma fatura sem morada do emitente não é uma fatura.
  const moradaBruta = texto(c.moradaFiscal);
  const cpBruto = texto(c.codigoPostalFiscal);
  const localidadeBruta = texto(c.localidadeFiscal);

  let moradaFiscal: string | null = null;
  let codigoPostalFiscal: string | null = null;
  let localidadeFiscal: string | null = null;

  const declarouAlgumaCoisa = Boolean(moradaBruta || cpBruto || localidadeBruta);

  if (emiteFatura || declarouAlgumaCoisa) {
    if (moradaBruta.length < 5) {
      erros.push({ campo: "moradaFiscal", mensagem: "Indique a morada fiscal (rua e número)." });
    } else {
      moradaFiscal = moradaBruta;
    }
    if (!codigoPostalValido(cpBruto)) {
      erros.push({ campo: "codigoPostalFiscal", mensagem: "Código postal inválido (0000-000)." });
    } else {
      codigoPostalFiscal = normalizarCodigoPostal(cpBruto);
    }
    if (localidadeBruta.length < 2) {
      erros.push({ campo: "localidadeFiscal", mensagem: "Indique a localidade." });
    } else {
      localidadeFiscal = localidadeBruta;
    }
  }

  // O veículo não é ficha técnica: um sofá de três lugares não entra numa
  // carrinha pequena, e mandar-lhe esse pedido é fazer-lhe perder a viagem.
  // Desde a d36 (02-12-2026), as viaturas da lista única (`viaturas.ts`); o
  // tipo antigo grava-se derivado delas. Quem ainda manda só o tipo antigo
  // (a app Pro de antes) continua a ser aceite.
  let tipoVeiculo: string | null = null;
  let viaturas: string | null = null;
  if (c.viaturas !== undefined) {
    const lidas = lerViaturas(c.viaturas);
    if (!lidas.ok) erros.push({ campo: "viaturas", mensagem: lidas.mensagem });
    else if (lidas.chaves.length === 0) erros.push({ campo: "viaturas", mensagem: ERRO_SEM_VIATURA });
    else {
      viaturas = textoDasViaturas(lidas.chaves);
      tipoVeiculo = tipoDasViaturas(lidas.chaves);
    }
  } else {
    const veiculoBruto = texto(c.tipoVeiculo);
    if (veiculoBruto) {
      if (!TIPOS_DE_VEICULO_VALIDOS.includes(veiculoBruto)) {
        erros.push({ campo: "tipoVeiculo", mensagem: "Escolha o tipo de veículo." });
      } else {
        tipoVeiculo = veiculoBruto;
        viaturas = textoDasViaturas(viaturasDoTipoAntigo(veiculoBruto));
      }
    } else {
      erros.push({ campo: "viaturas", mensagem: ERRO_SEM_VIATURA });
    }
  }

  // Quem declara emitir guia tem de dizer qual é o registo. Sem número não há
  // nada para verificar, e sem verificação a declaração não vale — não vamos
  // ligar um cliente a quem talvez não possa transportar resíduos.
  const emiteGuiaTransporte = c.emiteGuiaTransporte === true;
  const numeroBruto = texto(c.numeroTransportador);
  let numeroTransportador: string | null = null;
  if (emiteGuiaTransporte) {
    if (numeroBruto.length < 4) {
      erros.push({
        campo: "numeroTransportador",
        mensagem: "Indique o número de registo de transportador de resíduos.",
      });
    } else {
      numeroTransportador = numeroBruto;
    }
  }
  // O formato do código APA (APA + 8 algarismos) só AVISA no formulário: não se recusa aqui (d5).
  const destinoDosResiduos = emiteGuiaTransporte ? destinoDosResiduosLimpo(c.destinoDosResiduos) : null;
  const paraReceber = dadosParaReceberDaInscricao(c, novo);
  erros.push(...paraReceber.erros);

  if (erros.length > 0) return { ok: false, erros };

  return {
    ok: true,
    dados: {
      nome,
      email,
      telefone,
      nif,
      cidade,
      moradaFiscal,
      codigoPostalFiscal,
      localidadeFiscal,
      tipoVeiculo,
      viaturas,
      categorias,
      raioKm,
      emiteFatura,
      regimeIva,
      emiteGuiaTransporte,
      numeroTransportador,
      destinoDosResiduos,
      iban: paraReceber.iban,
      ibanTitular: paraReceber.ibanTitular,
      mbway: paraReceber.mbway,
      regimeConfirmado: emiteFatura,
    },
  };
}

/**
 * O IBAN, O TITULAR E O MB WAY DA INSCRIÇÃO — d10. Antes de 15-11-2026 não se
 * pedem (ficam nulos, como sempre); depois, os três são obrigatórios: sem eles o
 * cliente não tem para onde pagar.
 */
export function dadosParaReceberDaInscricao(
  c: Record<string, unknown>,
  novo: boolean,
): { iban: string | null; ibanTitular: string | null; mbway: string | null; erros: ErroDeInscricao[] } {
  const erros: ErroDeInscricao[] = [];
  if (!novo) return { iban: null, ibanTitular: null, mbway: null, erros };
  const ibanBruto = texto(c.iban);
  const iban = ibanBruto && ibanValido(ibanBruto) ? normalizarIban(ibanBruto) : null;
  if (!ibanBruto) erros.push({ campo: "iban", mensagem: "Indique o IBAN da conta onde o cliente lhe paga." });
  else if (!iban) erros.push({ campo: "iban", mensagem: "IBAN inválido." });
  const ibanTitular = texto(c.ibanTitular).slice(0, 120) || null;
  if (!ibanTitular) erros.push({ campo: "ibanTitular", mensagem: "Indique o titular da conta." });
  else if (temSinaisDeHtml(ibanTitular)) erros.push({ campo: "ibanTitular", mensagem: "O titular não pode ter sinais como < ou >." });
  const m = lerMbway(texto(c.mbway));
  if (!m.ok) erros.push({ campo: "mbway", mensagem: m.mensagem });
  else if (!m.valor) erros.push({ campo: "mbway", mensagem: "Indique o número MB WAY onde o cliente lhe paga." });
  return { iban, ibanTitular: ibanTitular && !temSinaisDeHtml(ibanTitular) ? ibanTitular : null, mbway: m.ok ? m.valor : null, erros };
}
