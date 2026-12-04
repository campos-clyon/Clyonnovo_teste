import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { SERVICE_CATEGORIES } from "./service-categories";
import { NA_PROPOSTA_COM_IVA, NOTA_DE_PRECO, PRAZO_DE_RESPOSTA } from "./seo-data";
import { SEM_IVA_NA_FRASE } from "./precos-publicos";
import { NOTA_DOS_PRECOS } from "./preco-de-referencia";
import { NO_MESMO_DIA, PROPOSTAS_EM_ATE, PROMESSA_DO_PRAZO } from "./promessas-publicas";
import { FRASES_PROIBIDAS } from "./frases-proibidas";
import { respostaFrequente } from "./perguntas-frequentes-da-vitoria";
import { falaDoModeloAntigo } from "./palavras-do-modelo-antigo";
import { PRECOS_ANTES_DA_D60 } from "./precos-antes-da-d60";
import { FICA_CONSIGO_E_PASSA_A_CLYON } from "./novo-modelo";

/*
 * O TESTE DA ORQUESTRA — 27-10-2026 (decisão d12).
 *
 * Cada «limpeza geral» (30/09, 14/10, 17/10) voltou a derivar porque guardava
 * FICHEIROS e não REGRAS: o teste das páginas públicas via uma lista fixa de
 * ~45 ficheiros, e os desencontros nasciam nos outros ~130 (a inicial, as FAQ,
 * os emails, a conta do cliente, o backoffice, a app Pro).
 *
 * Este teste lê os TEXTOS do código pela árvore do TypeScript — strings,
 * templates e JSX; os comentários nunca entram, e não há regex sobre o CRLF —
 * em todo o src/app, src/components, src/lib e app-pro/src, e aplica as regras
 * da casa:
 *
 *   a) português de Portugal (nada de «você», «celular», «cadastro», «equipe»…);
 *   b) voz de plataforma: quem faz o trabalho é o profissional escolhido, não
 *      a CLYON («nossa equipa», «a nossa proposta», «levamos», «Empresa de
 *      Recolha»…) — só no que o cliente vê (o backoffice fica de fora);
 *   c) sem «próprio dia», e contentores/big bags só a dizer que não há;
 *   d) o prazo só na forma «em menos de 6 horas»;
 *   e) o telefone da CLYON só pela constante (telefone-da-clyon.ts);
 *   f) o nome de cada serviço só pelo mapa único (service-categories.ts);
 *   g) a hora sempre de Lisboa (getHours/toLocale… sem timeZone, só em
 *      hora-de-lisboa.ts e em quem trabalha de propósito no relógio de Lisboa).
 *
 * E desde 28-10-2026 (d8) também NÚMEROS, não só palavras (h, i e j estão
 * mais abaixo, com as decisões de onde vêm):
 *   k) nenhuma percentagem da taxa escrita à mão — lê-se de quem a sabe;
 *   l) nenhum «NNN €» escrito à mão nos textos do orçamentista e da Vitória —
 *      os preços vêm das fontes (precos-publicos, tabela-das-mudancas,
 *      sacos-de-entulho);
 *   m) as frases mal escritas que já apareceram não voltam.
 *
 * E desde 31-10-2026: p) um valor dito «sem IVA» leva o com IVA na mesma
 * frase (ou a nota do dono, `SEM_IVA_NA_FRASE`).
 *
 * E desde 04-11-2026 (d7): r) em src/, nenhum preço de peça à mão (vem de
 * `PRECO_POR_ITEM`), nenhum «sem mínimo» e nenhum «desde 120 €/m³».
 *
 * E desde 10-11-2026 (d28): t) em src/, nenhum texto traz os números da
 * tabela antiga do motor — o mínimo por item de 48,78 € e os valores por zona
 * de Almada (220 / 230 €); o que o modelo lê para dar preços sai das fontes,
 * com o IVA ao lado. E a regra b) passou a apanhar o «Fazemos, sim»: quem faz
 * é o parceiro, também na voz da Vitória e nas traduções fixas dela.
 *
 * E, na parte do Site da mesma d28:
 *   u) «pelo site» / «no nosso site» → «plataforma», no que o cliente e o
 *      parceiro lêem;
 *   v) a distância das mudanças (o raio incluído e o preço por km) só de
 *      tabela-das-mudancas.ts — nenhum «acima de 50 km» nem «1,30 € por km»
 *      à mão, nem a regra antiga dos 30 km;
 *   w) a taxa nunca como número escrito no código (0.11): lê-se de
 *      taxas-plataforma.ts;
 *   x) o que se diz ao parceiro sobre quem confirma é a frase de trabalho.ts,
 *      com o prazo da confirmação automática — nunca «é um colega da CLYON que
 *      confirma» nem «sem essa confirmação a CLYON não lhe pode entregar».
 *   E a regra b) apanha o «Analisámos o seu pedido e preparámos um orçamento»
 *   do email antigo do orçamento.
 *
 * E desde 11-11-2026 (d7, a parte do I&D): y) as mudanças são ao preço de cada
 * parceiro — nos textos ao modelo e da Vitória, a hora e o mínimo de horas da
 * tabela de referência só se dizem como referência («na referência…»), com a
 * lista vazia; com parceiros na lista não se dizem, e o mínimo é o do parceiro.
 * Nenhum «mínimo N horas» escrito à mão nesses ficheiros.
 *
 * E desde 13-11-2026 (d10, o modelo de 15-11): s) no que o cliente e o parceiro
 * lêem, nada da caução, do valor «cativo», da CLYON a receber ou a guardar o
 * pagamento, nem do cliente a pagar à CLYON ou «pela plataforma»; e o que o
 * parceiro deve é o «valor em atraso», nunca «em dívida»
 * (`palavras-do-modelo-antigo.ts`). As frases antigas continuam certas para os
 * trabalhos já pagos à CLYON antes de 15-11: só podem viver numa declaração com
 * «ANTIGO» no nome ou dentro de `<RegrasAnteriores>`, e o código escolhe-as pela
 * data (`novoModeloEmVigor`). Os Termos e a Privacidade lêem-se desenhados nos
 * dois lados da data (`termos-15-11.test.ts`); os Trabalhos CLYON ficam no
 * modelo antigo só os registados até 14-11 (d54): as mensagens escolhem pela data.
 *
 * A LISTA DE EXCEPÇÕES diz o que ainda falta, com o motivo. Só pode encolher:
 * uma excepção que já não é precisa chumba (apaga-se), e a lista não pode
 * passar de TAMANHO_MAXIMO. Desce o número quando a lista desce.
 */

const RAIZ = process.cwd();

type Regra =
  | "a-brasil"
  | "b-voz"
  | "c-promessa"
  | "d-prazo"
  | "e-telefone"
  | "d60-camara"
  | "f-servico"
  | "g-hora"
  | "h-taxa"
  | "i-grafia"
  | "j-avaliacoes"
  | "k-taxa-a-mao"
  | "l-euros-a-mao"
  | "m-mal-escrito"
  | "n-parceiro"
  | "p-sem-iva-sozinho"
  | "q-verificado"
  | "r-pecas-e-entulho"
  | "t-grelha-antiga"
  | "d60-precos-antigos"
  | "u-site"
  | "v-distancia-a-mao"
  | "w-taxa-no-codigo"
  | "x-confirmacao"
  | "z-parceiro-escolhido"
  | "s-modelo-antigo"
  | "d4-passa-sem-iva"
  | "d6-valor-a-passar"
  | "d8-acordo";

/*
 * d4) O QUE PASSA À CLYON LEVA O IVA — d4 (CEO e dono, 18-11-2026). No modelo de
 * 15-11 o parceiro passa à CLYON a taxa da plataforma E o IVA dela: uma frase
 * que diga «passa(m) à CLYON» sem «IVA» conta-lhe metade. A frase única vive em
 * `novo-modelo.ts` (`FICA_CONSIGO_E_PASSA_A_CLYON`). Lê-se frase a frase, fora
 * do backoffice; os Termos são do Jurídico e do dono. Um rótulo que é só
 * «Passa à CLYON» (a folha da mudança, d3) diz o que passa na nota ao lado, e fica.
 */
const ROTULO_DO_QUE_PASSA = /^pass(?:a|am) à CLYON$/i;
const PASSA_A_CLYON = /\bpass(?:a|am|a-a|a-as|a-os)\b[^.;!?«]*?\sà CLYON\b/i;
const ONDE_OS_TERMOS_VIVEM = new Set(["src/app/termos/page.tsx"]);
/*
 * d165 (CEO e dono, 30-11-2026): o aviso aos parceiros da faturação de 15-12
 * anuncia o modelo seguinte — nos trabalhos contratados a partir de 15-12 o
 * parceiro passa à CLYON só a taxa, sem IVA (a CLYON está isenta, art. 53.º).
 * É o texto que o dono aprovou, letra a letra; até 15-12 a regra d4 continua
 * a valer em todo o resto.
 */
const O_AVISO_DO_MODELO_DE_15_12 = new Set(["src/lib/aviso-aos-profissionais.ts"]);
/*
 * d6) «A PASSAR À CLYON» DENTRO DO PRAZO — d6 (CEO e dono, 19-11-2026). A d4
 * (18-11) decidiu: dentro dos 4 dias o que o parceiro passa à CLYON diz-se
 * «A passar à CLYON · X € até dd/mm», e «em atraso» só depois do prazo. Os
 * textos que lhe diziam que, ao fechar, a taxa ficava «como valor em atraso»
 * contavam-lhe o contrário. Fora do backoffice e dos Termos (do Jurídico).
 */
const COMO_VALOR_EM_ATRASO = /(?<!\p{L})como valor em atraso(?!\p{L})/iu;
/*
 * d8) A GRAFIA DO ACORDO DE 1990 NO QUE SE LÊ — d8 (CEO e dono, 19-11-2026). O
 * site já escrevia «fatura», «diretamente», «exata»; na mesma página aparecia
 * «exacta». Uma só grafia no texto à vista do site e do backoffice: atividade,
 * ativo, atual, ação, aceção, exato, eletricidade, eletrónico — e, no lugar dos
 * anglicismos, «conta suspensa» (não «stand-by»), «ligação» (não «link») e
 * «lista de pedidos» (não «feed»). Só o texto (a árvore do TypeScript, nunca os
 * comentários nem os nomes): uma variável `activo` ou `standBy` fica.
 * Fora: os Termos e a Privacidade (vão com a d4, depois do advogado), a voz da
 * Vitória e os avisos ao profissional (do I&D) e o que só o modelo lê.
 * As duas apps (app-pro/src e app-cliente/src) entraram na regra no mesmo dia,
 * com a parte das Apps da d8: o texto à vista delas também.
 */
const GRAFIA_ANTERIOR_AO_ACORDO: RegExp[] = [
  /(?<!\p{L})activ(?:idade|idades|o|a|os|as|ar|ada|ado|adas|ados|ação|ações|amente)(?!\p{L})/iu,
  /(?<!\p{L})actua(?:l|is|lmente|lizar|lizado|lizada|lizados|lizadas|liza|lizam|lize|lização|lizações)(?!\p{L})/iu,
  /(?<!\p{L})acç(?:ão|ões)(?!\p{L})/iu,
  /(?<!\p{L})acep(?:ção|ções)(?!\p{L})/iu,
  /(?<!\p{L})exact(?:o|a|os|as|amente)(?!\p{L})/iu,
  /(?<!\p{L})electr(?:icidade|icista|icistas|ónico|ónica|ónicos|ónicas|ico|ica|icos|icas|odoméstico|odomésticos)(?!\p{L})/iu,
  /(?<!\p{L})stand-?by(?!\p{L})/iu,
  /(?<![\p{L}/._-])links?(?![\p{L}/._-])/iu,
  /(?<![\p{L}/._-])feeds?(?![\p{L}/._-])/iu,
];
export function grafiaAnteriorAoAcordo(texto: string): string | null {
  for (const re of GRAFIA_ANTERIOR_AO_ACORDO) {
    const m = re.exec(texto);
    if (m) return m[0];
  }
  return null;
}
// O resumo que o parceiro aceita (aceitacao-dos-termos.ts) é dos Termos: muda com a versão nova, na d4.
const ONDE_A_GRAFIA_ESPERA_PELA_D4 = new Set(["src/app/termos/page.tsx", "src/app/privacidade/page.tsx", "src/lib/aceitacao-dos-termos.ts"]);
const DO_I_E_D = (f: string) =>
  DA_VITORIA(f) ||
  /vitoria/.test(f) ||
  DO_ORCAMENTISTA.has(f) ||
  f === "src/lib/textos-dos-avisos-ao-profissional.ts" ||
  f === "src/lib/aviso-aos-profissionais.ts";
// O SQL que cria as tabelas: «activo», «activa» são colunas da base, não texto.
const E_DDL = /\b(CREATE TABLE|TINYINT|VARCHAR|DATETIME|UNIQUE KEY|PRIMARY KEY)\b|\bKEY idx_/;
const A_REGRA_D8_SE_APLICA = (f: string) =>
  (f.startsWith("src/") || f.startsWith("app-pro/src/") || f.startsWith("app-cliente/src/")) &&
  !ONDE_A_GRAFIA_ESPERA_PELA_D4.has(f) &&
  !DO_I_E_D(f);

export function comoValorEmAtraso(texto: string): string | null {
  return COMO_VALOR_EM_ATRASO.exec(texto)?.[0] ?? null;
}

export function passaAClyonSemIva(texto: string): string | null {
  if (ROTULO_DO_QUE_PASSA.test(texto.trim())) return null;
  for (const frase of texto.split(/(?<=[.;!?])\s+/)) {
    const m = PASSA_A_CLYON.exec(frase);
    /*
     * d163 (CEO e dono, 30-11-2026): na fatura única (contratados a partir de
     * 15-12) o parceiro passa à CLYON «só a taxa, sem IVA» — dito assim, diz tudo
     * o que passa. A frase tem de dizer as duas coisas: «só a taxa» e «sem IVA».
     */
    if (m && /\bsó a taxa\b[^.;!?]*\bsem IVA\b/i.test(frase)) continue;
    // d32 (CEO e dono, 01-12-2026): «A taxa da plataforma, sem IVA, passa-a à CLYON…» — o «sem IVA» é da taxa que passa.
    if (m && /\btaxa da plataforma, sem IVA, passa-a\b/i.test(frase)) continue;
    // «sem IVA», «com IVA» e «+ IVA» falam do valor, não do que passa à CLYON.
    if (m && !/\bIVA\b/.test(frase.replace(/(sem|com|\+) IVA\b/gi, ""))) return m[0];
  }
  return null;
}

/*
 * z) «O PARCEIRO ESCOLHIDO», E NÃO «O PARCEIRO QUE ESCOLHER» — d39 (15-11-2026).
 * Desde o valor único, o parceiro é escolhido pelo cliente ou pela CLYON: o
 * que o cliente lê diz a frase que serve aos dois caminhos. Os Termos têm a
 * versão anterior a 15-11 escrita como era (as regras anteriores).
 */
const PARCEIRO_QUE_ESCOLHER = /\b[oO] parceiro (independente )?que escolher\b/;
const ONDE_A_VERSAO_ANTERIOR_VIVE = new Set(["src/app/termos/page.tsx"]);
export function parceiroQueEscolher(texto: string): string | null {
  return PARCEIRO_QUE_ESCOLHER.exec(texto)?.[0] ?? null;
}

interface Excepcao {
  ficheiro: string;
  regra: Regra;
  motivo: string;
}

/*
 * O QUE AINDA FALTA, com quem o faz:
 *    (a d12 começou com 69 a 27-10-2026 e corrigiu as suas no mesmo dia;
 *    o que ficou é de outra execução. As 9 da Vitória, «d11», fecharam-se
 *    no mesmo dia: o telefone pela constante, «fatura», os nomes pelo mapa
 *    único, e as frases proibidas que o aviso ao modelo cita vêm de
 *    frases-proibidas.ts. As 3 da app CLYON Pro, «apps», também.)
 *  - «dono»: decisões de língua que só o dono toma.
 *  - «painel»: o painel do profissional, que outra execução do mesmo dia tem
 *    em mãos. As duas de «Valores fala» eram TEMPORÁRIAS (d8, 28-10-2026): a
 *    regra m entrou com a frase ainda no painel e na app, e a ordem deixou-a
 *    entrar assim, com o motivo escrito. A do painel saiu com a d7
 *    (28-10-2026) e a da app com o EAS Update de 29-10-2026: os dois dizem
 *    VALOR_QUE_MUDA_NO_LOCAL (ajuste-no-local.ts). A lista ficou vazia.
 */
const EXCEPCOES: Excepcao[] = [];

/**
 * Desce sempre que a lista desce. Nunca sobe. Está em 0 desde 29-10-2026; as 3
 * temporárias da d16 (13-11-2026) saíram no mesmo dia com a parte do I&D — os
 * avisos aos modelos lêem «o que a CLYON faz» de `frase-unica.ts`, pela data.
 * A temporária da d4 (18-11-2026, a app CLYON Pro) saiu no mesmo dia: a app lê
 * `fraseDoValorNoNovoModelo` da rota, com a frase única do site como recurso.
 */
const TAMANHO_MAXIMO = 0;

/*
 * AS DECISÕES DE LÍNGUA DO DONO — 27-10-2026 (na conversa com o CEO):
 * português de Portugal sempre, e
 *  h) a taxa chama-se «taxa da plataforma» — nada de «taxa CLYON», «taxa da
 *     CLYON», «taxa de plataforma», «comissão da CLYON» ou «comissão» solta
 *     (as comissões dos ASSISTENTES são outra coisa, e ficam);
 *  i) a grafia é «fatura», «faturação», «faturar» — sem c.
 * Só no texto: nomes de variáveis, colunas da base e chaves da API não se
 * mudam (um texto sem espaços é um nome, não uma frase).
 */
const NOME_DA_TAXA = "taxa da plataforma";
const TAXA_COM_OUTRO_NOME =
  /\b(taxa (da |de )?CLYON|taxa de plataforma|comiss(ão|ões)( da CLYON)?)(?![\wÀ-ú])/i;
// «sem-factura», «/pagamentos/factura»: nomes de ficheiros e rotas, não texto.
const GRAFIA_ANTIGA = /(?<![\w/.-])factur/i;
/*
 * «Comissão» que NÃO é a taxa: a dos assistentes (a parte deles do lucro),
 * a do euPago (o que o banco cobra) e a Comissão Nacional de Proteção de
 * Dados. E o SQL, que é para a base, não para quem lê.
 */
const DOS_ASSISTENTES = new Set([
  "src/components/admin/MinhaComissao.tsx",
  "src/components/admin/TrabalhosDoAssistente.tsx",
  "src/components/admin/AdminAssistentesPanel.tsx",
  "src/lib/assistentes.ts",
  "src/lib/relatorio-das-comissoes.ts",
  "src/lib/periodos-de-comissao.ts",
  "src/app/api/admin/assistentes/route.ts",
  "src/app/api/admin/sessao/eu/route.ts",
]);
const NAO_E_A_TAXA = /assistente|deste período|antes de comissão|euPago|Comissão Nacional|Comissão Europeia/i;
const E_SQL = /\b(SELECT|FROM|WHERE|INSERT INTO|UPDATE|ALTER TABLE)\b/;

/* ─── Onde se lê ─────────────────────────────────────────────────────────── */

const PASTAS = ["src/app", "src/components", "src/lib", "src/hooks", "src/contexts", "app-pro/src", "app-cliente/src"];

function ficheiros(p: string): string[] {
  const abs = join(RAIZ, p);
  if (!existsSync(abs)) return [];
  if (statSync(abs).isFile()) return [p];
  return readdirSync(abs).flatMap((n) => ficheiros(`${p}/${n}`));
}

const FONTES = PASTAS.flatMap(ficheiros).filter(
  (f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$/.test(f) && !/\.d\.ts$/.test(f) && !/\.generated\.ts$/.test(f),
);

/** O backoffice fala com a equipa, não com o cliente: a voz e as promessas não se lhe aplicam. */
const DO_BACKOFFICE = (f: string) =>
  /^src\/app\/admin\//.test(f) || /^src\/app\/api\/admin\//.test(f) || /^src\/components\/admin\//.test(f) ||
  // A barra única do backoffice (d79): as linhas que só a equipa lê, no ecrã do backoffice.
  /^src\/lib\/procura-do-backoffice(-na-base)?\.ts$/.test(f);

/*
 * As fontes de cada regra — onde a coisa se escreve UMA vez, de propósito.
 * Não são excepções: são o sítio certo.
 */
const FONTE_DO_TELEFONE = "src/lib/telefone-da-clyon.ts";
const FONTE_DOS_TELEFONES_DA_CAMARA = "src/lib/telefones-da-camara-de-lisboa.ts";
const FONTE_DOS_SERVICOS = "src/lib/service-categories.ts";
/*
 * As frases que a CLYON não diz, escritas UMA vez para os avisos ao modelo
 * as citarem («nunca "no próprio dia"»). O teste prova, mais abaixo, que
 * cada uma é apanhada pela regra dela.
 */
const FONTE_DAS_FRASES_PROIBIDAS = "src/lib/frases-proibidas.ts";
/*
 * j) A contagem de avaliações do Google e a nota, com a fonte e o mês em que
 * foram vistas — escritas UMA vez (d1, 28-10-2026). Da Fixando, desde o mesmo
 * dia, nenhuma (dono). As da própria plataforma vêm da base, por expressão, e
 * por isso não são texto escrito.
 */
const FONTE_DAS_AVALIACOES = "src/lib/avaliacoes-publicas.ts";
/*
 * Ficheiros cujas palavras não são frases para ninguém ler: listas para
 * RECONHECER a língua de quem escreve («voce» é uma marca de português).
 */
const NAO_FALAM = new Set(["src/lib/lingua-do-cliente.ts"]);
const NO_RELOGIO_DE_LISBOA = new Set([
  // É aqui que se faz a conversão (noRelogioDeLisboa / doRelogioDeLisboa).
  "src/lib/hora-de-lisboa.ts",
  // A grelha da agenda: quem chama passa as datas por noRelogioDeLisboa.
  "src/lib/agenda-em-grelha.ts",
  "src/components/GrelhaDeAgenda.tsx",
]);

/* ─── As regras ──────────────────────────────────────────────────────────── */

/*
 * «VOCÊ» E «ÔNIBUS» COM O ACENTO — 28-10-2026 (d8). Sem a flag u, o \b do
 * JavaScript só conhece [A-Za-z0-9_]: o «ê» de «você» não é letra para ele,
 * e /\bvoc[êe]s?\b/ nunca apanhava «você» — só «voce», sem acento. Passaram
 * dois («Quem faz é você» na app, «desistiu você» no painel). Nas duas
 * palavras que começam ou acabam numa letra com acento, a fronteira é dita
 * à mão, com as letras do Unicode.
 */
const BRASIL: RegExp[] = [
  /(?<![\p{L}\d_])voc[êe]s?(?![\p{L}\d_])/iu,
  /\bcelular(es)?\b/i,
  /\bcadastr[a-zçãõáéíóú]*/i,
  /\bequipes?\b/i,
  /\b(o|um|nosso|do|no|ao|seu) time\b/i,
  /(?<![\p{L}\d_])[ôo]nibus(?![\p{L}\d_])/iu,
  /(?<!toda )\ba gente\b/i,
  /\bcontatos?\b/i,
  /\busu[áa]rios?\b/i,
  /\bgeladeiras?\b/i,
  /\bbanheiros?\b/i,
  /\bcaminh[ãa]o\b/i,
  /\baluguel\b/i,
  // Gerúndio de progressão: «estamos verificando» (cá: «estamos a verificar»).
  /\b(estou|estás|está|estamos|estão|estava|estavam|esteve|estive|ficamos|fico)\s+(?!quando\b|lindo\b)[a-zà-ú]{2,}(ando|endo|indo)\b/i,
];

const VOZ: RegExp[] = [
  /\bnossa equipa\b/i,
  /\ba nossa proposta\b/i,
  /\bprofissionais da CLYON\b/i,
  /\bvamos buscar\b/i,
  /\blevamos\b/i,
  // «Que dados recolhemos» (a Privacidade) é outra recolha, e fica.
  /(?<!dados )\brecolhemos\b(?![^.]{0,40}\bdados\b)/i,
  /\besvaziamos\b/i,
  /\bEmpresa de Recolha\b/i,
  // O sim da Vitória a quem pergunta «vocês fazem…?» (d28, 10-11-2026): quem faz é o parceiro.
  /\bfazemos,? sim\b/i,
  // O email antigo do orçamento (d28, parte do Site): a CLYON não analisa nem prepara orçamentos como uma empresa.
  /\banalis[áa]mos o seu pedido\b/i,
  /\bprepar[áa]mos (um|o seu|o) orçamento\b/i,
];

const NEGA = /\b(não|nem|sem|nunca|nenhum|nenhuns)\b/i;
/*
 * Contentores e big bags podem aparecer: na pergunta «A CLYON fornece
 * contentor?» (a resposta é não), como medida («cabem num big bag, quase
 * 1 m³»), no serviço da câmara, nos pedidos antigos. O que não pode é a CLYON
 * a oferecê-los.
 */
const PROMESSAS: Array<{ re: RegExp; negavel: boolean; foraDe?: string }> = [
  { re: /\bpr[óo]prio dia\b/i, negavel: false },
  // «No mesmo dia» só na PERGUNTA («Recolhem no mesmo dia?», que se responde
  // com NO_MESMO_DIA); dito como afirmação é uma promessa (d1, 28-10-2026).
  // Os testemunhos são as palavras dos clientes, e ficam como estão (dono).
  { re: /\b(no|o) mesmo dia\b(?![^.!]*\?)/i, negavel: false, foraDe: "src/lib/reviews-data.ts" },
  {
    re: /(\bCLYON\b[^.?!]{0,30}\b(fornece|aluga|disponibiliza|leva|entrega|deixa|traz)|\b(fornecemos|alugamos|disponibilizamos|levamos|entregamos|deixamos|trazemos))\b[^.?!]{0,25}\b(contentor(es)?|big[ -]?bags?)\b(?![^.!]*\?)/i,
    negavel: true,
  },
];

const PRAZO: RegExp[] = [
  /\bem 6 ?h(oras)?\b/i,
  /\bem até 6\b/i,
  /\bdentro de 6\b/i,
  /\bor[çc]amento gratuito em\b/i,
  /\brespondem em \d/i,
  /*
   * A PROMESSA DO PRAZO É UMA SÓ (d1, 28-10-2026): «Propostas em menos de 6
   * horas; o trabalho faz-se no dia que combinar com o parceiro.» —
   * PROMESSA_DO_PRAZO. Nada de «24–48 h», «em 24 h», nem a segunda metade
   * escrita à mão de outra maneira.
   */
  /\b24\s*(–|-|—|a|e|\/)\s*48\s*(h|horas)?\b/i,
  /\b(em|até|dentro de) (24|48|72) ?h(oras)?\b/i,
  // A data com o profissional, dita de outra maneira (a da câmara, «combina-se
  // depois de avaliado o acesso», é outra coisa).
  /\ba data (do trabalho |da recolha |da mudança )?(depois )?(combina-se|se combina) (depois )?com (o profissional|o parceiro|quem)\b/i,
  /\bo trabalho em si depende\b/i,
];

/*
 * j) Uma contagem de avaliações ou uma nota escrita à mão: «46 avaliações»,
 * «119 na Fixando», «4,9 no Google», «165 opiniões», «158 trabalhos
 * contratados». Escrevem-se em avaliacoes-publicas.ts, com a fonte e o mês.
 */
// Dois algarismos ou mais: «Falta 1 avaliação para a coroa» (o painel do pro) não é uma contagem.
const AVALIACOES_A_MAO: RegExp[] = [
  /\b\d{2,5}\+?\s*(avalia[çc](ão|ões)|opini(ão|ões)|reviews?|testemunhos)\b/i,
  /\b\d{2,5}\+?\s*(no Google|na Fixando)\b/i,
  /\b[0-5],\d\s*(★|estrelas)?\s*(no Google|na Fixando)\b/i,
  /\b\d{2,5}\+?\s*(clientes (satisfeitos|felizes)|trabalhos (feitos|realizados|contratados))\b/i,
  /*
   * DA FIXANDO, NENHUM NÚMERO — 28-10-2026 (dono). Só as do Google: a nota, a
   * contagem e as contratações da Fixando saíram, escritas à mão OU lidas de
   * uma constante («‹›» é o que este leitor vê de uma interpolação). Contar a
   * história («os primeiros clientes chegaram pela Fixando») pode.
   */
  /(\d|‹›)[^.;!?]{0,40}\b(na|pela|da) Fixando\b/i,
  /\bFixando\b[^.;!?]{0,25}(\d|‹›)/i,
];

/*
 * k) A PERCENTAGEM DA TAXA SÓ DE QUEM A SABE — d8, 28-10-2026.
 *
 * A taxa das negociações muda nas Configs (`taxasActuais`, que
 * /quero-ser-parceiro, /profissionais e os Termos já liam), e a de um Trabalho
 * CLYON vem de `TAXAS_DO_TRABALHO_CLYON` e de `taxaPeloValor`. Um «11 %»
 * escrito num texto fica a mentir no dia em que as Configs mudam — e era o
 * que a ajuda dos profissionais fazia, no painel e na app. Conta uma
 * percentagem dentro de uma frase que fala da taxa; o IVA (23 %) não é a taxa,
 * e o zero é um limite («entre 0 % e…»), não uma taxa.
 */
// «width:40%», «max-w-[85%]»: o CSS cola o número aos dois pontos ou ao parêntese recto.
const PERCENTAGEM = /(?<![\p{L}\d_.,:[])(\d{1,2}(?:[.,]\d{1,2})?)\s?%/gu;
const FALA_DA_TAXA = /\btaxa\b|\bcomiss(ão|ões)\b|\bfica com\b/i;
const IVA_ANTES = /\bIVA\s*(\(|:|à taxa de|a|de)?\s*$/;
const IVA_DEPOIS = /^\s*(de\s+)?IVA\b/;
const FIM_DE_FRASE = /[.!?;](\s|$)/;

function taxaAMao(texto: string): string | null {
  for (const m of texto.matchAll(PERCENTAGEM)) {
    if (Number(m[1].replace(",", ".")) === 0) continue;
    const i = m.index ?? 0;
    const antes = texto.slice(0, i);
    const depois = texto.slice(i + m[0].length);
    if (IVA_ANTES.test(antes) || IVA_DEPOIS.test(depois)) continue;
    // A frase onde está: do último fim de frase para trás até ao próximo para
    // a frente — e nunca mais de 120 letras para cada lado (o HTML dos emails
    // quase não tem pontos finais).
    const inicio = Math.max(-1, antes.length - 121, ...[". ", "! ", "? ", "; "].map((s) => antes.lastIndexOf(s)));
    const fim = depois.search(FIM_DE_FRASE);
    const frase = antes.slice(inicio + 1) + m[0] + (fim < 0 ? depois : depois.slice(0, fim)).slice(0, 120);
    if (FALA_DA_TAXA.test(frase)) return m[0];
  }
  return null;
}

/*
 * l) OS EUROS DO ORÇAMENTISTA E DA VITÓRIA SÓ DAS FONTES — d8, 28-10-2026.
 *
 * As instruções ao modelo que estima o orçamento tinham uns oito valores
 * escritos à mão (o mínimo por item, uma tabela por zona para a carga completa
 * e o esvaziamento), abaixo das faixas do site, e nenhuma regra os via. Nos
 * textos que vão para um modelo ou para o WhatsApp, um número com € escrito à
 * mão chumba: os preços vêm de precos-publicos.ts, tabela-das-mudancas.ts e
 * sacos-de-entulho.ts, que os textos interpolam — e por isso chegam aqui como
 * «‹› €». As fontes não entram: são o sítio certo.
 */
const FONTES_DE_PRECOS = new Set([
  "src/lib/precos-publicos.ts",
  "src/lib/tabela-das-mudancas.ts",
  "src/lib/sacos-de-entulho.ts",
  // d132 (26-11-2026): a tabela da montagem de móveis.
  "src/lib/tabela-da-montagem.ts",
]);
const DO_ORCAMENTISTA = new Set(["src/lib/prompt-do-orcamento.ts"]);
/** A Vitória: o que ela diz, o que lê, o que traduz, e as rotas que a fazem falar. */
const DA_VITORIA = (f: string) =>
  /^src\/lib\/(voz-da-vitoria|o-que-o-site-sabe|[\w-]*-da-vitoria[\w-]*|[\w-]*whatsapp[\w-]*|[\w-]*conversas?[\w-]*|leitor-da-recolha|pedido-da-recolha|o-que-falta-no-pedido|mensagem-do-que-falta|traduzir-para-o-cliente|assistente-automatico|assistente-categorias|fila-do-cliente)\.ts$/.test(
    f,
  ) || /^src\/app\/api\/(whatsapp|admin\/whatsapp|cron\/(assistente|ler-conversas))\//.test(f);
const FALA_DE_PRECOS = (f: string) => !FONTES_DE_PRECOS.has(f) && (DO_ORCAMENTISTA.has(f) || DA_VITORIA(f));
const EUROS_A_MAO = /(?<![\p{L}\d_.,])\d+(?:[  .]\d{3})*(?:[.,]\d{1,2})?\s?(?:€|euros?(?!\p{L})|EUR(?!\p{L}))|€\s?\d+(?:[.,]\d{1,2})?/giu;

/*
 * m) AS FRASES MAL ESCRITAS QUE JÁ APARECERAM — d8, 28-10-2026.
 *
 * Não são do Brasil (a regra a não as vê) nem de voz: são português partido.
 * Cada uma que aparecer entra aqui, com o dia em que se viu, e não volta.
 */
const MAL_ESCRITAS: RegExp[] = [
  // «Valores fala sempre com a CLYON, nunca directamente com o cliente» — no
  // painel e na app CLYON Pro (relatório da Engenharia — Site, 28-10-2026).
  /\bValores fala\b/i,
];

/*
 * r) AS PEÇAS E O ENTULHO SÓ PELAS FONTES — d7, 04-11-2026 (ordem do CEO).
 *
 * Os exemplos por peça (sofá 40–70 €, cama 40–65 €, armário 55–95 €) viviam
 * ao lado da tabela por peça (15 / 30 / 50 €) e chocavam com ela; o «sem mínimo
 * por pedido» e o «não há mínimo de volume» ficaram depois da recolha mínima;
 * e o «desde 120 €/m³» depois de o granel passar a contar pelos sacos. Em src/
 * (fora das fontes dos preços), nenhum texto diz um preço de peça escrito à mão
 * — vem de `PRECO_POR_ITEM`, e chega aqui como «‹›» —, nem «sem mínimo» (o
 * «sem mínimo de zona» do motor é outra coisa, e fica), nem 120 € por m³.
 */
const PECA_COM_PRECO_A_MAO =
  /(?<!\p{L})(sof[áa]s?|camas?|arm[áa]rios?|roupeiros?|mesas?|colch(?:ão|ões)|peças?(?: pequenas?| médias?| grandes?)?)(?!\p{L})[^.;!?]{0,30}?(?<![\p{L}\d_.,‹])\d+(?:[.,]\d{1,2})?\s?(?:(?:–|-|a)\s?\d+(?:[.,]\d{1,2})?\s?)?(?:€|euros?(?!\p{L}))/iu;
const SEM_MINIMO = /(?<!\p{L})(sem m[íi]nimo(?! de zona)|n[ãa]o h[áa] m[íi]nimo)/iu;
const ENTULHO_A_120 = /(?<![\d.,])120\s?€\s?(\/|por)\s?(m³|m3|metro)|m³[^.;]{0,25}desde\s+120\s?€/iu;
const PRECOS_DA_D7: RegExp[] = [PECA_COM_PRECO_A_MAO, SEM_MINIMO, ENTULHO_A_120];
const A_REGRA_R_SE_APLICA = (f: string) => f.startsWith("src/") && !FONTES_DE_PRECOS.has(f);

/*
 * t) A TABELA ANTIGA DO MOTOR NÃO VOLTA — d28, 10-11-2026 (ordem do CEO).
 *
 * A estrutura de custos que o motor manda ao modelo (`pricing-helper.ts`) tinha
 * ficado «para outra decisão» na d8: um «mínimo por item» de 48,78 € que o site
 * nunca publicou (as peças são 15 / 30 / 50 € e a recolha mínima 40 €, + IVA) e
 * valores por zona para a carga completa e o esvaziamento (Almada a 220 € numa
 * tabela e a 230 € na outra), abaixo das faixas publicadas por tipologia. Em
 * src/ (fora das fontes dos preços), nenhum texto os diz: o que o modelo lê
 * sai de `precos-publicos.ts`, e chega aqui como «‹›».
 */
const MINIMO_POR_ITEM_ANTIGO = /(?<![\d.,])48[.,]78(?!\d)/u;
const ALMADA_POR_ZONA = /\bAlmada\b[^.;!?]{0,40}?(?<![\d.,])2[23]0\s?(?:€|euros?(?!\p{L}))/iu;
const GRELHA_ANTIGA: RegExp[] = [MINIMO_POR_ITEM_ANTIGO, ALMADA_POR_ZONA];
const A_REGRA_T_SE_APLICA = A_REGRA_R_SE_APLICA;

/*
 * d60) OS PREÇOS DE ANTES DA d60 NÃO VOLTAM — 16-11-2026 (o CEO e o dono). A recolha
 * mínima passou de 40 a 60 €, a primeira peça grande a 65 €, o esvaziamento T2–T4 e a
 * moradia subiram, e a referência das mudanças passou a 40 €/h com 2 pessoas e 55 €/h
 * com 3, com 15 km incluídos (eram 50 €/h e 50 km). Em src/ (fora das fontes), nenhum
 * texto diz «recolha mínima de 40 €», a hora de 50 € (ou 61,50 € com IVA), as faixas
 * velhas do esvaziamento (320–420, 380–450, «desde 450 €») nem os «50 km» incluídos.
 * Os números certos chegam das fontes, interpolados («‹›»).
 */
// As regras saíram para uma fonte única (d62/d63, 17-11-2026): a guarda das lições da Vitória lê as mesmas.
// `PRECOS_ANTES_DA_D60` vem de src/lib/precos-antes-da-d60.ts.

/*
 * u) «PLATAFORMA», NÃO «SITE» — d28 (parte do Site), 10-11-2026; a regra é do
 * dono (27-10-2026): a CLYON fala sempre como plataforma. As mensagens que o
 * formulário inicial põe no WhatsApp do cliente diziam «pelo site», e a faixa
 * dos cookies «no nosso site». Fora do backoffice, que fala com a equipa. A
 * página da história conta o site de então («chegava pelo site»), e fica; e
 * o histórico do pedido, que a equipa lê, diz por onde a conta foi juntada
 * («pela app de cliente» ou «pelo site») — aí é o canal, não a CLYON.
 */
const PELO_SITE = /(?<!\p{L})(pelo|no nosso|do nosso|o nosso) site(?!\p{L})/iu;
// d55 (17-11-2026): o texto do cancelamento é o do dono, palavra por palavra — «pelo site clyon.pt ou por aqui» é o canal.
// d134 (26-11-2026): o aviso da CLYON Pro é o texto do dono — «o uso da CLYON Pro pelo site» opõe o painel no navegador à app.
const A_HISTORIA = new Set([
  "src/app/sobre-nos/page.tsx",
  "src/lib/juntar-a-conta.ts",
  "src/lib/mensagens-das-fases.ts",
  "src/lib/aviso-da-app-pro.ts",
]);

/*
 * v) A DISTÂNCIA DAS MUDANÇAS SÓ DA TABELA — d28 (parte do Site).
 *
 * O raio incluído e o preço por km vivem em tabela-das-mudancas.ts
 * (RAIO_INCLUIDO_KM, PRECO_POR_KM_LONGE, e as frases feitas com eles). Uma FAQ
 * de cidade dizia-os à mão, e o aviso ao modelo dizia outra regra («percurso
 * >30km: +30min», sem custo de deslocação). Lidos da fonte chegam aqui como
 * «‹›».
 */
const FONTE_DAS_MUDANCAS = "src/lib/tabela-das-mudancas.ts";
const DISTANCIA_A_MAO: RegExp[] = [
  /(?<![\d.,])1[.,]30?\s?(€|euros?)\s?(\/|por|o|ao)\s?(km|quil[óo]metro)/iu,
  /(?<!\p{L})acima d[eo]s? 50 ?km(?!\p{L})/iu,
  /(?<![\d.,])50 ?km(?!\p{L})[^.;!?]{0,60}ida e volta/iu,
  /percurso\s?(>|acima de|passar dos)\s?30 ?km/iu,
];
const A_REGRA_V_SE_APLICA = (f: string) => f.startsWith("src/") && f !== FONTE_DAS_MUDANCAS;

/*
 * w) A TAXA NUNCA COMO NÚMERO NO CÓDIGO — d28 (parte do Site).
 *
 * A regra k vê as percentagens nas frases; esta vê o número na conta. Um
 * 0.11 escrito num ficheiro fica para trás no dia em que a taxa mudar: em
 * src/, lê-se de taxas-plataforma.ts (ou das taxas que o pedido guardou).
 */
const FONTE_DAS_TAXAS = "src/lib/taxas-plataforma.ts";
const TAXA_COMO_NUMERO = 0.11;
const A_REGRA_W_SE_APLICA = (f: string) => f.startsWith("src/") && f !== FONTE_DAS_TAXAS;

/*
 * x) QUEM CONFIRMA, COMO A CONFIRMAÇÃO AUTOMÁTICA — d28 (parte do Site).
 *
 * O email «Foi contratado» dizia ao parceiro «sem fotografias, é um colega da
 * CLYON que confirma com ele — e sem essa confirmação a CLYON não lhe pode
 * entregar o valor». Desde 30-10-2026 o prazo corre para todos: o trabalho
 * fecha sozinho ao fim de DIAS_ATE_LIBERTAR_SOZINHO dias. A frase é a de
 * trabalho.ts (quemConfirmaAntesDeMarcar), no email, no painel e na app.
 */
const CONFIRMACAO_ANTIGA: RegExp[] = [
  /é um colega da CLYON que confirma/iu,
  /sem essa confirmação a CLYON não lhe pode entregar/iu,
];

/*
 * n) «PARCEIRO», NÃO «PROFISSIONAL», NO QUE O CLIENTE LÊ — 29-10-2026 (dono).
 *
 * Um cliente leu no WhatsApp «um profissional verificado» e perguntou se uma
 * pessoa só chegava para levar tudo para a rua. Quem vai é uma empresa
 * parceira, com a sua equipa. Por isso, em tudo o que o cliente lê — páginas,
 * simulador, /pedido/<token>, /conta, emails, avisos, a Vitória, o catálogo
 * da app de cliente — é «parceiro» («parceiro verificado»; a explicar, «uma
 * empresa parceira, com a sua equipa»). O lado do profissional (o painel, a
 * app CLYON Pro, o link do pedido, a inscrição) e o backoffice continuam a
 * dizer «profissional».
 *
 * O adjectivo fica («recolha profissional», «transporte profissional»,
 * «profissionalismo»), e também o que fala COM o profissional («Sou
 * profissional», «Se é profissional», «conta de profissional»).
 */
const PROFISSIONAL_A_PESSOA = /(?<![\p{L}\d_/.#-])profission(al|ais)(?![\p{L}\d_/-])/giu;
const DITO_COMO_ADJECTIVO =
  /(?<!\p{L})(recolha|retirada|transporte|servi[çc]os?|apoio|resposta|domic[íi]lio|forma|[ée]|sou|conta de)\s+$/iu;
function profissionalAoCliente(texto: string): string | null {
  // Um valor sem espaços em minúsculas é um nome (papel, origem), não uma frase.
  if (!/\s/.test(texto) && !/^Profission/.test(texto)) return null;
  for (const m of texto.matchAll(PROFISSIONAL_A_PESSOA)) {
    const antes = texto.slice(Math.max(0, (m.index ?? 0) - 30), m.index ?? 0);
    if (!DITO_COMO_ADJECTIVO.test(antes)) return m[0];
  }
  return null;
}
/** Quem fala com o profissional: o painel, a app, o link do pedido dele, a inscrição. */
const DO_LADO_DO_PROFISSIONAL = (f: string) =>
  /^src\/app\/profissionais\/(?!\[slug\]\/)/.test(f) ||
  /^src\/app\/api\/(profissionais|negociacao)\//.test(f) ||
  /^src\/components\/portal\//.test(f) ||
  /^src\/app\/quero-ser-parceiro\//.test(f) ||
  // A adesão à CLYON Pro em passos (17-11-2026, d61).
  /^src\/app\/app-pro\//.test(f) ||
  /^app-pro\//.test(f) ||
  // A app de cliente entrou na regra a 31-10-2026 (d8): é do lado do cliente.
  new Set([
    "src/lib/email-profissional.ts",
    "src/lib/textos-dos-avisos-ao-profissional.ts",
    "src/lib/como-funciona-para-o-profissional.ts",
    "src/lib/profissional-auth.ts",
    "src/lib/bloqueio-do-profissional.ts",
    "src/lib/cobrar-divida-do-profissional.ts",
    "src/lib/candidaturas.ts",
    "src/lib/sessao-activa-do-profissional.ts",
    "src/lib/edicao-profissional.ts",
    "src/lib/email-repor-palavra-passe.ts",
    "src/lib/aviso-de-oferta-clyon.ts",
    "src/lib/responder-oferta-clyon.ts",
    "src/lib/avisos-do-terreno.ts",
    // O comprovativo do que a CLYON pagou ao profissional.
    "src/lib/comprovativo-pdf.ts",
    "src/lib/comprovativo-do-trabalho.ts",
    // A descrição que o modelo escreve PARA o profissional ler.
    "src/lib/descricao-pelo-modelo.ts",
    // O aviso antes de cotar e o email da aprovação são ao profissional (01-11-2026, regra q).
    "src/lib/avisos-antes-de-cotar.ts",
    "src/lib/email-aprovacao-profissional.ts",
    // O que o parceiro escolhido lê no painel e na app Pro: «Confirmo: faço por X/h + IVA», o prazo e os erros (11-11-2026, d6).
    "src/lib/escolhidos-sem-resposta-do-escolhido.ts",
    // O email ao profissional quando mudam o IBAN, o titular ou o MB WAY (12-11-2026, d1).
    "src/lib/email-dados-de-pagamento-do-profissional.ts",
    // Os nomes da carteira do profissional (painel e app Pro) — d10, 13-11-2026.
    "src/lib/rotulos-da-carteira.ts",
    // As respostas da Vitória aos profissionais no WhatsApp (d21, 13-11-2026).
    "src/lib/vitoria-aos-profissionais.ts",
    // O aviso a todos os profissionais do modelo de 15-11: o email, o WhatsApp e a página «Saber mais» (d11, 15-11-2026).
    "src/lib/aviso-aos-profissionais.ts",
    "src/lib/aviso-aos-profissionais-na-base.ts",
  ]).has(f);
/*
 * Entre a equipa: a base, as contas, as notas e as instruções que só a equipa
 * ou um modelo lêem. Os dois do WhatsApp (assistente-automatico e
 * whatsapp-negociacao) falam com o cliente E deixam notas à equipa; as frases
 * ao cliente dizem «parceiro» desde 29-10-2026, as notas continuam como estão.
 * O whatsapp-compreensao pede ao modelo um campo JSON chamado "profissional"
 * e cita as palavras de um cliente.
 */
const ENTRE_A_EQUIPA = new Set([
  "src/lib/db.ts",
  "src/lib/conta-do-pagamento.ts",
  "src/lib/dinheiro-do-trabalho.ts",
  "src/lib/historico-do-pedido.ts",
  "src/lib/distribuir-pedido.ts",
  // O «Enviar aos profissionais» da Mesa (d87, 22-11-2026): era a rota do backoffice, e o envio automático usa-o — histórico «created» e erros da Mesa.
  "src/lib/enviar-aos-profissionais.ts",
  "src/lib/oferta-clyon.ts",
  "src/lib/pagamento-declarado.ts",
  "src/lib/cancelamento.ts",
  "src/lib/arquivar-sem-resposta.ts",
  "src/lib/assistente-categorias.ts",
  "src/lib/calendar-helpers.ts",
  "src/lib/assistente-automatico.ts",
  "src/lib/whatsapp-negociacao.ts",
  "src/lib/whatsapp-compreensao.ts",
  "src/lib/abater-dividas-no-saldo.ts",
  // A dívida do profissional à CLYON e o acerto de 01-11-2026: histórico da equipa
  // («created», que o cliente não vê — historico-para-o-cliente.ts) e registo.
  "src/lib/pagamento-da-divida.ts",
  "src/lib/quitacao-na-base.ts",
  // O IVA e a taxa da dívida marcados um a um (11-11-2026): Pagamentos › A receber dos profissionais, e o histórico da equipa.
  "src/lib/cobrancas-ao-profissional.ts",
  "src/lib/cobrancas-na-base.ts",
  // A folha final de uma mudança pela equipa (d38 v2): o histórico «valor_corrigido», que o cliente não vê.
  "src/lib/folha-final.ts",
  "src/lib/folha-final-no-servidor.ts",
  "src/lib/marcas-da-divida-na-base.ts",
  // Os escolhidos sem resposta (11-11-2026, d6): o selo e a linha da Mesa, os botões da equipa, o histórico e o aviso à equipa.
  "src/lib/escolhidos-sem-resposta-na-mesa.ts",
  "src/lib/assistente-interruptores.ts",
  // O interruptor e o registo da Vitória aos profissionais (d21, 13-11-2026).
  "src/lib/vitoria-aos-profissionais-na-base.ts",
  "src/lib/assistentes.ts",
  "src/lib/avisos-do-backoffice.ts",
  "src/lib/cores-dos-profissionais.ts",
  "src/lib/filtros-dos-pagamentos.ts",
  "src/lib/financas.ts",
  "src/lib/financas-na-base.ts",
  "src/lib/google-sheets.ts",
  "src/lib/frases-que-nao-saem.ts",
  "src/lib/livro-da-carteira.ts",
  "src/lib/mesa-das-conversas.ts",
  "src/lib/papel-do-painel.ts",
  "src/lib/rotinas.ts",
  "src/lib/texto-da-mesa.ts",
  "src/lib/trabalhos-para-gerir.ts",
  // As frases dos Pagamentos e da correcção de um pagamento registado (04-11-2026, d9): só a equipa as lê.
  "src/lib/a-quem-foi-o-dinheiro.ts",
  "src/lib/corrigir-pagamento-registado.ts",
  // O acordo final abaixo do pago ao profissional (d78, 20-11-2026): Pagamentos e histórico da equipa.
  "src/lib/acordo-final.ts",
  "src/lib/acordo-final-na-base.ts",
  // O cliente paga à CLYON (d82, 21-11-2026): Pagamentos, Mesa e histórico da equipa.
  "src/lib/cliente-paga-a-clyon.ts",
  "src/lib/cliente-paga-a-clyon-na-base.ts",
  "src/components/admin/ClientePagaAClyon.tsx",
  // De onde veio cada pagamento e o comprovativo (d66, 18-11-2026): Pagamentos, Mesa e Finanças — só a equipa.
  "src/lib/origem-do-pagamento.ts",
  "src/lib/rasto-do-pagamento-na-base.ts",
  // Os testemunhos são as palavras dos clientes, e ficam como estão (como na regra c).
  "src/lib/reviews-data.ts",
  "src/app/plataforma/PainelDeTestes.tsx",
  "src/app/api/simulador/pedido/route.ts",
]);
const O_CLIENTE_LE = (f: string) => !DO_BACKOFFICE(f) && !DO_LADO_DO_PROFISSIONAL(f) && !ENTRE_A_EQUIPA.has(f);

/*
 * q) «VERIFICADO» SÓ JUNTO DE UM PARCEIRO COM AS TRÊS CONFIRMAÇÕES — 01-11-2026
 * (dono: «Selo só nos que tiverem os 3»).
 *
 * Os Termos (§10) dizem que «verificado» quer dizer NIF, identidade e contacto
 * confirmados. O site dizia «parceiros verificados» de toda a gente. Agora, no
 * que o cliente lê, a palavra só aparece nos sítios que a mostram debaixo do
 * campo `verificado` de um parceiro (as três confirmações, `SQL_DO_VERIFICADO`
 * em parceiro-verificado.ts): o selo nas propostas e na app, a linha do perfil
 * público, a frase de quem faz o trabalho. Nos Termos, a definição. A guia de
 * transporte verificada é outra coisa e fica.
 */
const VERIFICADO = /(?<!\p{L})verificad[oa]s?(?!\p{L})/iu;
// A guia de resíduos é a mesma guia de transporte (04-11-2026, d10.1: «ainda não tem a guia de resíduos verificada»).
const DA_GUIA = /guia(\s+de\s+(transporte|res[ií]duos))?\s+verificada|registo\s+verificado/giu;
const ONDE_O_SELO_VIVE = new Set([
  "src/lib/parceiro-verificado.ts",
  "src/app/termos/page.tsx",
  // `{p.verificado && …}`: só aparece com as três.
  "src/app/profissionais/[slug]/page.tsx",
  // d39: o valor único só vai a quem o «Escolher por mim» deixa escolher — os verificados (`escolherPorMim`).
  "src/lib/valor-unico-ao-cliente.ts",
  // d54: a lembrança das propostas só diz «verificados» quando todos os que propuseram o são (`l.verificados`).
  "src/lib/propostas-sem-resposta.ts",
  // d123: a mensagem variada das propostas só diz «verificado(s)» quando todos os parceiros dela o são (`p.verificado`).
  "src/lib/propostas-curtas.ts",
  "app-cliente/src/componentes/Proposta.tsx",
  "app-cliente/src/lib/pedidos.ts",
]);
function verificadoAoCliente(texto: string): string | null {
  const m = VERIFICADO.exec(texto.replace(DA_GUIA, ""));
  return m ? m[0] : null;
}

/*
 * p) O SEM IVA NUNCA SOZINHO — 31-10-2026 (ordem do CEO, pela regra do dono de
 * 03 e 14-10-2026: os preços de referência ficam sem IVA, mas nunca sozinhos).
 *
 * O artigo do sofá dizia «Uma recolha com várias peças fica em ‹›, também sem
 * IVA», e /precos/esvaziamento-de-casas «Pouca coisa 120 – 180 €, … (sem
 * IVA)»: um valor com «sem IVA» e mais nada. Numa frase onde um valor se diz
 * «sem IVA», vai também o com IVA — o número («+ IVA (147,60 € com IVA)») ou a
 * nota do dono, `SEM_IVA_NA_FRASE` («sem IVA (na proposta, o preço já vem com
 * IVA incluído)»).
 *
 * Fica de fora o que não é preço de referência: as instruções aos modelos (o
 * orçamentista, as lições da Vitória) e as contas de um pedido já negociado,
 * que seguem `precoDoCliente` — e, nas negociações de antes de 02-10-2026, o
 * cliente pagava mesmo o valor sem IVA.
 */
const SEM_IVA_DITO = /(?<!\p{L})(sem|s\/) ?IVA(?!\p{L})/giu;
const COM_IVA_DITO = /(?<!\p{L})(com|c\/) ?IVA(?!\p{L})|\bIVA inclu[íi]do/iu;
/** «40 €», «€ 40», «‹› €» — um valor na frase (‹› é como este leitor vê uma interpolação). */
const UM_VALOR = /\d\s?€|€\s?\d|‹›\s?€/;
/**
 * …ou o «sem IVA» colado a uma interpolação: «fica em ‹›, também sem IVA», «custa
 * ‹›, sem IVA» — as etiquetas das fontes («40 – 120 €») chegam aqui como ‹›.
 * Um ‹› longe dele é outra coisa (um botão, um nome), e não conta.
 */
const COLADO_A_UM_VALOR = /‹›\s?€?\s*[,(]?\s*(também\s+)?$/u;
/** As instruções a um modelo: «MUDANÇA — À HORA (tabela CLYON, valores sem IVA…». */
const PARA_UM_MODELO = /^[A-ZÀ-Ú][A-ZÀ-Ú0-9 —–/-]{7,}[(:]/u;
const AO_MODELO = new Set([
  "src/lib/pricing-helper.ts",
  "src/lib/prompt-do-orcamento.ts",
  "src/lib/o-que-o-site-sabe.ts",
]);
/** As contas de um pedido: o cliente vê o que vai pagar, com IVA, e o sem IVA ao lado (ou o regime antigo). */
const CONTAS_DE_UM_PEDIDO = (f: string) =>
  /^src\/app\/(conta|pedido)\//.test(f) ||
  /^src\/app\/api\//.test(f) ||
  /^src\/lib\/(email-[\w-]+|pedido-para-a-app|pedidos-do-cliente|iva-incluido|conta-em-palavras|mensagem-das-propostas|whatsapp-negociacao)\.ts$/.test(f) ||
  f === "src/components/ContaDoPagamento.tsx";
const SEM_IVA_SE_APLICA = (f: string) => O_CLIENTE_LE(f) && !AO_MODELO.has(f) && !CONTAS_DE_UM_PEDIDO(f);

/** A frase onde um «sem IVA» fala de um valor sem o com IVA, ou `null`. */
function semIvaSozinho(texto: string): string | null {
  if (PARA_UM_MODELO.test(texto)) return null;
  for (const m of texto.matchAll(SEM_IVA_DITO)) {
    const i = m.index ?? 0;
    const antes = texto.slice(0, i);
    const depois = texto.slice(i + m[0].length);
    const inicio = Math.max(-1, antes.length - 121, ...[". ", "! ", "? ", "; "].map((s) => antes.lastIndexOf(s)));
    const fim = depois.search(FIM_DE_FRASE);
    const frase = antes.slice(inicio + 1) + m[0] + (fim < 0 ? depois : depois.slice(0, fim)).slice(0, 120);
    const temValor = UM_VALOR.test(frase) || COLADO_A_UM_VALOR.test(antes);
    if (temValor && !COM_IVA_DITO.test(frase)) return frase.trim();
  }
  return null;
}

/** Os números da CLYON (o do atendimento e o da API do WhatsApp), escritos à mão. */
const TELEFONE = /(?<!\d)(\+?351[\s.-]?)?93[1][\s.-]?(632[\s.-]?622|493[\s.-]?991)(?!\d)/;

/**
 * d60) Os telefones da Câmara de Lisboa (800 910 211 e 218 170 552), escritos à
 * mão. Só vivem em telefones-da-camara-de-lisboa.ts.
 */
const TELEFONE_DA_CAMARA = /(?<!\d)(800[\s.-]?910[\s.-]?211|218[\s.-]?17[\s.-]?0?[\s.-]?5[\s.-]?52)(?!\d)/;
/** d60) O 218 não é gratuito: «gratuit…», «grátis» ou «free» ao lado dele. */
const GRATUITO_JUNTO_AO_218 =
  /(gratuit|gr[áa]tis|free)[^.;\n)]{0,40}(?<!\d)218[\s.-]?17[\s.-]?0?[\s.-]?5[\s.-]?52(?!\d)|(?<!\d)218[\s.-]?17[\s.-]?0?[\s.-]?5[\s.-]?52(?!\d)[^.;\n)]{0,40}(gratuit|gr[áa]tis|free)/i;

const IDS_DOS_SERVICOS = new Set(SERVICE_CATEGORIES.map((c) => c.id));

const LER_O_RELOGIO = new Set([
  "getHours",
  "getMinutes",
  "getSeconds",
  "getDate",
  "getDay",
  "getMonth",
  "getFullYear",
  "setHours",
  "setMinutes",
  "setSeconds",
  "setDate",
  "setMonth",
  "setFullYear",
]);
const DE_NUMERO = /style\s*:|currency|FractionDigits|useGrouping/;

/* ─── Ler os textos pela árvore ──────────────────────────────────────────── */

/** O valor das constantes que entram nos textos, para ler a frase como o cliente a lê. */
const CONHECIDAS: Record<string, string> = {
  "PRAZO_DE_RESPOSTA.porExtenso": PRAZO_DE_RESPOSTA.porExtenso,
  "PRAZO_DE_RESPOSTA.curto": PRAZO_DE_RESPOSTA.curto,
  "PRAZO_DE_RESPOSTA.frase": PRAZO_DE_RESPOSTA.frase,
  PROPOSTAS_EM_ATE,
  PROMESSA_DO_PRAZO,
  // As notas do IVA (regra p): lê-se a frase como o cliente a lê.
  SEM_IVA_NA_FRASE,
  NA_PROPOSTA_COM_IVA,
  "NOTA_DE_PRECO.curta": NOTA_DE_PRECO.curta,
  "NOTA_DE_PRECO.completa": NOTA_DE_PRECO.completa,
  NOTA_DOS_PRECOS,
};

interface Achado {
  ficheiro: string;
  linha: number;
  regra: Regra;
  texto: string;
}

/*
 * s) ONDE AS FRASES DO MODELO ANTIGO PODEM VIVER — d10, 13-11-2026. Numa
 * declaração (variável, propriedade, função) com «antig» no nome, ou dentro de
 * <RegrasAnteriores>. Os Termos e a Privacidade lêem-se desenhados (o
 * `termos-15-11.test.ts`), e os Trabalhos CLYON ficam no modelo antigo por
 * decisão (`TRABALHOS_CLYON_NO_MODELO_ANTIGO`).
 */
const NOME_DO_MODELO_ANTIGO = /antig/i;
const DESENHADOS_NOS_DOIS_LADOS = new Set(["src/app/termos/page.tsx", "src/app/privacidade/page.tsx"]);
/*
 * d54 (17-11-2026): o interruptor desligou-se e as mensagens do site escolhem
 * pela data (as frases antigas vivem em declarações com «ANTIGO» no nome). O
 * ecrã do Trabalho CLYON da app de cliente também já tem o modelo de 15-11
 * (d54, apps): a regra vale para todos.
 */
const A_REGRA_S_SE_APLICA = (f: string) =>
  (O_CLIENTE_LE(f) || DO_LADO_DO_PROFISSIONAL(f)) &&
  !DESENHADOS_NOS_DOIS_LADOS.has(f);
const ePorRegrasAnteriores = (n: ts.Node, sf: ts.SourceFile) =>
  (ts.isJsxElement(n) && n.openingElement.tagName.getText(sf) === "RegrasAnteriores") ||
  ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && n.tagName.getText(sf) === "RegrasAnteriores");
function doModeloAntigo(n: ts.Node, sf: ts.SourceFile): boolean {
  for (let p: ts.Node | undefined = n; p; p = p.parent) {
    if (ePorRegrasAnteriores(p, sf)) return true;
    if (
      (ts.isVariableDeclaration(p) ||
        ts.isPropertyAssignment(p) ||
        ts.isFunctionDeclaration(p) ||
        ts.isMethodDeclaration(p) ||
        ts.isPropertyDeclaration(p)) &&
      p.name &&
      NOME_DO_MODELO_ANTIGO.test(p.name.getText(sf))
    )
      return true;
  }
  return false;
}

function lerFicheiro(f: string): { textos: Array<{ linha: number; texto: string; antigo?: boolean }>; codigo: Achado[] } {
  const fonte = readFileSync(join(RAIZ, f), "utf8");
  const sf = ts.createSourceFile(f, fonte, ts.ScriptTarget.Latest, true, f.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const textos: Array<{ linha: number; texto: string; antigo?: boolean }> = [];
  const codigo: Achado[] = [];
  const linhaDe = (n: ts.Node) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1;
  const limpar = (s: string) => s.replace(/ /g, " ").replace(/\s+/g, " ").trim();

  const resolver = (e: ts.Expression | undefined): string => {
    if (!e) return "";
    const t = e.getText(sf);
    if (t in CONHECIDAS) return CONHECIDAS[t];
    if (ts.isStringLiteralLike(e)) return e.text;
    return "‹›";
  };

  const textoDoJsx = (n: ts.JsxElement | ts.JsxFragment): string =>
    n.children
      .map((c) => {
        if (ts.isJsxText(c)) return c.text;
        if (ts.isJsxExpression(c)) return resolver(c.expression);
        // s) o texto antigo dentro de <RegrasAnteriores> lê-se nele, não no pai.
        if (ePorRegrasAnteriores(c, sf)) return " ";
        if (ts.isJsxElement(c) || ts.isJsxFragment(c)) return textoDoJsx(c);
        return " ";
      })
      .join("");

  const visitar = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n) || ts.isLiteralTypeNode(n)) return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
      const pai = n.parent;
      const eNomeDePropriedade = pai && (ts.isPropertyAssignment(pai) || ts.isPropertySignature(pai)) && pai.name === n;
      if (!eNomeDePropriedade) textos.push({ linha: linhaDe(n), texto: limpar(n.text), antigo: doModeloAntigo(n, sf) });
    } else if (ts.isTemplateExpression(n)) {
      const t = n.head.text + n.templateSpans.map((s) => resolver(s.expression) + s.literal.text).join("");
      textos.push({ linha: linhaDe(n), texto: limpar(t), antigo: doModeloAntigo(n, sf) });
    } else if (ts.isJsxElement(n) || ts.isJsxFragment(n)) {
      textos.push({ linha: linhaDe(n), texto: limpar(textoDoJsx(n)), antigo: doModeloAntigo(n, sf) });
    }

    // f) um mapa { id do serviço: "Nome" } copiado à mão. Os de minúscula
    // («recolha de móveis» para meio de frase, a pesquisa de preços) dizem o
    // serviço noutra forma, de propósito, e não são o nome.
    if (ts.isObjectLiteralExpression(n) && f !== FONTE_DOS_SERVICOS) {
      const nomes = n.properties.filter(
        (p): p is ts.PropertyAssignment =>
          ts.isPropertyAssignment(p) &&
          IDS_DOS_SERVICOS.has(p.name.getText(sf).replace(/^["']|["']$/g, "")) &&
          ts.isStringLiteralLike(p.initializer) &&
          /^[A-ZÀ-Ú]/.test(p.initializer.text),
      );
      if (nomes.length >= 3) {
        codigo.push({ ficheiro: f, linha: linhaDe(n), regra: "f-servico", texto: `mapa de ${nomes.length} nomes de serviço` });
      }
    }

    // w) a taxa escrita como número
    if (ts.isNumericLiteral(n) && Number(n.text) === TAXA_COMO_NUMERO && A_REGRA_W_SE_APLICA(f)) {
      codigo.push({ ficheiro: f, linha: linhaDe(n), regra: "w-taxa-no-codigo", texto: n.getText(sf) });
    }

    // g) o relógio do processo
    if (ts.isCallExpression(n) && !NO_RELOGIO_DE_LISBOA.has(f)) {
      const callee = n.expression;
      const nome = ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : ts.isPropertyAccessExpression(callee) === false && callee.getText(sf) === "Intl.DateTimeFormat"
          ? "Intl.DateTimeFormat"
          : "";
      const args = n.arguments.map((a) => a.getText(sf)).join(", ");
      if (LER_O_RELOGIO.has(nome)) {
        codigo.push({ ficheiro: f, linha: linhaDe(n), regra: "g-hora", texto: `${nome}()` });
      } else if (
        (nome === "toLocaleDateString" || nome === "toLocaleTimeString") &&
        !/timeZone|Europe\/Lisbon/.test(args) &&
        !/\.\.\./.test(args)
      ) {
        codigo.push({ ficheiro: f, linha: linhaDe(n), regra: "g-hora", texto: `${nome}(${args})` });
      }
    }
    if (ts.isNewExpression(n) && n.expression.getText(sf) === "Intl.DateTimeFormat" && !NO_RELOGIO_DE_LISBOA.has(f)) {
      const args = (n.arguments ?? []).map((a) => a.getText(sf)).join(", ");
      if (!/timeZone|Europe\/Lisbon/.test(args) && !/\.\.\./.test(args) && !DE_NUMERO.test(args)) {
        codigo.push({ ficheiro: f, linha: linhaDe(n), regra: "g-hora", texto: `new Intl.DateTimeFormat(${args})` });
      }
    }

    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  return { textos, codigo };
}

function achadosDe(f: string): Achado[] {
  const { textos, codigo } = lerFicheiro(f);
  const out: Achado[] = [...codigo];
  const publico = !DO_BACKOFFICE(f);
  for (const { linha, texto, antigo } of textos) {
    if (!texto) continue;
    const marcar = (regra: Regra, m: RegExpExecArray | null) => {
      if (m) out.push({ ficheiro: f, linha, regra, texto: m[0] });
    };
    if (f === FONTE_DAS_FRASES_PROIBIDAS) continue;
    if (!NAO_FALAM.has(f)) for (const re of BRASIL) marcar("a-brasil", re.exec(texto));
    if (publico) {
      for (const re of VOZ) marcar("b-voz", re.exec(texto));
      for (const { re, negavel, foraDe } of PROMESSAS) {
        // O SQL é para a base (os comentários dentro dele também), não para quem lê.
        if (foraDe === f || E_SQL.test(texto)) continue;
        const m = re.exec(texto);
        if (m && !(negavel && NEGA.test(texto))) marcar("c-promessa", m);
      }
      for (const re of PRAZO) marcar("d-prazo", re.exec(texto));
    }
    if (f !== FONTE_DO_TELEFONE) marcar("e-telefone", TELEFONE.exec(texto));
    // d60) Os telefones da Câmara só pela constante; «gratuita» nunca ao lado do 218 (nem na fonte).
    if (f !== FONTE_DOS_TELEFONES_DA_CAMARA) marcar("d60-camara", TELEFONE_DA_CAMARA.exec(texto));
    marcar("d60-camara", GRATUITO_JUNTO_AO_218.exec(texto));
    if (f !== FONTE_DAS_AVALIACOES) for (const re of AVALIACOES_A_MAO) marcar("j-avaliacoes", re.exec(texto));
    if (/\s/.test(texto) && !E_SQL.test(texto)) {
      if (!DOS_ASSISTENTES.has(f) && !NAO_E_A_TAXA.test(texto)) marcar("h-taxa", TAXA_COM_OUTRO_NOME.exec(texto));
      marcar("i-grafia", GRAFIA_ANTIGA.exec(texto));
      const taxa = taxaAMao(texto);
      if (taxa) out.push({ ficheiro: f, linha, regra: "k-taxa-a-mao", texto: taxa });
    }
    if (FALA_DE_PRECOS(f)) {
      for (const m of texto.matchAll(EUROS_A_MAO)) out.push({ ficheiro: f, linha, regra: "l-euros-a-mao", texto: m[0] });
    }
    if (!NAO_FALAM.has(f)) for (const re of MAL_ESCRITAS) marcar("m-mal-escrito", re.exec(texto));
    // r) O SQL fica de fora.
    if (A_REGRA_R_SE_APLICA(f) && !E_SQL.test(texto)) for (const re of PRECOS_DA_D7) marcar("r-pecas-e-entulho", re.exec(texto));
    // t) O SQL fica de fora.
    if (A_REGRA_T_SE_APLICA(f) && !E_SQL.test(texto)) for (const re of GRELHA_ANTIGA) marcar("t-grelha-antiga", re.exec(texto));
    // d60) Fora das fontes dos preços; o SQL fica de fora.
    if (A_REGRA_R_SE_APLICA(f) && !E_SQL.test(texto)) for (const re of PRECOS_ANTES_DA_D60) marcar("d60-precos-antigos", re.exec(texto));
    // u) Fora do backoffice; o SQL, os registos e a página da história ficam de fora.
    if (publico && !A_HISTORIA.has(f) && !E_SQL.test(texto) && !texto.startsWith("[")) marcar("u-site", PELO_SITE.exec(texto));
    // v) O SQL fica de fora.
    if (A_REGRA_V_SE_APLICA(f) && !E_SQL.test(texto)) for (const re of DISTANCIA_A_MAO) marcar("v-distancia-a-mao", re.exec(texto));
    // s) O SQL e os registos ficam de fora; as frases antigas só onde o nome o diz.
    if (A_REGRA_S_SE_APLICA(f) && !antigo && !E_SQL.test(texto) && !texto.startsWith("[")) {
      const s = falaDoModeloAntigo(texto, O_CLIENTE_LE(f) ? "cliente" : "todos");
      if (s) out.push({ ficheiro: f, linha, regra: "s-modelo-antigo", texto: s });
    }
    // x) Em todo o lado: é a frase antiga, não um tema.
    for (const re of CONFIRMACAO_ANTIGA) marcar("x-confirmacao", re.exec(texto));
    // z) d39: «o parceiro escolhido» no que o cliente lê.
    if (O_CLIENTE_LE(f) && !ONDE_A_VERSAO_ANTERIOR_VIVE.has(f) && !E_SQL.test(texto)) marcar("z-parceiro-escolhido", PARCEIRO_QUE_ESCOLHER.exec(texto));
    // d4) «passa(m) à CLYON» sem «IVA», fora do backoffice e dos Termos; o SQL e os registos ficam de fora.
    if (!DO_BACKOFFICE(f) && !ONDE_OS_TERMOS_VIVEM.has(f) && !O_AVISO_DO_MODELO_DE_15_12.has(f) && !E_SQL.test(texto) && !texto.startsWith("[")) {
      const p = passaAClyonSemIva(texto);
      if (p) out.push({ ficheiro: f, linha, regra: "d4-passa-sem-iva", texto: p });
    }
    // d8) a grafia do Acordo no texto (uma frase, não um nome); o SQL e os registos ficam de fora.
    if (A_REGRA_D8_SE_APLICA(f) && /\s/.test(texto) && !E_SQL.test(texto) && !E_DDL.test(texto) && !texto.startsWith("[")) {
      const g = grafiaAnteriorAoAcordo(texto);
      if (g) out.push({ ficheiro: f, linha, regra: "d8-acordo", texto: g });
    }
    // d6) «como valor em atraso» ao fechar, fora do backoffice e dos Termos.
    if (!DO_BACKOFFICE(f) && !ONDE_OS_TERMOS_VIVEM.has(f) && !E_SQL.test(texto) && !texto.startsWith("[")) {
      const c = comoValorEmAtraso(texto);
      if (c) out.push({ ficheiro: f, linha, regra: "d6-valor-a-passar", texto: c });
    }
    // n) Os registos («[distribuir] …») e o SQL não são para o cliente ler.
    if (O_CLIENTE_LE(f) && !E_SQL.test(texto) && !texto.startsWith("[")) {
      const p = profissionalAoCliente(texto);
      if (p) out.push({ ficheiro: f, linha, regra: "n-parceiro", texto: p });
    }
    // q) O SQL e os registos ficam de fora, e os sítios que vivem debaixo do campo.
    if (O_CLIENTE_LE(f) && !ONDE_O_SELO_VIVE.has(f) && !E_SQL.test(texto) && !texto.startsWith("[")) {
      const v = verificadoAoCliente(texto);
      if (v) out.push({ ficheiro: f, linha, regra: "q-verificado", texto: v });
    }
    // p) O SQL e os registos também ficam de fora.
    if (SEM_IVA_SE_APLICA(f) && !E_SQL.test(texto) && !texto.startsWith("[")) {
      const s = semIvaSozinho(texto);
      if (s) out.push({ ficheiro: f, linha, regra: "p-sem-iva-sozinho", texto: s });
    }
  }
  // O mesmo achado visto duas vezes (a string e o JSX à volta dela) conta uma.
  const vistos = new Set<string>();
  return out.filter((a) => {
    const k = `${a.ficheiro}|${a.regra}|${a.texto.toLowerCase()}`;
    if (vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}

const ACHADOS = FONTES.flatMap(achadosDe);
const chave = (f: string, r: string) => `${f} · ${r}`;
const EXCEPTUADOS = new Set(EXCEPCOES.map((e) => chave(e.ficheiro, e.regra)));

describe("a orquestra: o site inteiro fala a mesma língua", () => {
  it("lê o que tem de ler", () => {
    expect(FONTES.length).toBeGreaterThan(500);
    expect(FONTES).toContain("src/app/page.tsx");
    expect(FONTES).toContain("src/lib/email-pedido.ts");
    expect(FONTES.some((f) => f.startsWith("app-pro/src/"))).toBe(true);
    // Os comentários não entram: este ficheiro fala de «você» e de «em 6h» nos comentários.
    expect(achadosDe("src/lib/promessas-publicas.ts").filter((a) => a.regra === "d-prazo")).toEqual([]);
  });

  it("a regra l lê o orçamentista e a Vitória, e deixa as fontes dos preços em paz", () => {
    const lidos = FONTES.filter(FALA_DE_PRECOS);
    for (const f of [
      "src/lib/prompt-do-orcamento.ts",
      "src/lib/voz-da-vitoria.ts",
      "src/lib/o-que-o-site-sabe.ts",
      "src/lib/perguntas-frequentes-da-vitoria.ts",
      "src/lib/whatsapp-recolha.ts",
      "src/lib/leitura-das-conversas.ts",
      "src/lib/traduzir-para-o-cliente.ts",
      "src/app/api/cron/assistente/route.ts",
    ])
      expect(lidos, f).toContain(f);
    expect(lidos.length).toBeGreaterThan(20);
    for (const f of FONTES_DE_PRECOS) {
      expect(FONTES, f).toContain(f);
      expect(lidos, f).not.toContain(f);
    }
  });

  it("cada regra apanha o que deve (prova com frases de exemplo)", () => {
    const tem = (lista: RegExp[], s: string) => lista.some((re) => re.test(s));
    expect(tem(BRASIL, "Você recebe no celular")).toBe(true);
    expect(tem(BRASIL, "Estamos verificando o seu pedido")).toBe(true);
    expect(tem(BRASIL, "Estamos a verificar o seu pedido")).toBe(false);
    expect(tem(BRASIL, "Está quando quiser")).toBe(false);
    expect(tem(BRASIL, "toda a gente")).toBe(false);
    expect(tem(VOZ, "A nossa equipa vai buscar")).toBe(true);
    expect(tem(VOZ, "Profissionais verificados na CLYON")).toBe(false);
    expect(tem(PRAZO, "Receba propostas em 6 horas")).toBe(true);
    expect(tem(PRAZO, "Orçamento em 6h")).toBe(true);
    expect(tem(PRAZO, PROMESSA_DO_PRAZO)).toBe(false);
    expect(PROMESSA_DO_PRAZO).toBe(
      "Propostas em menos de 6 horas; o trabalho faz-se no dia que combinar com o parceiro.",
    );
    expect(tem(PRAZO, "Recolha em 24–48 h")).toBe(true);
    expect(tem(PRAZO, "Fazemos em 24 a 48 horas")).toBe(true);
    expect(tem(PRAZO, "Recolha em 24h")).toBe(true);
    expect(tem(PRAZO, "A data do trabalho combina-se depois com o profissional")).toBe(true);
    expect(tem(PRAZO, "o levantamento é tratado em menos de 24 horas")).toBe(false);
    const promete = (s: string) => PROMESSAS.some(({ re, negavel }) => re.test(s) && !(negavel && NEGA.test(s)));
    expect(promete("Recolha no próprio dia")).toBe(true);
    expect(promete("Recolhemos no mesmo dia em Lisboa.")).toBe(true);
    expect(promete("Recolhem no mesmo dia?")).toBe(false);
    expect(promete("A CLYON fornece contentor para o entulho.")).toBe(true);
    expect(promete("A CLYON fornece contentor para entulho em Lisboa?")).toBe(false);
    expect(promete("A CLYON não fornece contentores.")).toBe(false);
    expect(promete("Cabem num big bag, quase 1 m³")).toBe(false);
    expect(tem(VOZ, "Que dados recolhemos")).toBe(false);
    expect(tem(VOZ, "Recolhemos os seus móveis")).toBe(true);
    expect(TELEFONE.test("ligue 931 632 622")).toBe(true);
    expect(TELEFONE.test("wa.me/351931632622")).toBe(true);
    expect(TELEFONE.test("912 345 678")).toBe(false);
    expect(tem(AVALIACOES_A_MAO, "46 avaliações no Google")).toBe(true);
    expect(tem(AVALIACOES_A_MAO, "165 avaliações")).toBe(true);
    expect(tem(AVALIACOES_A_MAO, "5,0 em 119 na Fixando")).toBe(true);
    expect(tem(AVALIACOES_A_MAO, "Nota 4,9 no Google")).toBe(true);
    expect(tem(AVALIACOES_A_MAO, "158 trabalhos contratados")).toBe(true);
    expect(tem(AVALIACOES_A_MAO, "‹› avaliações no Google (outubro de 2026)")).toBe(false);
    expect(tem(AVALIACOES_A_MAO, "Ainda sem avaliações na CLYON")).toBe(false);
    // Da Fixando, nenhum número — nem lido de uma constante (28-10-2026).
    expect(tem(AVALIACOES_A_MAO, "‹› em ‹› avaliações na Fixando (‹›)")).toBe(true);
    expect(tem(AVALIACOES_A_MAO, "‹› trabalhos contratados pela Fixando (‹›)")).toBe(true);
    expect(tem(AVALIACOES_A_MAO, "‹› ★ na Fixando")).toBe(true);
    expect(tem(AVALIACOES_A_MAO, "Fixando: ‹› avaliações")).toBe(true);
    expect(tem(AVALIACOES_A_MAO, "Os primeiros clientes chegaram pela Fixando; hoje há ‹›.")).toBe(false);
    expect(tem(AVALIACOES_A_MAO, "Os primeiros chegaram pela Fixando. Mas cada orçamento custava.")).toBe(false);
  });

  it("as regras da d8 apanham o que devem: o «você» com acento, a taxa, os euros e as frases mal escritas", () => {
    const tem = (lista: RegExp[], s: string) => lista.some((re) => re.test(s));
    // a) com o acento — antes só «voce» e «onibus», sem ele, eram apanhados.
    expect(tem(BRASIL, "Quem faz é você;")).toBe(true);
    expect(tem(BRASIL, "Obrigado a você.")).toBe(true);
    expect(tem(BRASIL, "Você recebe")).toBe(true);
    expect(tem(BRASIL, "vocês")).toBe(true);
    expect(tem(BRASIL, "Apanhe o ônibus")).toBe(true);
    expect(tem(BRASIL, "voce")).toBe(true);
    expect(tem(BRASIL, "O trabalho é seu; a CLYON fala com o cliente.")).toBe(false);
    expect(tem(BRASIL, "um dos lados desistiu")).toBe(false);

    // k) a percentagem da taxa
    expect(taxaAMao("Nas negociações, a CLYON fica com 11 % do valor do trabalho, sem IVA")).toBe("11 %");
    expect(taxaAMao("Escolha a taxa: 4 % ou 8 %.")).toBe("4 %");
    expect(taxaAMao("Taxa da plataforma ‹› Pelo valor sem IVA: abaixo de 100 € → 4 % · de 100 € para cima → 8 %")).toBe("4 %");
    expect(taxaAMao("com a comissão de 6,5% descontada")).toBe("6,5%");
    expect(taxaAMao("Nas negociações, a CLYON fica com ‹› do valor do trabalho, sem IVA")).toBeNull();
    expect(taxaAMao("Com fatura (taxa + IVA 23%)")).toBeNull();
    expect(taxaAMao("liquida IVA à taxa de 23 %")).toBeNull();
    expect(taxaAMao("A taxa d‹› tem de estar entre 0 % e ‹› %.")).toBeNull();
    expect(taxaAMao("Para múltiplos itens: desconto de eficiência (~60% do custo).")).toBeNull();
    expect(taxaAMao('<td style="width:40%;">Serviço</td> … Já inclui a taxa da plataforma.')).toBeNull();
    expect(taxaAMao("max-w-[85%] rounded-2xl — a taxa")).toBeNull();
    // A taxa noutra frase não conta: o 23 % do IVA fica.
    expect(taxaAMao("E é ela que liquida os 23 %. Em dinheiro, entrega-o com a taxa da plataforma.")).toBeNull();

    // l) os euros à mão
    const euros = (s: string) => [...s.matchAll(EUROS_A_MAO)].map((m) => m[0]);
    expect(euros("Mínimo por item: ~48,78 € s/IVA (60 € c/IVA).")).toEqual(["48,78 €", "60 €"]);
    expect(euros("Lisboa → 250 € s/IVA; Seixal → 220€ s/IVA")).toEqual(["250 €", "220€"]);
    expect(euros("custo_deslocação = distanceKm × 2 €")).toEqual(["2 €"]);
    expect(euros("acima de 1 234,56 € ou 1500 euros, ou € 30")).toEqual(["1 234,56 €", "1500 euros", "€ 30"]);
    expect(euros("Mínimo por item: ‹› s/IVA (‹› c/IVA); ‹› € por hora, custo €/h")).toEqual([]);
    expect(euros("× 1.23, 23 %, 50 km, #316")).toEqual([]);

    // m) as frases mal escritas
    expect(tem(MAL_ESCRITAS, "Valores fala sempre com a CLYON, nunca directamente com o cliente.")).toBe(true);
    expect(tem(MAL_ESCRITAS, "Sobre valores, fale sempre com a CLYON.")).toBe(false);
  });

  it("a regra n apanha «profissional» dito ao cliente, e deixa o adjectivo e o lado do profissional (29-10-2026)", () => {
    expect(profissionalAoCliente("Um profissional verificado vai buscar.")).toBe("profissional");
    expect(profissionalAoCliente("Profissionais verificados fazem o trabalho")).toBe("Profissionais");
    expect(profissionalAoCliente("recebe propostas de profissionais da sua zona")).toBe("profissionais");
    expect(profissionalAoCliente("Contratar este profissional")).toBe("profissional");
    expect(profissionalAoCliente("Profissional")).toBe("Profissional");
    expect(profissionalAoCliente("Parceiros verificados fazem o trabalho; a CLYON organiza.")).toBeNull();
    expect(profissionalAoCliente("uma empresa parceira, com a sua equipa")).toBeNull();
    expect(profissionalAoCliente("A recolha profissional evita acumulação")).toBeNull();
    expect(profissionalAoCliente("com transporte profissional e destino licenciado")).toBeNull();
    expect(profissionalAoCliente("Rapidez, profissionalismo e preço justo")).toBeNull();
    expect(profissionalAoCliente("Sou profissional")).toBeNull();
    expect(profissionalAoCliente("10. Se é profissional")).toBeNull();
    expect(profissionalAoCliente("Apagar a conta de profissional")).toBeNull();
    expect(profissionalAoCliente("profissional")).toBeNull();
    expect(profissionalAoCliente("/profissionais/entrar e /quero-ser-parceiro")).toBeNull();
    // O lado do profissional e a equipa continuam a dizer «profissional».
    expect(O_CLIENTE_LE("src/app/profissionais/painel/Trabalhos.tsx")).toBe(false);
    expect(O_CLIENTE_LE("app-pro/src/ecras/Inicio.tsx")).toBe(false);
    expect(O_CLIENTE_LE("src/components/admin/TrabalhoClyon.tsx")).toBe(false);
    expect(O_CLIENTE_LE("src/lib/email-profissional.ts")).toBe(false);
    // O perfil público do profissional, o simulador, a conta e a Vitória são do cliente.
    expect(O_CLIENTE_LE("src/app/profissionais/[slug]/page.tsx")).toBe(true);
    expect(O_CLIENTE_LE("src/app/simulador/SimulatorThreePhaseForm.tsx")).toBe(true);
    expect(O_CLIENTE_LE("src/app/pedido/[token]/PropostasRecebidas.tsx")).toBe(true);
    expect(O_CLIENTE_LE("src/lib/voz-da-vitoria.ts")).toBe(true);
    expect(O_CLIENTE_LE("src/lib/frase-unica.ts")).toBe(true);
    expect(FONTES.filter(O_CLIENTE_LE).length).toBeGreaterThan(300);
  });

  it("a regra z apanha «o parceiro que escolher» e deixa «o parceiro escolhido» (d39, 15-11-2026)", () => {
    expect(parceiroQueEscolher("Quem faz o trabalho é o parceiro que escolher.")).toBe("o parceiro que escolher");
    expect(parceiroQueEscolher("O parceiro que escolher chega e carrega.")).toBe("O parceiro que escolher");
    expect(parceiroQueEscolher("Quem vai a sua casa é o parceiro independente que escolher;")).toBe("o parceiro independente que escolher");
    expect(parceiroQueEscolher("Quem faz o trabalho é o parceiro escolhido.")).toBeNull();
    expect(parceiroQueEscolher("o pedido segue para os que escolher")).toBeNull();
  });

  it("a regra d4 apanha «passa(m) à CLYON» sem o IVA, e deixa a frase única (d4, 18-11-2026)", () => {
    expect(passaAClyonSemIva("Fica consigo; a taxa da plataforma passa-a à CLYON")).toBe("passa-a à CLYON");
    // d32: com o «sem IVA» agarrado à taxa, a frase da fatura única passa.
    expect(passaAClyonSemIva("A taxa da plataforma, sem IVA, passa-a à CLYON na sua carteira, em «Pagar».")).toBeNull();
    expect(passaAClyonSemIva("O profissional passa a taxa da plataforma à CLYON.")).toBe("passa a taxa da plataforma à CLYON");
    expect(passaAClyonSemIva("Fica consigo o valor. As taxas passam à CLYON.")).toBe("passam à CLYON");
    expect(passaAClyonSemIva(FICA_CONSIGO_E_PASSA_A_CLYON)).toBeNull();
    expect(passaAClyonSemIva("Fica consigo X; passa à CLYON Y (a taxa e o IVA dela).")).toBeNull();
    expect(passaAClyonSemIva("Veja na carteira a taxa da plataforma a passar à CLYON.")).toBeNull();
    expect(passaAClyonSemIva("Passa à CLYON")).toBeNull();
    expect(passaAClyonSemIva("fica consigo; a taxa da plataforma passa-a à CLYON · o valor é sem IVA")).toBe("passa-a à CLYON");
    expect(passaAClyonSemIva("passa a «Por receber» quando o cliente pagar à CLYON")).toBeNull();
  });

  it("a regra d8 apanha a grafia de antes do Acordo e os anglicismos, e deixa a nova e os nomes (d8, 19-11-2026)", () => {
    expect(grafiaAnteriorAoAcordo("Indique a morada exacta")).toBe("exacta");
    expect(grafiaAnteriorAoAcordo("Palavra-passe actual")).toBe("actual");
    expect(grafiaAnteriorAoAcordo("o raio de acção")).toBe("acção");
    expect(grafiaAnteriorAoAcordo("Actualizar a lista")).toBe("Actualizar");
    expect(grafiaAnteriorAoAcordo("a sua actividade")).toBe("actividade");
    expect(grafiaAnteriorAoAcordo("na acepção de")).toBe("acepção");
    expect(grafiaAnteriorAoAcordo("a electricidade da casa")).toBe("electricidade");
    expect(grafiaAnteriorAoAcordo("a conta fica em stand-by")).toBe("stand-by");
    expect(grafiaAnteriorAoAcordo("Abra o link do email")).toBe("link");
    expect(grafiaAnteriorAoAcordo("Saiu do seu feed")).toBe("feed");
    for (const bom of [
      "Indique a morada exata", "Palavra-passe atual", "o raio de ação", "Atualizar a lista", "a sua atividade",
      "na aceção de", "a eletricidade da casa", "a conta fica suspensa", "Abra a ligação do email",
      "Saiu da sua lista de pedidos", "veja em /entrar/link", "o perfil está ativo",
    ])
      expect(grafiaAnteriorAoAcordo(bom)).toBeNull();
  });

  it("o cabeçalho do backoffice já não tem a data (d79: a barra única ficou no lugar dela); o formato do dia fica provado", () => {
    const t = readFileSync(join(RAIZ, "src/components/admin/LegacyAdminClient.tsx"), "utf8");
    expect(t).not.toContain("hojeLabel");
    const f = new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon", weekday: "long", day: "numeric", month: "long", year: "numeric" });
    expect(f.format(new Date("2026-11-19T12:00:00Z"))).toBe("quinta-feira, 19 de novembro de 2026");
  });

  it("a regra d6 apanha «como valor em atraso», e deixa «A passar à CLYON» e o atraso depois do prazo (d6, 19-11-2026)", () => {
    expect(comoValorEmAtraso("a taxa fica na sua carteira como valor em atraso, com a referência")).toBe("como valor em atraso");
    expect(comoValorEmAtraso("ficam em «A pagar à CLYON» Como valor em atraso.")).toBe("Como valor em atraso");
    expect(comoValorEmAtraso("aparecem em «A passar à CLYON» até ao dia do prazo; só ficam em atraso se o prazo passar")).toBeNull();
    expect(comoValorEmAtraso("Pagar o valor em atraso")).toBeNull();
  });

  it("a regra n lê os emails ao cliente, a FAQ e as descrições do Google (d2, 31-10-2026)", () => {
    // Os emails tiram-se da pasta, não de uma lista: um email novo ao cliente
    // entra na regra sozinho. Ficam de fora só os que vão para o profissional.
    const EMAILS_AO_CLIENTE = FONTES.filter(
      (f) => /^src\/lib\/email-[^/]+\.ts$/.test(f) && !/profissional|repor-palavra-passe/.test(f),
    );
    for (const f of ["src/lib/email-pedido.ts", "src/lib/email-status.ts", "src/lib/email-trabalho.ts", "src/lib/email-proposta.ts"]) {
      expect(EMAILS_AO_CLIENTE, f).toContain(f);
    }
    for (const f of EMAILS_AO_CLIENTE) expect(O_CLIENTE_LE(f), f).toBe(true);
    // A FAQ (o ecrã e as perguntas), e as páginas cuja descrição o Google mostra.
    for (const f of [
      "src/app/faq/page.tsx",
      "src/lib/perguntas-frequentes.ts",
      "src/app/layout.tsx",
      "src/app/page.tsx",
      "src/app/transporte-de-moveis/page.tsx",
    ]) {
      expect(FONTES, f).toContain(f);
      expect(O_CLIENTE_LE(f), f).toBe(true);
    }
    // A descrição é uma string como as outras: a regra lê-a.
    const textos = lerFicheiro("src/app/layout.tsx").textos.map((t) => t.texto);
    expect(textos.some((t) => /parceiros propõem/.test(t) && /Margem Sul/.test(t))).toBe(true);
    expect(profissionalAoCliente("Recolha de móveis em Lisboa com profissionais verificados.")).toBe("profissionais");
  });

  it("a regra q apanha «verificado» dito de todos, e deixa a guia e os sítios do selo (01-11-2026)", () => {
    expect(verificadoAoCliente("Propostas de parceiros verificados da sua zona.")).toBe("verificados");
    expect(verificadoAoCliente("Um parceiro verificado leva tudo.")).toBe("verificado");
    expect(verificadoAoCliente("Verificado")).toBe("Verificado");
    expect(verificadoAoCliente("guia verificada")).toBeNull();
    expect(verificadoAoCliente("Guia de transporte verificada pela CLYON")).toBeNull();
    // d10.1 (04-11-2026): a guia de resíduos é a mesma guia — e o parceiro não passa a «verificado» por ela.
    expect(verificadoAoCliente("Este parceiro ainda não tem a guia de resíduos verificada.")).toBeNull();
    expect(verificadoAoCliente("Parceiro verificado, com a guia de resíduos verificada")).toBe("verificado");
    expect(verificadoAoCliente("Parceiros aprovados")).toBeNull();
    expect(verificadoAoCliente("a verificação do pedido")).toBeNull();
    expect(ONDE_O_SELO_VIVE.has("src/app/pedido/[token]/PropostasRecebidas.tsx")).toBe(false);
    expect(readFileSync(join(RAIZ, "src/app/pedido/[token]/PropostasRecebidas.tsx"), "utf8")).toContain("{SELO_DO_VERIFICADO}");
    expect(readFileSync(join(RAIZ, "src/app/profissionais/[slug]/page.tsx"), "utf8")).toContain("{p.verificado && (");
    expect(readFileSync(join(RAIZ, "app-cliente/src/componentes/Proposta.tsx"), "utf8")).toContain("{p.verificado ? (");
  });

  it("a regra p apanha o sem IVA sozinho, e deixa o que leva o com IVA ou a nota (31-10-2026)", () => {
    // O que se viu no ar: o artigo do sofá e /precos/esvaziamento-de-casas.
    expect(semIvaSozinho("Uma recolha com várias peças fica em ‹›, também sem IVA. O preço certo vem nas propostas.")).toBe(
      "Uma recolha com várias peças fica em ‹›, também sem IVA",
    );
    expect(semIvaSozinho("Pouca coisa ‹› – ‹› €, volume médio ‹› – ‹› €, cheia ‹› – ‹› € (sem IVA)")).not.toBeNull();
    expect(semIvaSozinho("A montagem custa ‹›, sem IVA, e o valor exacto vem na proposta.")).not.toBeNull();
    expect(semIvaSozinho("T1 cerca de 150 €, T2 200 €, T3 250 €, sem IVA.")).not.toBeNull();
    // Com o com IVA ao lado, ou com a nota do dono na mesma frase, passa.
    expect(semIvaSozinho("Fica em 40 – 70 € + IVA (49,20 – 86,10 € com IVA).")).toBeNull();
    expect(semIvaSozinho(`Fica em ‹›, ${SEM_IVA_NA_FRASE}.`)).toBeNull();
    expect(semIvaSozinho("‹› com IVA (‹› sem IVA)")).toBeNull();
    // Sem valor na frase não é um preço sozinho: o regime antigo, a taxa, as notas.
    expect(semIvaSozinho("É o que paga se ele aceitar, sem IVA.")).toBeNull();
    expect(semIvaSozinho("A CLYON fica com ‹› do que o cliente paga sem IVA")).toBeNull();
    expect(semIvaSozinho(NOTA_DE_PRECO.curta)).toBeNull();
    // As instruções a um modelo não são para o cliente ler.
    expect(semIvaSozinho("MUDANÇA — À HORA (tabela CLYON, valores sem IVA, o que o cliente paga): ‹› €/hora")).toBeNull();
    // Lê as páginas, o blog e as tabelas; deixa as contas de um pedido e os modelos.
    for (const f of ["src/lib/blog-data.ts", "src/lib/quanto-custa.ts", "src/app/servicos/[slug]/page.tsx", "src/app/contactos/page.tsx"]) {
      expect(SEM_IVA_SE_APLICA(f), f).toBe(true);
    }
    for (const f of ["src/app/conta/components/OrderDetailModal.tsx", "src/lib/email-proposta.ts", "src/lib/pricing-helper.ts"]) {
      expect(SEM_IVA_SE_APLICA(f), f).toBe(false);
    }
  });

  it("a regra d60 apanha os preços de antes: a recolha mínima de 40 €, a hora a 50 €, o esvaziamento velho e os 50 km", () => {
    const tem = (s: string) => PRECOS_ANTES_DA_D60.some((re) => re.test(s));
    expect(tem("cada recolha tem um mínimo de 40 € + IVA")).toBe(true);
    expect(tem("recolha mínima 40 € + IVA (49,20 € com IVA)")).toBe(true);
    expect(tem("Equipa de 3 a 50 €/h + IVA")).toBe(true);
    expect(tem("na referência, 50,00 € + IVA por hora")).toBe(true);
    expect(tem("61,50 €/hora com IVA")).toBe(true);
    expect(tem("Apartamento T2: 320 – 420 €")).toBe(true);
    expect(tem("Moradia completa: desde 450 €")).toBe(true);
    expect(tem("Até 50 km a deslocação está incluída")).toBe(true);
    // O que se escreve agora: das fontes, interpolado; e o entulho dos 10 sacos (40–48 €) fica.
    expect(tem("recolha mínima ‹› € + IVA")).toBe(false);
    expect(tem("com o mínimo de 10 sacos, 40 – 48 € + IVA")).toBe(false);
    expect(tem("desde 42,50 €/h + IVA, equipa de 2")).toBe(false);
    expect(tem("peça grande 50 € sem IVA")).toBe(false);
    expect(tem("150 €/hora")).toBe(false);
    expect(ACHADOS.filter((a) => a.regra === "d60-precos-antigos")).toEqual([]);
  });

  it("a regra r apanha o preço de peça à mão, o «sem mínimo» e o «desde 120 €/m³» (d7, 04-11-2026)", () => {
    const tem = (s: string) => PRECOS_DA_D7.some((re) => re.test(s));
    // O que estava no site antes da d7.
    expect(tem("Sofá de 2 a 3 lugares: 40 – 70 €")).toBe(true);
    expect(tem("o sofá 40–70 € ao lado de grande 50 €")).toBe(true);
    expect(tem("Armário grande: 55 – 95 € + IVA")).toBe(true);
    expect(tem("Itens Grandes (sofá, armário…): 2 × 50 € = 100 €")).toBe(true);
    expect(tem("A recolha conta-se por peça, sem mínimo por pedido.")).toBe(true);
    expect(tem("De uma peça só a uma casa inteira. Não há mínimo de volume.")).toBe(true);
    expect(tem("A recolha de entulho é desde 120 €/m³, sem IVA")).toBe(true);
    expect(tem("Até 1 m³ (≈ 40 sacos) desde 120 €")).toBe(true);
    // O que se escreve agora: das fontes, interpolado.
    expect(tem("Sofá de 2 a 3 lugares: ‹›")).toBe(false);
    expect(tem("Um sofá conta como uma ‹›. A recolha conta-se ‹›.")).toBe(false);
    expect(tem("Itens Grandes (sofá, armário, frigorífico…): ‹› × ‹› € = ‹› €")).toBe(false);
    expect(tem("ENTULHO: mínimo fixo ‹› € s/IVA — sem mínimo de zona")).toBe(false);
    expect(tem("Garagem: desde 120 €")).toBe(false);
    expect(tem("1 m³ (≈ ‹› sacos, ou a granel): ‹›")).toBe(false);
    // As fontes dos preços são o sítio certo; as apps ficam com as Apps.
    expect(A_REGRA_R_SE_APLICA("src/lib/precos-publicos.ts")).toBe(false);
    expect(A_REGRA_R_SE_APLICA("src/lib/preco-de-referencia.ts")).toBe(true);
    expect(A_REGRA_R_SE_APLICA("app-cliente/src/componentes/Preco.tsx")).toBe(false);
  });

  it("a regra t apanha o mínimo por item antigo e os valores de Almada por zona; a regra b, o «Fazemos, sim» (d28, 10-11-2026)", () => {
    const tem = (s: string) => GRELHA_ANTIGA.some((re) => re.test(s));
    // O que o modelo lia antes da d28.
    expect(tem("Mínimo por item: 48,78 € s/IVA (~60 € c/IVA) por item individual.")).toBe(true);
    expect(tem("Preço real pela fórmula. Mínimo 48,78€ s/IVA por item.")).toBe(true);
    expect(tem("mínimo de 48.78 € por item")).toBe(true);
    expect(tem("Mínimo por item aplicado: 1× 48,78€ + 2× 29,27€ (60%)")).toBe(true);
    expect(tem("- Almada / Barreiro / Setúbal: 220 € s/IVA")).toBe(true);
    expect(tem("mínimo de zona — Local 220€ | Almada 230€ | Lisboa 250€")).toBe(true);
    // O que se escreve agora: das fontes, interpolado; e os outros números ficam em paz.
    expect(tem("Recolha mínima dos móveis: ‹› — a soma das peças nunca fica abaixo dela.")).toBe(false);
    expect(tem("Mínimo por item aplicado: 1× ‹› + ‹›× ‹› (60%) = ‹› € s/IVA")).toBe(false);
    expect(tem("- ‹›: ‹›")).toBe(false);
    expect(tem("Recolha de móveis em Almada. Um T2 fica entre 320 e 420 € + IVA.")).toBe(false);
    expect(tem("148,78 € ou 48,785")).toBe(false);
    expect(A_REGRA_T_SE_APLICA("src/lib/pricing-helper.ts")).toBe(true);
    expect(A_REGRA_T_SE_APLICA("src/lib/precos-publicos.ts")).toBe(false);
    // b) quem faz é o parceiro, também no sim da Vitória.
    const voz = (s: string) => VOZ.some((re) => re.test(s));
    expect(voz("Fazemos, sim! Fica anotado: recolha de monos.")).toBe(true);
    expect(voz("fazemos sim")).toBe(true);
    expect(voz("Sim, é um serviço que os parceiros fazem! Fica anotado: recolha de monos.")).toBe(false);
    expect(voz("Com todo o gosto! Fica anotado: recolha de móveis.")).toBe(false);
  });

  it("as regras u, v, w e x apanham o que devem; a regra b, o email antigo do orçamento (d28, parte do Site)", () => {
    // u) «site» dito a quem usa a plataforma.
    expect(PELO_SITE.test("Olá! Tentei pedir um orçamento pelo site e o pedido não foi enviado.")).toBe(true);
    expect(PELO_SITE.test("Utilizamos cookies para melhorar a sua experiência no nosso site.")).toBe(true);
    expect(PELO_SITE.test("Olá! Acabei de enviar um pedido pela plataforma.")).toBe(false);
    expect(PELO_SITE.test("Utilizamos cookies para melhorar a sua experiência na plataforma.")).toBe(false);
    expect(PELO_SITE.test("pelo sitemap")).toBe(false);
    // v) a distância das mudanças à mão.
    const dist = (t: string) => DISTANCIA_A_MAO.some((re) => re.test(t));
    expect(dist("Paga-se à hora, e acima de 50 km 1,30 € por km, ida e volta.")).toBe(true);
    expect(dist("1,30 €/km")).toBe(true);
    expect(dist("Até 50 km a deslocação está incluída, depois contam todos, ida e volta.")).toBe(true);
    expect(dist("(percurso >30km: +30min)")).toBe(true);
    expect(dist("Paga-se à hora: ‹›; ‹›. Recebe propostas grátis.")).toBe(false);
    expect(dist("Até ‹› km a deslocação está incluída; acima disso, ‹› por km (ida e volta), mais portagens.")).toBe(false);
    expect(dist("limite máximo 70 km da base CLYON")).toBe(false);
    expect(dist("o combustível a 0,50 €/km")).toBe(false);
    expect(A_REGRA_V_SE_APLICA("src/lib/mudancas-cidades.ts")).toBe(true);
    expect(A_REGRA_V_SE_APLICA(FONTE_DAS_MUDANCAS)).toBe(false);
    // w) a taxa como número: só a fonte a pode escrever.
    expect(A_REGRA_W_SE_APLICA("src/lib/ajuda-plataforma.ts")).toBe(true);
    expect(A_REGRA_W_SE_APLICA(FONTE_DAS_TAXAS)).toBe(false);
    // x) quem confirma.
    const conf = (t: string) => CONFIRMACAO_ANTIGA.some((re) => re.test(t));
    expect(
      conf("Depois, o cliente confirma — sem fotografias, é um colega da CLYON que confirma com ele — e sem essa confirmação a CLYON não lhe pode entregar o valor."),
    ).toBe(true);
    expect(conf("Depois de carregar em «Está feito», um colega da CLYON confirma o trabalho com o cliente.")).toBe(false);
    // b) o email antigo do orçamento.
    const voz = (t: string) => VOZ.some((re) => re.test(t));
    expect(voz("Analisámos o seu pedido e preparámos um orçamento personalizado.")).toBe(true);
    expect(voz("Preparámos um orçamento para si")).toBe(true);
    expect(voz("O seu pedido já tem orçamento. Quem faz o trabalho é um parceiro da sua zona.")).toBe(false);
  });

  it("as frases proibidas que os avisos citam são as que as regras apanham", () => {
    const tem = (lista: RegExp[], s: string) => lista.some((re) => re.test(s));
    for (const f of FRASES_PROIBIDAS.promessa) expect(PROMESSAS.some(({ re }) => re.test(`no ${f}`)), f).toBe(true);
    for (const f of FRASES_PROIBIDAS.voz) expect(tem(VOZ, `a ${f}`), f).toBe(true);
    for (const f of FRASES_PROIBIDAS.brasil) expect(tem(BRASIL, f), f).toBe(true);
    // A fonte só tem as frases: nada mais escapa por ela.
    expect(FONTES).toContain(FONTE_DAS_FRASES_PROIBIDAS);
    const { textos } = lerFicheiro(FONTE_DAS_FRASES_PROIBIDAS);
    const todas = new Set<string>([...FRASES_PROIBIDAS.promessa, ...FRASES_PROIBIDAS.voz, ...FRASES_PROIBIDAS.brasil]);
    expect(textos.map((t) => t.texto).filter((t) => !todas.has(t))).toEqual([]);
  });

  it("d60: os telefones da Câmara de Lisboa — «gratuita» só junto ao 800, nunca ao 218", async () => {
    const t = await import("./telefones-da-camara-de-lisboa");
    expect(t.CAMARA_LX_LINHA_VERDE_GRATUITA).toMatch(/^800 910 211 \(chamada gratuita\)$/);
    expect(t.CAMARA_LX_LINHA_FIXA_COM_HORARIO).toMatch(/^218 170 552 /);
    expect(GRATUITO_JUNTO_AO_218.test(t.CAMARA_LX_LINHA_FIXA_COM_HORARIO)).toBe(false);
    // O que se lê já composto (os modelos juntam as constantes): nenhuma frase com o 218 diz «gratuit…».
    const { RECOLHA_GRATUITA_NA_CIDADE } = await import("./recolha-gratuita-na-cidade");
    const { CITY_SERVICE_CONTENT } = await import("./city-content");
    const compostos = JSON.stringify([RECOLHA_GRATUITA_NA_CIDADE, CITY_SERVICE_CONTENT]);
    expect(compostos).toContain(t.CAMARA_LX_LINHA_FIXA);
    expect(GRATUITO_JUNTO_AO_218.test(compostos)).toBe(false);
    // O detector apanha o que deve.
    expect(GRATUITO_JUNTO_AO_218.test("ou pelo 218 170 552 (chamada gratuita)")).toBe(true);
    expect(GRATUITO_JUNTO_AO_218.test("chamada gratuita, 218 170 552")).toBe(true);
    expect(TELEFONE_DA_CAMARA.test("pelo 800 910 211")).toBe(true);
    expect(TELEFONE_DA_CAMARA.test("pelo 800910211")).toBe(true);
  });

  it("nenhum desencontro fora da lista de excepções", () => {
    const fora = ACHADOS.filter((a) => !EXCEPTUADOS.has(chave(a.ficheiro, a.regra))).map(
      (a) => `${a.ficheiro}:${a.linha} [${a.regra}] «${a.texto}»`,
    );
    expect(fora).toEqual([]);
  });

  it("a lista de excepções só encolhe: nenhuma está a mais, e não passa do máximo", () => {
    const usadas = new Set(ACHADOS.map((a) => chave(a.ficheiro, a.regra)));
    const amais = EXCEPCOES.filter((e) => !usadas.has(chave(e.ficheiro, e.regra))).map(
      (e) => `${chave(e.ficheiro, e.regra)} já está limpo — apaga a excepção e desce TAMANHO_MAXIMO`,
    );
    expect(amais).toEqual([]);
    expect(EXCEPCOES.length).toBeLessThanOrEqual(TAMANHO_MAXIMO);
    expect(new Set(EXCEPCOES.map((e) => chave(e.ficheiro, e.regra))).size).toBe(EXCEPCOES.length);
    for (const e of EXCEPCOES) {
      expect(e.motivo.length, chave(e.ficheiro, e.regra)).toBeGreaterThan(10);
      // Só ficam as que pertencem a outra execução ou a uma decisão do dono.
      expect(e.motivo, chave(e.ficheiro, e.regra)).toMatch(/^(apps|dono|painel):/);
      // As do painel só entram como temporárias (d8, 28-10-2026).
      if (e.motivo.startsWith("painel:")) expect(e.motivo, chave(e.ficheiro, e.regra)).toMatch(/^painel: temporária/);
    }
  });

  it("o email do pedido conta a mesma história do ecrã do simulador", () => {
    const CONFERE = "A CLYON confere o pedido e envia-o aos parceiros da sua zona";
    // Os três passos do ecrã vivem em textos-do-pedido.ts desde 29-10-2026 (S12).
    const ecra =
      readFileSync(join(RAIZ, "src/app/simulador/SimulatorThreePhaseForm.tsx"), "utf8") +
      readFileSync(join(RAIZ, "src/lib/textos-do-pedido.ts"), "utf8");
    const email = readFileSync(join(RAIZ, "src/lib/email-pedido.ts"), "utf8");
    expect(ecra).toContain(CONFERE);
    expect(ecra).toContain("Receba propostas em menos de ${PRAZO_DE_RESPOSTA.porExtenso}");
    expect(email).toContain(CONFERE);
    expect(email).toContain("${PROMESSA_DO_PRAZO}");
  });

  it("a taxa tem um nome e a fatura uma grafia (decisão do dono, 27-10-2026)", () => {
    expect(NOME_DA_TAXA).toBe("taxa da plataforma");
    expect(TAXA_COM_OUTRO_NOME.test("a taxa da CLYON")).toBe(true);
    expect(TAXA_COM_OUTRO_NOME.test("a comissão")).toBe(true);
    expect(TAXA_COM_OUTRO_NOME.test("já com a taxa da plataforma")).toBe(false);
    expect(GRAFIA_ANTIGA.test("Há factura em todas as vendas")).toBe(true);
    expect(GRAFIA_ANTIGA.test("Há fatura em todas as vendas")).toBe(false);
  });
});

/*
 * o) «NO MESMO DIA?» TEM UMA RESPOSTA SÓ — 31-10-2026 (decisão d1).
 *
 * A pergunta aparece em mais de vinte sítios — a inicial, a FAQ, as páginas
 * de cada serviço e de cada terra, o blog, /precos — e a Vitória ouve-a todos
 * os dias. Cada resposta escrita à mão acabava a prometer à sua maneira: a da
 * FAQ chegou a dizer «se precisar para o próprio dia, diga-o no pedido». A
 * resposta é NO_MESMO_DIA (promessas-publicas.ts); uma pergunta que junte
 * outra coisa («…custam mais?») acrescenta a sua frase, mas leva-a inteira.
 * As regras c e d dizem o que não se escreve; esta diz o que se escreve.
 */
const PERGUNTA_PELO_MESMO_DIA = /\b(no mesmo dia|hoje)\b[^?]*\?/i;

interface RespostaAoMesmoDia {
  ficheiro: string;
  linha: number;
  pergunta: string;
  pelaConstante: boolean;
}

function respostasAoMesmoDia(): RespostaAoMesmoDia[] {
  const saida: RespostaAoMesmoDia[] = [];
  const nomeDe = (p: ts.PropertyAssignment) =>
    ts.isIdentifier(p.name) || ts.isStringLiteral(p.name) ? p.name.text : "";
  const eAConstante = (e: ts.Expression) => ts.isIdentifier(e) && e.text === "NO_MESMO_DIA";
  for (const f of FONTES.filter(O_CLIENTE_LE)) {
    const fonte = readFileSync(join(RAIZ, f), "utf8");
    if (!/mesmo dia|hoje/i.test(fonte)) continue;
    const sf = ts.createSourceFile(f, fonte, ts.ScriptTarget.Latest, true, f.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visitar = (n: ts.Node): void => {
      if (ts.isObjectLiteralExpression(n)) {
        const props = n.properties.filter(ts.isPropertyAssignment);
        const q = props.find((p) => ["q", "question", "pergunta"].includes(nomeDe(p)));
        const a = props.find((p) => ["a", "answer", "resposta"].includes(nomeDe(p)));
        if (q && a) {
          const ini = q.initializer;
          const pergunta = ts.isStringLiteralLike(ini)
            ? ini.text
            : ts.isTemplateExpression(ini)
              ? ini.head.text + ini.templateSpans.map((s) => `‹›${s.literal.text}`).join("")
              : "";
          if (PERGUNTA_PELO_MESMO_DIA.test(pergunta)) {
            const r = a.initializer;
            saida.push({
              ficheiro: f,
              linha: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1,
              pergunta,
              pelaConstante: eAConstante(r) || (ts.isTemplateExpression(r) && r.templateSpans.some((s) => eAConstante(s.expression))),
            });
          }
        }
      }
      ts.forEachChild(n, visitar);
    };
    visitar(sf);
  }
  return saida;
}

describe("o) «no mesmo dia?» responde-se com uma frase só (d1, 31-10-2026)", () => {
  const RESPOSTAS = respostasAoMesmoDia();

  it("lê as perguntas de todas as páginas", () => {
    expect(RESPOSTAS.length).toBeGreaterThan(20);
    for (const f of [
      "src/app/page.tsx",
      "src/lib/perguntas-frequentes.ts",
      "src/app/precos/page.tsx",
      "src/app/[...slug]/page.tsx",
      "src/lib/city-content.ts",
      "src/lib/blog-data.ts",
    ]) {
      expect(RESPOSTAS.some((r) => r.ficheiro === f), f).toBe(true);
    }
  });

  it("todas respondem com NO_MESMO_DIA, nenhuma à mão", () => {
    expect(RESPOSTAS.filter((r) => !r.pelaConstante).map((r) => `${r.ficheiro}:${r.linha} «${r.pergunta}»`)).toEqual([]);
  });

  it("a frase: propostas em menos de 6 horas, o dia combinado com o parceiro, sem «próprio dia»", () => {
    expect(NO_MESMO_DIA).toContain(PROMESSA_DO_PRAZO);
    expect(NO_MESMO_DIA).toContain(`em menos de ${PRAZO_DE_RESPOSTA.porExtenso}`);
    expect(NO_MESMO_DIA).toMatch(/no dia que combinar com o parceiro/);
    expect(NO_MESMO_DIA).not.toMatch(/pr[óo]prio dia|mesmo dia|\bhoje\b/i);
    expect(PROMESSAS.some(({ re }) => re.test(NO_MESMO_DIA))).toBe(false);
    expect(profissionalAoCliente(NO_MESMO_DIA)).toBeNull();
  });

  it("a Vitória responde o mesmo que o site", () => {
    expect(respostaFrequente("Recolhem no mesmo dia?")).toBe(NO_MESMO_DIA);
    expect(respostaFrequente("Dá para ser hoje?")).toBe(NO_MESMO_DIA);
  });
});

/*
 * s) O RECRUTAMENTO NÃO CHAMA PARCEIROS PARA O ENTULHO — 04-11-2026 (decisão d18).
 *
 * «Não divulgue ou coloque anúncios para entulhos, apenas móveis, monos e
 * esvaziamento.» A /quero-ser-parceiro (a página, o formulário, o título e a
 * descrição do Google) não fala de entulho. O site continua a aceitar pedidos
 * de entulho, e a lista dos serviços que o parceiro escolhe (que vem de
 * `service-categories.ts`) não muda — esta regra lê só o texto escrito
 * nestes ficheiros.
 */
describe("s) a /quero-ser-parceiro não fala de entulho (d18)", () => {
  const FICHEIROS = [
    "src/app/quero-ser-parceiro/page.tsx",
    "src/app/quero-ser-parceiro/FormularioDeCandidatura.tsx",
    "src/app/quero-ser-parceiro/ProcuraNaZona.tsx",
  ];

  it("nenhum texto da página nem do formulário diz entulho", () => {
    const achados = FICHEIROS.flatMap((f) =>
      lerFicheiro(f)
        .textos.filter((t) => /entulho/i.test(t.texto))
        .map((t) => `${f}:${t.linha} «${t.texto.slice(0, 80)}»`),
    );
    expect(achados).toEqual([]);
  });

  it("nem o título e a descrição que o Google mostra", async () => {
    const { TITULO_DO_RECRUTAMENTO, DESCRICAO_DO_RECRUTAMENTO } = await import("./pagina-de-recrutamento");
    expect(`${TITULO_DO_RECRUTAMENTO} ${DESCRICAO_DO_RECRUTAMENTO}`).not.toMatch(/entulho/i);
  });

  it("e a frase de abertura diz o que fica: móveis e monos, esvaziamentos, mudanças e reparações", () => {
    const textos = lerFicheiro("src/app/quero-ser-parceiro/page.tsx").textos.map((t) => t.texto);
    expect(textos.some((t) => t.includes("Recolhas de móveis e monos, esvaziamentos, mudanças e reparações."))).toBe(true);
  });
});

/*
 * t) O QUE O MODELO LÊ PARA DAR PREÇOS É A GRELHA PUBLICADA, E QUEM FAZ É O
 * PARCEIRO — 10-11-2026 (decisão d28).
 *
 * A regra t lê o código (acima); aqui lê-se o texto já montado, como o modelo
 * o recebe — a estrutura de custos do motor e o prompt inteiro —, e as
 * traduções fixas da Vitória, que são um JSON e a árvore do TypeScript não vê.
 */
describe("t) o modelo lê a grelha publicada e a Vitória diz quem faz (d28)", () => {
  const VELHOS: Array<[string, RegExp]> = [
    ["o mínimo por item de 48,78 €", MINIMO_POR_ITEM_ANTIGO],
    ["«Mínimo por item»", /m[íi]nimo por item/i],
    ["Almada com valor por zona", ALMADA_POR_ZONA],
    ["a tabela por zona", /VALOR RECOMENDADO por zona|m[íi]nimo de zona — Local/i],
    ["o desconto de eficiência no preço", /desconto de efici[êe]ncia/i],
  ];

  it("a estrutura de custos do motor e o prompt inteiro não trazem a tabela antiga", async () => {
    const { getActivePricingRulesForGemini } = await import("./pricing-helper");
    const { buildAnalysisPrompt } = await import("./prompt-do-orcamento");
    const regras = await getActivePricingRulesForGemini();
    const prompt = buildAnalysisPrompt("(o pedido)", regras);
    for (const [nome, re] of VELHOS) {
      expect(regras, nome).not.toMatch(re);
      expect(prompt, nome).not.toMatch(re);
    }
  }, 60_000);

  it("os itens soltos e a carga completa saem das fontes, com o IVA ao lado", async () => {
    const { getActivePricingRulesForGemini, ITENS_SOLTOS_PARA_O_MODELO, CARGA_COMPLETA_PARA_O_MODELO, PECAS_PARA_O_MODELO } =
      await import("./pricing-helper");
    const { PRECO_POR_ITEM, RECOLHA_MINIMA_DOS_MOVEIS, PRECOS, ESVAZIAMENTO_POR_TIPOLOGIA } = await import("./precos-publicos");
    const { comIva, euros } = await import("./quanto-custa");
    const regras = await getActivePricingRulesForGemini();
    for (const bloco of [ITENS_SOLTOS_PARA_O_MODELO, CARGA_COMPLETA_PARA_O_MODELO, PECAS_PARA_O_MODELO]) expect(regras).toContain(bloco);
    const par = (v: number) => `${euros(v)} s/IVA (${euros(comIva(v))} c/IVA)`;
    for (const t of ["pequeno", "medio", "grande"] as const) expect(ITENS_SOLTOS_PARA_O_MODELO).toContain(par(PRECO_POR_ITEM[t]));
    expect(ITENS_SOLTOS_PARA_O_MODELO).toContain(`Recolha mínima dos móveis: ${par(RECOLHA_MINIMA_DOS_MOVEIS)}`);
    expect(ITENS_SOLTOS_PARA_O_MODELO).toContain(`${PRECOS.recolha_monos.minimo} – ${euros(PRECOS.recolha_monos.maximo!)} s/IVA`);
    for (const linha of ESVAZIAMENTO_POR_TIPOLOGIA) expect(CARGA_COMPLETA_PARA_O_MODELO).toContain(`- ${linha.tipo}: `);
    // O sem IVA nunca sozinho: cada «s/IVA» destes blocos traz o «c/IVA» logo a seguir.
    for (const bloco of [ITENS_SOLTOS_PARA_O_MODELO, CARGA_COMPLETA_PARA_O_MODELO, PECAS_PARA_O_MODELO]) {
      const sem = bloco.match(/s\/IVA/g) ?? [];
      const comOsDois = bloco.match(/s\/IVA \([^)]*c\/IVA\)/g) ?? [];
      expect(sem.length).toBeGreaterThan(0);
      expect(comOsDois.length).toBe(sem.length);
    }
  }, 60_000);

  it("a Vitória diz que sim sem pôr a CLYON a fazer o trabalho — em português e nas traduções fixas", async () => {
    const { SIM_OS_PARCEIROS_FAZEM } = await import("./voz-da-vitoria");
    expect(SIM_OS_PARCEIROS_FAZEM).toMatch(/^Sim, .*parceiros fazem!$/);
    expect(VOZ.some((re) => re.test(SIM_OS_PARCEIROS_FAZEM))).toBe(false);
    const json = readFileSync(join(RAIZ, "src/lib/traducoes-fixas-da-vitoria.json"), "utf8");
    expect(json).not.toMatch(/fazemos,? sim/i);
    expect(json).not.toMatch(/something we do|nous le faisons|lo hacemos/i);
    for (const re of GRELHA_ANTIGA) expect(json).not.toMatch(re);
    const { traducaoFixa } = await import("./traducoes-fixas-da-vitoria");
    for (const lingua of ["en", "fr", "es"] as const) {
      const t = traducaoFixa(SIM_OS_PARCEIROS_FAZEM, lingua);
      expect(t, lingua).toBeTruthy();
      expect(t, lingua).toMatch(/partners|partenaires|colaboradores/);
    }
  });
});

/*
 * u–x) A PARTE DO SITE DA d28 — 10-11-2026 (ordem do CEO, aprovada pelo dono).
 *
 * As regras de cima lêem os textos; estas provam as cinco correcções pelo que
 * as funções devolvem, para a frase certa não poder sair sem o teste dar por isso.
 */
describe("u–x) emails, taxa, plataforma e distância pelas fontes (d28, parte do Site)", () => {
  it("o email «Foi contratado» diz quem confirma e o prazo como a confirmação automática", async () => {
    const { PROMESSA_POR_FORMA, promessaDaForma } = await import("./pagamento-na-plataforma");
    const { DIAS_ATE_LIBERTAR_SOZINHO, QUEM_CONFIRMA_COM_E_SEM_FOTOS, QUEM_CONFIRMA_COM_E_SEM_FOTOS_NUM_TRABALHO_CLYON, quemConfirmaAntesDeMarcar } =
      await import("./trabalho");
    const caudas = [
      ...Object.values(PROMESSA_POR_FORMA).map((p) => p.emailProParaQueServeAProva),
      promessaDaForma("dinheiro", "sem_iva").emailProParaQueServeAProva,
    ];
    for (const c of caudas) {
      expect(c).not.toMatch(/colega/i);
      expect(c).not.toMatch(/sem essa confirmação/i);
      expect(c).not.toMatch(/fotografia/i);
      expect(c).toMatch(/confirma/i);
    }
    // A frase de quem confirma traz o prazo da confirmação automática, nos dois casos.
    for (const frase of [QUEM_CONFIRMA_COM_E_SEM_FOTOS, QUEM_CONFIRMA_COM_E_SEM_FOTOS_NUM_TRABALHO_CLYON]) {
      expect(frase).toContain("fecha sozinho " + DIAS_ATE_LIBERTAR_SOZINHO + " dias depois");
    }
    expect(quemConfirmaAntesDeMarcar(false)).toBe(QUEM_CONFIRMA_COM_E_SEM_FOTOS);
    expect(quemConfirmaAntesDeMarcar(true)).toBe(QUEM_CONFIRMA_COM_E_SEM_FOTOS_NUM_TRABALHO_CLYON);
    // E o email usa-a, logo antes do que a confirmação faz ao dinheiro.
    const email = readFileSync(join(RAIZ, "src/lib/email-trabalho.ts"), "utf8");
    expect(email).toMatch(/\$\{quemConfirmaAntesDeMarcar\(p\.ofertaClyon === true\)\}\s+\$\{promessa\.emailProParaQueServeAProva\}/);
    // Num Trabalho CLYON quem confirma é a CLYON: o aviso do escolhido di-lo.
    expect(readFileSync(join(RAIZ, "src/lib/avisar-escolhido-da-oferta.ts"), "utf8")).toMatch(/ofertaClyon: true/);
  });

  it("o email do orçamento fala como plataforma: quem faz é o parceiro", async () => {
    const { TEXTOS_DO_EMAIL_DO_ORCAMENTO } = await import("./textos-do-orcamento");
    const tudo = Object.values(TEXTOS_DO_EMAIL_DO_ORCAMENTO).join(" ");
    expect(VOZ.some((re) => re.test(tudo))).toBe(false);
    expect(tudo).not.toMatch(/(?<!\p{L})(fazemos|carregamos|levamos|transportamos|a nossa equipa|a sua reserva)(?!\p{L})/iu);
    expect(profissionalAoCliente(tudo)).toBeNull();
    for (const frase of [TEXTOS_DO_EMAIL_DO_ORCAMENTO.abertura, TEXTOS_DO_EMAIL_DO_ORCAMENTO.naPagina]) {
      expect(frase).toMatch(/Quem faz o trabalho é um parceiro/);
      expect(frase).toMatch(/a CLYON organiza o pedido, guarda o acordo/);
    }
    // O HTML e o assunto lêem as três frases, e as antigas não ficaram no ficheiro (fora dos comentários).
    const fonte = readFileSync(join(RAIZ, "src/lib/email-orcamento.ts"), "utf8").replace(/^[ \t]*\/?\*.*$/gm, "");
    for (const chaveDoTexto of ["titulo", "porBaixoDoNome", "abertura"]) {
      expect(fonte).toContain("$" + "{TEXTOS_DO_EMAIL_DO_ORCAMENTO." + chaveDoTexto + "}");
    }
    expect(fonte).not.toMatch(/Analis[áa]mos|prepar[áa]mos|a sua reserva|Recolha · Mudança · Esvaziamento|O seu orçamento CLYON/);
    // A página do mesmo orçamento diz o mesmo.
    const pagina = readFileSync(join(RAIZ, "src/app/orcamento/[token]/page.tsx"), "utf8");
    expect(pagina).toContain("{TEXTOS_DO_EMAIL_DO_ORCAMENTO.naPagina}");
    expect(pagina).toContain("{TEXTOS_DO_EMAIL_DO_ORCAMENTO.porBaixoDoNome}");
    expect(pagina).not.toMatch(/Analis[áa]mos|prepar[áa]mos|Recolha &middot; Mudança/);
  });

  it("o exemplo da ajuda faz as contas com a taxa de taxas-plataforma.ts", async () => {
    const { TAXA_TOTAL } = await import("./taxas-plataforma");
    const { perguntasDoProfissional } = await import("./ajuda-plataforma");
    const { contaDoValorAcordado } = await import("./pagamento-directo");
    const fonte = readFileSync(join(RAIZ, "src/lib/ajuda-plataforma.ts"), "utf8");
    expect(fonte).toContain("contaDoValorAcordado(100, { cliente: 0, profissional: TAXA_TOTAL }");
    const n = (cent: number) => (cent / 100 % 1 === 0 ? String(cent / 100) : (cent / 100).toFixed(2).replace(".", ","));
    const c = contaDoValorAcordado(100, { cliente: 0, profissional: TAXA_TOTAL }, "normal")!;
    // Antes de 15-12: as duas faturas (a taxa e o IVA dela passam à CLYON).
    const exemplo = perguntasDoProfissional(null, new Date("2026-12-01T12:00:00Z"))
      .map((p) => p.resposta)
      .find((r) => r.includes("Exemplo, num pedido com a taxa de"));
    expect(exemplo).toBeTruthy();
    expect(exemplo).toContain("fica com " + n(c.ficaAoProfissionalCent) + " € e passa " + n(c.aPassarAClyonCent) + " € à CLYON");
    expect(exemplo).toContain(n(c.taxaCent) + " € de taxa");
    // d163 — a partir de 15-12: a fatura única (passa à CLYON só a taxa, sem IVA), pela mesma conta.
    const u = contaDoValorAcordado(100, { cliente: 0, profissional: TAXA_TOTAL, faturaUnica: true }, "normal")!;
    const depois = perguntasDoProfissional(null, new Date("2030-01-01T12:00:00Z"))
      .map((p) => p.resposta)
      .find((r) => r.includes("Exemplo, num pedido com a taxa de"));
    expect(depois).toContain("fica com " + n(u.ficaAoProfissionalCent) + " € e passa " + n(u.aPassarAClyonCent) + " € à CLYON");
  });

  it("a distância das mudanças é uma só, na página de cidade e no que o modelo lê", async () => {
    const { RAIO_INCLUIDO_KM, PRECO_POR_KM_LONGE, DESLOCACAO_DA_MUDANCA, DESLOCACAO_DA_MUDANCA_CURTA, DESLOCACAO_DA_MUDANCA_PARA_O_MODELO } =
      await import("./tabela-das-mudancas");
    const { regrasDaMudancaParaOModelo, SEM_PARCEIROS, MODELO_DA_MUDANCA_CURTO } = await import("./preco-publico-das-mudancas");
    // d209: «1,50 € + IVA … por km a mais».
    const porKm = PRECO_POR_KM_LONGE.toFixed(2).replace(".", ",") + " € + IVA";
    for (const frase of [DESLOCACAO_DA_MUDANCA, DESLOCACAO_DA_MUDANCA_CURTA]) {
      expect(frase).toContain(RAIO_INCLUIDO_KM + " km");
      expect(frase).toContain(porKm);
      expect(frase).toMatch(/ida e volta/);
      expect(frase).toMatch(/por (cada )?km a mais/);
    }
    expect(DESLOCACAO_DA_MUDANCA_PARA_O_MODELO).toContain("até " + RAIO_INCLUIDO_KM + " km incluída");
    expect(DESLOCACAO_DA_MUDANCA_PARA_O_MODELO).toContain("por cada km a mais, ida e volta");
    expect(DESLOCACAO_DA_MUDANCA_PARA_O_MODELO).not.toContain("sobre todos os km");
    expect(regrasDaMudancaParaOModelo(SEM_PARCEIROS)).toContain("Deslocação (referência): " + DESLOCACAO_DA_MUDANCA_PARA_O_MODELO + ".");

    const { getCidadeMudancaBySlug } = await import("./mudancas-cidades");
    const sintra = getCidadeMudancaBySlug("sintra");
    const resposta = sintra?.faqs.find((q) => /Quanto custa uma mudança Sintra/.test(q.pergunta))?.resposta ?? "";
    // Desde 11-11-2026 os km são os da tarifa de cada parceiro: a página diz o modelo, sem número à mão.
    expect(resposta).toContain(MODELO_DA_MUDANCA_CURTO);
    expect(resposta).toContain("os km pela tarifa dele");
    expect(resposta).not.toMatch(/\d+(,\d+)? € por km/);

    const { buildAnalysisPrompt } = await import("./prompt-do-orcamento");
    const prompt = buildAnalysisPrompt("(o pedido)", "(as regras)");
    expect(prompt).toContain("Para mudança, a deslocação é a da tabela das mudanças: " + DESLOCACAO_DA_MUDANCA_PARA_O_MODELO + ".");
    expect(prompt).not.toMatch(/>\s?30 ?km|embutido na taxa horária/i);
  }, 60_000);

  it("o formulário inicial e a faixa dos cookies dizem «plataforma»", () => {
    const hero = readFileSync(join(RAIZ, "src/components/HeroQuoteForm.tsx"), "utf8");
    expect(hero).toContain("Tentei pedir um orçamento pela plataforma");
    expect(hero).toContain("Acabei de enviar um pedido pela plataforma");
    const cookies = readFileSync(join(RAIZ, "src/components/CookieConsent.tsx"), "utf8");
    expect(cookies).toContain("a sua experiência na plataforma");
    expect(ACHADOS.filter((a) => a.regra === "u-site")).toEqual([]);
  });
});

/*
 * y) AS MUDANÇAS AO PREÇO DE CADA PARCEIRO, NA VITÓRIA E NO AVISO AO MODELO —
 * 11-11-2026 (d7, ordem do CEO aprovada pelo dono; a parte do I&D).
 *
 * A Vitória e o modelo que estima diziam a hora, a equipa e o mínimo de horas
 * da tabela de referência como se fossem um preço da CLYON — até com parceiros
 * na lista («Para estimar usa a referência…»). A regra:
 *   · com parceiros na lista, nem a hora nem o mínimo da referência: o «desde»
 *     da lista (2 e 3 pessoas) e o mínimo do parceiro;
 *   · com a lista vazia, só na frase que diz «referência»;
 *   · nos ficheiros, nenhum mínimo de horas escrito à mão (a regra l já chumba
 *     os euros à mão): os números vêm de tabela-das-mudancas.ts.
 */
describe("y) as mudanças ao preço de cada parceiro, na Vitória e no aviso ao modelo (d7)", () => {
  const MINIMO_DE_HORAS_A_MAO = /m[íi]nimo (?:de )?\d+(?:[.,]\d+)? ?h(?:oras?)?(?![a-zà-ú])/iu;
  const COM = {
    tipo: "parceiros" as const,
    parceiros: 2,
    // Longe da referência (40 €/h com 2, 55 €/h com 3, desde a d60), para os dois não se confundirem.
    desde: { semIvaCent: 4200, comIvaCent: 5166 },
    desde3: { semIvaCent: 5700, comIvaCent: 7011 },
    minimoHoras: { de: 2, ate: 4 },
  };

  async function oQueSeDiz(preco: typeof COM | { tipo: "referencia" }) {
    const m = await import("./preco-publico-das-mudancas");
    const { getActivePricingRulesForGemini } = await import("./pricing-helper");
    const { buildAnalysisPrompt } = await import("./prompt-do-orcamento");
    const { oQueOSiteSabe } = await import("./o-que-o-site-sabe");
    const { notaDoPrecoPara } = await import("./whatsapp-recolha");
    m.lembrarPrecoPublico(preco);
    try {
      const doMotor = await getActivePricingRulesForGemini();
      return {
        daReferencia: m.dizAHoraOuOMinimoDaReferencia,
        textos: {
          "a Vitória, a quem pergunta o preço": notaDoPrecoPara("Quanto custa?", "quando", false, "mudanca"),
          "o que a Vitória sabe": oQueOSiteSabe(),
          "as regras da mudança para o modelo": m.regrasDaMudancaParaOModelo(preco),
          "a estrutura de custos que vai ao modelo": doMotor,
          "o aviso ao modelo que estima": buildAnalysisPrompt("(o pedido)", doMotor),
        } as Record<string, string>,
      };
    } finally {
      m.lembrarPrecoPublico(m.SEM_PARCEIROS);
    }
  }

  it("a regra apanha as frases de antes, e deixa o «desde» da lista", async () => {
    const { dizAHoraOuOMinimoDaReferencia: daReferencia } = await import("./preco-publico-das-mudancas");
    const { PRECO_POR_HORA, MINIMO_DE_HORAS } = await import("./tabela-das-mudancas");
    for (const frase of [
      `Para estimar usa a referência de ${PRECO_POR_HORA} €/hora (equipa de 3), mínimo ${MINIMO_DE_HORAS} horas.`,
      `estima pela referência (${PRECO_POR_HORA} € s/IVA por hora, mínimo ${MINIMO_DE_HORAS} horas)`,
      `Equipa de 3 a ${PRECO_POR_HORA} €/h + IVA`,
      `mínimo de ${MINIMO_DE_HORAS} horas`,
    ]) {
      expect(daReferencia(frase), frase).toBe(true);
    }
    expect(daReferencia("O mais baixo hoje, com 2 pessoas: 42 €/hora; com 3 pessoas: 57 €/hora.")).toBe(false);
    expect(daReferencia("o mínimo de horas é o de cada parceiro (na lista de hoje: entre 2 e 4 horas)")).toBe(false);
    expect("mínimo 3 horas").toMatch(MINIMO_DE_HORAS_A_MAO);
    expect("mínimo de 2,5 h").toMatch(MINIMO_DE_HORAS_A_MAO);
    expect("o mínimo de horas é o do parceiro").not.toMatch(MINIMO_DE_HORAS_A_MAO);
  });

  it("com parceiros na lista, ninguém diz a hora nem o mínimo da referência", async () => {
    const { daReferencia, textos } = await oQueSeDiz(COM);
    for (const [quem, texto] of Object.entries(textos)) {
      expect(texto.split("\n").filter((l) => daReferencia(l)), quem).toEqual([]);
    }
    expect(textos["a Vitória, a quem pergunta o preço"]).toContain("com 2 pessoas e desde");
    expect(textos["as regras da mudança para o modelo"]).toContain("O mínimo de horas é o de cada parceiro");
  }, 60_000);

  it("com a lista vazia, só na frase que diz «referência»", async () => {
    const { daReferencia, textos } = await oQueSeDiz({ tipo: "referencia" });
    let ditas = 0;
    for (const [quem, texto] of Object.entries(textos)) {
      // Frase a frase no que o cliente lê; linha a linha no que vai ao modelo.
      const partes = quem.startsWith("a Vitória") ? texto.split(/(?<=[.!?])\s+/) : texto.split("\n");
      for (const parte of partes.filter((l) => daReferencia(l))) {
        ditas += 1;
        expect(parte, quem).toMatch(/refer[êe]ncia/i);
      }
    }
    // A referência publicada continua a dizer-se (a Vitória responde por ela).
    expect(ditas).toBeGreaterThan(2);
    expect(textos["a Vitória, a quem pergunta o preço"]).toContain("na referência, são ");
  }, 60_000);

  it("nenhum mínimo de horas escrito à mão nos textos ao modelo e da Vitória", () => {
    const fora = FONTES.filter(FALA_DE_PRECOS).flatMap((f) =>
      lerFicheiro(f)
        .textos.filter((t) => MINIMO_DE_HORAS_A_MAO.test(t.texto))
        .map((t) => `${f}:${t.linha} — ${t.texto.slice(0, 80)}`),
    );
    expect(fora).toEqual([]);
    // O ficheiro das frases (fora das fontes de preços, e por isso lido aqui à parte).
    const doPrecoPublico = lerFicheiro("src/lib/preco-publico-das-mudancas.ts").textos.filter((t) => MINIMO_DE_HORAS_A_MAO.test(t.texto));
    expect(doPrecoPublico.map((t) => t.texto.slice(0, 80))).toEqual([]);
  });

  it("nas traduções fixas, a hora e o mínimo da referência só na frase da referência", async () => {
    const { dizAHoraOuOMinimoDaReferencia: daReferencia } = await import("./preco-publico-das-mudancas");
    const dados = JSON.parse(readFileSync(join(RAIZ, "src/lib/traducoes-fixas-da-vitoria.json"), "utf8")) as { frases: string[][] };
    const ditas = dados.frases.filter((l) => daReferencia(l[0]));
    expect(ditas.length).toBe(1);
    expect(ditas[0][0]).toMatch(/na referência, são /);
    expect(ditas[0][1]).toMatch(/as a reference/);
    expect(ditas[0][2]).toMatch(/à titre de référence/);
    expect(ditas[0][3]).toMatch(/como referencia/);
  });
});

/*
 * z) AS MUDANÇAS PELA LISTA NAS PÁGINAS, NO BLOG, NA FAQ E NO SIMULADOR; O
 *    MÍNIMO DO PARCEIRO; A TAXA DAS MUDANÇAS NA FONTE ÚNICA — d7, 11-11-2026
 *    (parte do Site).
 *
 * A regra y guardou a Vitória e o aviso ao modelo. Ficavam as páginas, o blog
 * e a FAQ a publicar os totais «na referência» com parceiros na lista (a lista
 * dava cerca do dobro num T2), o passo 2 do simulador sem a proteção que o
 * cartão do passo 3 somava, «mínimo 3 horas» fixo nas mudanças da lista, e a
 * taxa das mudanças fora de taxas-plataforma.ts. As regras:
 *   · com parceiros na lista, nenhuma página, artigo ou resposta diz a hora
 *     nem o mínimo da referência — diz o «desde» de 2 e de 3 e os exemplos;
 *   · com a lista vazia, só na frase que diz «referência»;
 *   · o passo 2 do simulador diz o número do cartão (com a proteção);
 *   · numa negociação com tarifa congelada, o mínimo é o do parceiro;
 *   · a taxa das mudanças vive em taxas-plataforma.ts, e a ajuda e o «Como
 *     funciona» dizem-na de lá.
 */
describe("z) as mudanças pela lista nas páginas, no blog, na FAQ e no simulador (d7, parte do Site)", () => {
  const TARIFA = {
    // Longe da referência e acima do piso (58/65 €/h desde a d209b).
    precoHora2: 60,
    precoHora3: 70,
    minimoHoras: 2,
    precoKm: 1,
    kmMinimo: 20,
    kmMaximo: 100,
    caixa: 2,
    cartaoMetro: 1.5,
    filmeRolo: 9,
    plasticoBolhaRolo: 12,
    aparecerNaLista: true,
  };
  const candidato = (tarifa = TARIFA) =>
    ({
      nome: "Exemplo",
      contaDeTeste: false,
      verificado: true,
      tarifa,
      notaMedia: null,
      avaliacoes: 0,
      isActive: true,
      estado: "aprovado",
      categorias: ["mudanca"],
      raioKm: 50,
      emiteFatura: true,
      emiteGuiaTransporte: false,
      guiaVerificadaEm: null,
    }) as never;

  async function comALista() {
    const m = await import("./preco-publico-das-mudancas");
    const preco = m.precoPublicoDosCandidatos([candidato(), candidato({ ...TARIFA, precoHora2: 60, precoHora3: 70, minimoHoras: 4 })]);
    if (preco.tipo !== "parceiros") throw new Error("a lista de exemplo ficou vazia");
    return { m, preco };
  }

  /** Todas as frases de um valor qualquer (strings dentro de objectos e listas). */
  function frases(v: unknown): string[] {
    if (typeof v === "string") return v.split(/(?<=[.!?;])\s+/);
    if (Array.isArray(v)) return v.flatMap(frases);
    if (v && typeof v === "object") return Object.values(v).flatMap(frases);
    return [];
  }

  /** O que as páginas, o blog, a FAQ e o simulador dizem, com este preço público. */
  async function oQueSePublica(preco: import("./preco-publico-das-mudancas").PrecoPublicoDasMudancas) {
    const m = await import("./preco-publico-das-mudancas");
    const { conteudoDoPrecoDasMudancas, descricaoDoPrecoDasMudancas } = await import("./pagina-do-preco-das-mudancas");
    const { mudancaNoBlog } = await import("./mudanca-no-blog");
    const { getAllBlogPosts } = await import("./blog-data");
    const { perguntasFrequentes } = await import("./perguntas-frequentes");
    const { estimativaDaMudanca, comIvaDaEtiqueta, precoDeReferencia } = await import("./preco-de-referencia");
    const { mensagemDaMudanca } = await import("./pricing-helper");
    const { tituloDaMudanca } = await import("./titulos-seo");
    const { horasDaMudanca } = await import("./lista-de-parceiros-da-mudanca");
    const { artigosDoServico } = await import("./blog-zonas");
    const { orcamentoDaMudanca, pessoasParaACasa } = await import("./tabela-das-mudancas");
    m.lembrarPrecoPublico(preco);
    try {
      const passo2 = (["itens", "T0", "T1", "T2", "T3", "T4+"] as const).flatMap((tipologia) =>
        [false, true].map((desmontagem) =>
          estimativaDaMudanca(
            orcamentoDaMudanca({ tipologia, desmontagem, protecao: true }),
            preco,
            { horas: horasDaMudanca(tipologia, desmontagem, 2), pessoas: pessoasParaACasa(tipologia, 2) },
            { tipologia, desmontagem },
          ),
        ),
      );
      return {
        daReferencia: m.dizAHoraOuOMinimoDaReferencia,
        textos: {
          "a página /precos/mudancas": [conteudoDoPrecoDasMudancas(preco), descricaoDoPrecoDasMudancas(preco)],
          "as frases das mudanças no blog": mudancaNoBlog(preco),
          "os artigos do blog": getAllBlogPosts(preco),
          // Os cartões do guia em /mudancas (GuiasDoServico) liam a referência com a lista cheia (23-11-2026).
          "os cartões dos guias em /mudancas": artigosDoServico("mudancas", preco).map((a) => [a.title, a.description]),
          "as perguntas frequentes": perguntasFrequentes(preco),
          "a cabeça, a descrição e o título das páginas": [
            m.precoDaMudancaNaCabeca(preco),
            m.precoDaMudancaPorExtenso(preco),
            m.precoDaMudancaNumaFrase(preco),
            m.precoDaMudancaEmDetalhe(preco),
            m.precoDaMudancaCurto(preco),
            m.precoDaMudancaNaDescricao(preco),
            m.precoDaMudancaNoTitulo(preco),
            tituloDaMudanca("Almada"),
          ],
          "a estimativa do passo 2 do simulador": passo2,
          "a mensagem do motor ao cliente": mensagemDaMudanca(m.estimativaPelaLista(preco, "T2", false), 6, 360, 442.8),
          "os cartões dos serviços": [comIvaDaEtiqueta("mudanca"), precoDeReferencia("mudanca")],
        } as Record<string, unknown>,
      };
    } finally {
      m.lembrarPrecoPublico(m.SEM_PARCEIROS);
    }
  }

  it("com parceiros na lista, nenhuma página, artigo ou resposta diz a hora nem o mínimo da referência", async () => {
    const { preco } = await comALista();
    const { daReferencia, textos } = await oQueSePublica(preco);
    for (const [quem, v] of Object.entries(textos)) {
      expect(frases(v).filter((f) => daReferencia(f, preco)), quem).toEqual([]);
      // Nem a referência como preço: com a lista, sai de cena.
      expect(frases(v).filter((f) => /na refer[êe]ncia|refer[êe]ncia:? \d/i.test(f)), quem).toEqual([]);
    }
  }, 60_000);

  it("d209c: o piso igual à hora de referência não conta como dizer a referência", async () => {
    const m = await import("./preco-publico-das-mudancas");
    // 3 pessoas a 64 €/h: abaixo do piso, fica fora da lista (só a de 2 conta); o «desde» de 3 é o piso.
    const noPiso = m.precoPublicoDosCandidatos([candidato({ ...TARIFA, precoHora2: 60, precoHora3: 65 })]);
    if (noPiso.tipo !== "parceiros") throw new Error("a lista de exemplo ficou vazia");
    expect(noPiso.desde3?.semIvaCent).toBe(6500);
    const frase = m.precoDaMudancaNaCabeca(noPiso);
    expect(frase).toContain("65,00 € + IVA/h");
    expect(m.dizAHoraOuOMinimoDaReferencia(frase, noPiso)).toBe(false);
    // Sem a lista, o mesmo número continua a ser a referência.
    expect(m.dizAHoraOuOMinimoDaReferencia(frase)).toBe(true);
  });

  it("o cartão do guia em /mudancas lê o preço público, e a referência diz «com 3 pessoas»", async () => {
    const comp = readFileSync(join(RAIZ, "src/components/GuiasDoServico.tsx"), "utf8");
    expect(comp).toContain("artigosDoServico(servico, servico === \"mudancas\" ? await precoPublicoDasMudancas()");
    const { SEM_PARCEIROS } = await import("./preco-publico-das-mudancas");
    const { mudancaNoBlog } = await import("./mudanca-no-blog");
    const b = mudancaNoBlog(SEM_PARCEIROS);
    expect(b.descricaoDoQuantoCusta).toContain("na referência, com 3 pessoas, ");
    expect(b.descricaoDaMargemSul).toContain("(referência com 3 pessoas, ");
  });

  it("e dizem o que a lista dá: o «desde» de 2 e de 3 e um exemplo por tipologia, com a proteção e os km", async () => {
    const { m, preco } = await comALista();
    const { conteudoDoPrecoDasMudancas, descricaoDoPrecoDasMudancas } = await import("./pagina-do-preco-das-mudancas");
    const { mudancaNoBlog } = await import("./mudanca-no-blog");
    const { perguntasFrequentes } = await import("./perguntas-frequentes");
    const { getAllBlogPosts } = await import("./blog-data");
    const desde = m.desdeDaListaEmTexto(preco);
    expect(desde).toContain("com 2 pessoas e desde");
    const t2 = m.exemploDaLista(preco, "T2");
    expect(t2?.comProtecao).toBe(true);
    const doT2 = m.exemploDaListaEmTexto(t2!);
    const exemplos = m.exemplosDaListaNumaFrase(preco)!;
    expect(exemplos).toContain("já com a proteção e os km");
    expect(exemplos).toContain(doT2);

    const pagina = conteudoDoPrecoDasMudancas(preco);
    expect(pagina.resposta).toContain(desde);
    expect(pagina.resposta).toContain(exemplos);
    expect(pagina.tabela.titulo).toBe("Pela lista de hoje, por tipologia");
    expect(pagina.tabela.linhas.length).toBe(6);
    expect(pagina.extras).toBeUndefined();
    expect(pagina.exemplos).toBeUndefined();
    expect(pagina.faqs.find((f) => f.question === "Há um preço mínimo?")?.answer).toContain("(hoje, entre 2 e 4 horas)");

    expect(m.precoDaMudancaNaCabeca(preco)).toContain(desde);
    expect(m.precoDaMudancaPorExtenso(preco)).toContain(exemplos);
    expect(m.precoDaMudancaEmDetalhe(preco)).toContain("Com 3 pessoas, desde ");
    const noBlog = mudancaNoBlog(preco);
    expect(noBlog.paraTerUmaIdeia).toContain(desde);
    expect(noBlog.linhasPorTipologia.length).toBe(6);
    const artigo = getAllBlogPosts(preco).find((a) => a.slug === "quanto-custa-uma-mudanca-em-lisboa")!;
    expect(JSON.stringify(artigo)).toContain(doT2);
    const faq = perguntasFrequentes(preco)
      .flatMap((c) => c.questions)
      .find((q) => q.q === "Quanto custa uma mudança em Lisboa?")!;
    expect(faq.a).toContain(desde);
    expect(faq.a).toContain(exemplos);
    // As descrições que o Google mostra cabem (≤ 155), com e sem parceiros.
    const { SEM_PARCEIROS } = m;
    for (const p of [preco, SEM_PARCEIROS]) {
      const b = mudancaNoBlog(p);
      for (const d of [descricaoDoPrecoDasMudancas(p), b.descricaoDoQuantoCusta, b.descricaoDaMargemSul]) {
        expect(d.length, d).toBeLessThanOrEqual(155);
        expect(d.length, d).toBeGreaterThan(60);
      }
    }
  });

  it("com a lista vazia, a referência só na frase que diz «referência»", async () => {
    const { SEM_PARCEIROS } = await import("./preco-publico-das-mudancas");
    const { daReferencia, textos } = await oQueSePublica(SEM_PARCEIROS);
    let ditas = 0;
    for (const [quem, v] of Object.entries(textos)) {
      // A tabela, os extras e os exemplos de /precos/mudancas dizem «referência» no título do bloco.
      const lido =
        quem === "a página /precos/mudancas"
          ? (v as [Record<string, unknown>, string]).map((x) => (typeof x === "string" ? x : { resposta: x.resposta, faqs: x.faqs, caixa: x.caixa }))
          : v;
      for (const f of frases(lido).filter((l) => daReferencia(l))) {
        ditas += 1;
        expect(f, quem).toMatch(/refer[êe]ncia/i);
      }
    }
    expect(ditas).toBeGreaterThan(4);
    const { conteudoDoPrecoDasMudancas } = await import("./pagina-do-preco-das-mudancas");
    const pagina = conteudoDoPrecoDasMudancas(SEM_PARCEIROS);
    for (const titulo of [pagina.tabela.titulo, pagina.extras?.titulo, pagina.exemplos?.intro]) {
      expect(titulo).toMatch(/refer[êe]ncia/i);
    }
  }, 60_000);

  it("o passo 2 do simulador diz o número do cartão do passo 3: com a proteção e os km", async () => {
    const { m, preco } = await comALista();
    const { cartaoDoParceiro, horasDaMudanca, faixaEmTexto } = await import("./lista-de-parceiros-da-mudanca");
    const { estimativaDaMudanca } = await import("./preco-de-referencia");
    const { orcamentoDaMudanca, pessoasParaACasa } = await import("./tabela-das-mudancas");
    for (const tipologia of ["T1", "T2", "T3"] as const) {
      const ctx = { tipologia, desmontagem: false, pessoas: 2 as const, kmPercurso: 0, formaDePagamento: "na_plataforma" as const, cidade: null };
      // O cartão mais barato do passo 3, para a mesma casa.
      const cartao = cartaoDoParceiro(candidato(), ctx, "x")!;
      expect(cartao.protecao.linhas.length).toBeGreaterThan(0);
      const doPasso2 = m.estimativaPelaLista(preco, tipologia, false)!;
      expect(doPasso2.minimo).toEqual({ semIvaCent: cartao.estimativa.minimo.semIvaCent, comIvaCent: cartao.estimativa.minimo.comIvaCent });
      expect(doPasso2.maximo).toEqual({ semIvaCent: cartao.estimativa.maximo.semIvaCent, comIvaCent: cartao.estimativa.maximo.comIvaCent });
      const frase = estimativaDaMudanca(
        orcamentoDaMudanca({ tipologia, protecao: true }),
        preco,
        { horas: horasDaMudanca(tipologia, false, 2), pessoas: pessoasParaACasa(tipologia, 2) },
        { tipologia, desmontagem: false },
      );
      expect(frase).toContain(faixaEmTexto(cartao.estimativa.minimo, cartao.estimativa.maximo));
      expect(frase).toContain("com a proteção e os km mínimos dele");
      expect(frase).not.toContain("sem o material");
    }
    // A rota pública leva as estimativas (sem dizer quantos parceiros há), e o simulador lê-as inteiras.
    const paraFora = JSON.parse(JSON.stringify(m.precoPublicoParaFora(preco)));
    expect(m.precoPublicoDeFora(paraFora)).toEqual({ ...preco, parceiros: 1 });
    expect(Object.keys(paraFora)).not.toContain("parceiros");
    expect(m.precoPublicoDeFora({ tipo: "parceiros" })).toEqual(m.SEM_PARCEIROS);
    expect(m.precoPublicoDeFora(null)).toEqual(m.SEM_PARCEIROS);
    const simulador = readFileSync(join(RAIZ, "src/app/simulador/SimulatorThreePhaseForm.tsx"), "utf8");
    expect(simulador).toContain("setPrecoDasMudancas(precoPublicoDeFora(p))");
    expect(readFileSync(join(RAIZ, "src/app/api/mudancas/preco-publico/route.ts"), "utf8")).toContain("precoPublicoParaFora(preco)");
  });

  it("o motor estima pela lista quando há parceiros, e pela referência (dita como referência) com a lista vazia", async () => {
    const { m, preco } = await comALista();
    const { mensagemDaMudanca } = await import("./pricing-helper");
    const t2 = m.estimativaPelaLista(preco, "T2", false)!;
    m.lembrarPrecoPublico(preco);
    try {
      const msg = mensagemDaMudanca(t2, 6, 0, 0);
      expect(msg).toContain(m.desdeDaListaEmTexto(preco));
      expect(msg).toContain(m.exemploDaListaEmTexto(t2));
      expect(m.dizAHoraOuOMinimoDaReferencia(msg)).toBe(false);
    } finally {
      m.lembrarPrecoPublico(m.SEM_PARCEIROS);
    }
    const naReferencia = mensagemDaMudanca(null, 6, 360, 442.8);
    expect(naReferencia).toContain(m.NA_REFERENCIA_DA_MUDANCA);
    expect(naReferencia).toContain("Estimativa na referência");
    const fonte = readFileSync(join(RAIZ, "src/lib/pricing-helper.ts"), "utf8");
    expect(fonte).toContain("mudancaPelaLista = estimativaPelaLista(precoPublicoConhecido(), tipologiaDaMudanca(input), desmontagemNaMudanca(input));");
    expect(fonte).not.toContain("por hora (mínimo ${MINIMO_DE_HORAS} h)");
    expect(fonte).not.toContain("Mínimo de mudança aplicado:");
  });

  it("numa negociação com tarifa congelada, o mínimo é o do parceiro — nunca «mínimo 3 horas» fixo", async () => {
    const { congelarTarifa } = await import("./conta-da-mudanca");
    const h = await import("./horas-do-trabalho");
    const { legendaDaContraproposta } = await import("./frase-da-contraproposta");
    const { SAO_PRECOS_POR_HORA_DO_PARCEIRO, mensagemDasPropostas } = await import("./mensagem-das-propostas");
    const { textosDoPrecoPorHora } = await import("./pedido-para-a-app");
    const { MINIMO_DE_HORAS } = await import("./tabela-das-mudancas");
    const MINIMO_FIXO = new RegExp(`m[íi]nimo (?:de )?${MINIMO_DE_HORAS} horas`, "i");
    for (const minimoHoras of [1, 3, 4, 5]) { // d192: nunca o da casa (2), que é o que se procura
      const tarifaCongeladaJson = JSON.stringify(congelarTarifa({ ...TARIFA, minimoHoras }));
      expect(h.minimoDoParceiro({ tarifaCongeladaJson })).toBe(minimoHoras);
      const dito = `mínimo ${minimoHoras} ${minimoHoras === 1 ? "hora" : "horas"}`;
      const textos = [
        h.porHoraParaOCliente({ semIva: 55, total: 67.65, ivaIncluido: true }, minimoHoras),
        h.precoPorHoraParaOCliente(55, 6, { cliente: 0, profissional: 0 }, "iva_incluido", minimoHoras).porHora,
        h.regraDasHoras(minimoHoras),
        legendaDaContraproposta({ porHora: true, ivaIncluido: true, minimoHoras }),
        legendaDaContraproposta({ porHora: true, ivaIncluido: false, minimoHoras }),
        textosDoPrecoPorHora(55, {
          taxaCliente: 0,
          semFactura: 0,
          criadaEm: new Date("2026-11-11T10:00:00Z"),
          horasPrevistas: 6,
          horas: { tarifaCongeladaJson },
        } as never).detalhe ?? "",
        SAO_PRECOS_POR_HORA_DO_PARCEIRO,
      ];
      for (const t of textos) expect(t, t).not.toMatch(MINIMO_FIXO);
      expect(textos[0]).toContain(dito);
      expect(textos[3]).toContain(`(${dito})`);
      expect(textos[5]).toContain(dito);
    }
    // Sem tarifa congelada (os outros trabalhos por hora), o mínimo da casa continua.
    expect(h.minimoDoParceiro({ tarifaCongeladaJson: null })).toBeNull();
    expect(h.porHoraParaOCliente({ semIva: 50, total: 61.5, ivaIncluido: true })).toMatch(MINIMO_FIXO);
    expect(h.REGRA_DAS_HORAS).toBe(h.regraDasHoras());
    // A mensagem das propostas: com a lista, o mínimo de cada parceiro.
    const base = { nomeCliente: "Ana", servico: "mudança", cidade: "Lisboa", propostas: [], base: "hora" as const };
    expect(mensagemDasPropostas({ ...base, mudancaDaLista: true })).not.toMatch(MINIMO_FIXO);
    // Quem lê a tarifa congelada para o dizer.
    const app = readFileSync(join(RAIZ, "src/lib/pedido-para-a-app.ts"), "utf8");
    expect(app).toContain("const minimoDaTarifa = minimoDoParceiro(h);");
    expect(app).toContain("regraTexto: regraDasHoras(minimoDaTarifa),");
    for (const f of ["src/app/pedido/[token]/PropostasRecebidas.tsx", "src/lib/pedidos-do-cliente.ts"]) {
      expect(readFileSync(join(RAIZ, f), "utf8"), f).toMatch(/legendaDaContraproposta\(\{[^}]*minimoHoras: /);
    }
    const painel = readFileSync(join(RAIZ, "src/components/admin/AdminNegociacoesPanel.tsx"), "utf8");
    // d88: a mensagem do orçamento da Mesa saiu para `texto-do-orcamento-da-mesa.ts` (a mesma da Vitória).
    const doOrcamento = readFileSync(join(RAIZ, "src/lib/texto-do-orcamento-da-mesa.ts"), "utf8");
    expect((painel + doOrcamento).match(/mudancaDaLista: p\.negociacoes\.some/g)?.length).toBe(2);
  });

  it("o «Reenviar ao profissional» diz a hora dele, congelada, como o primeiro aviso", async () => {
    const { congelarTarifa } = await import("./conta-da-mudanca");
    const { horaCongeladaEmEuros } = await import("./mudanca-escolhida-pelo-cliente");
    const json = JSON.stringify(congelarTarifa(TARIFA));
    expect(horaCongeladaEmEuros(json, 2)).toBe(TARIFA.precoHora2);
    expect(horaCongeladaEmEuros(json, 3)).toBe(TARIFA.precoHora3);
    expect(horaCongeladaEmEuros(null, 2)).toBeNull();
    const rota = readFileSync(join(RAIZ, "src/app/api/admin/negociacoes/reenviar/route.ts"), "utf8").replace(/\s+/g, " ");
    expect(rota).toContain("await tarifaCongeladaDaNegociacao(alvo.id, alvo.providerId)");
    expect(rota).toContain("horaCongelada = horaCongeladaEmEuros(congelada?.tarifaCongeladaJson, congelada?.pessoasEscolhidas);");
    // O valor de partida do pedido só quando a negociação não é de uma mudança escolhida.
    expect(rota).toContain("const minimo = eDaLista ? horaCongelada : pedido.valorDesejadoCliente != null");
  });

  it("o preço público lê-se outra vez quando um parceiro grava a tarifa, e o blog e a FAQ lêem-no", () => {
    const rota = readFileSync(join(RAIZ, "src/app/api/profissionais/tarifas-mudancas/route.ts"), "utf8");
    const gravar = rota.indexOf("await gravarTarifaDasMudancas(");
    expect(gravar).toBeGreaterThan(0);
    expect(rota.indexOf('revalidateTag("preco-publico-das-mudancas")', gravar)).toBeGreaterThan(gravar);
    expect(readFileSync(join(RAIZ, "src/lib/ler-preco-publico-das-mudancas.ts"), "utf8")).toContain('tags: ["preco-publico-das-mudancas"]');
    for (const f of ["src/app/blog/[slug]/page.tsx", "src/app/blog/page.tsx", "src/app/faq/page.tsx"]) {
      const fonte = readFileSync(join(RAIZ, f), "utf8");
      expect(fonte, f).toContain("precoPublicoDasMudancas()");
      expect(fonte, f).toContain("export const revalidate = 3600;");
    }
  });

  it("a taxa das mudanças só da fonte única, e a ajuda e o «Como funciona» dizem-na de lá", async () => {
    const t = await import("./taxas-plataforma");
    const { REGRAS_DAS_MUDANCAS, TAXA_DAS_MUDANCAS } = await import("./conta-da-mudanca");
    const { perguntasDoProfissional } = await import("./ajuda-plataforma");
    const PERGUNTAS_DO_PROFISSIONAL = perguntasDoProfissional(null, new Date(0));
    const { comissaoEmPalavras } = await import("./como-funciona-para-o-profissional");
    expect(TAXA_DAS_MUDANCAS).toBe(t.TAXA_DAS_MUDANCAS);
    expect(REGRAS_DAS_MUDANCAS.taxa).toBe(t.TAXA_DAS_MUDANCAS);
    expect(t.TAXA_DAS_MUDANCAS_EM_FRASE).toContain(t.TAXA_DAS_MUDANCAS_EM_PONTOS);
    expect(t.TAXA_DAS_MUDANCAS_EM_PONTOS).toBe(`${String(Math.round(t.TAXA_DAS_MUDANCAS * 10000) / 100).replace(".", ",")} %`);
    expect(t.TAXA_DAS_MUDANCAS_EM_FRASE).toContain("só sobre as horas e os km");
    expect(t.TAXA_DAS_MUDANCAS_EM_FRASE).toContain("o material que fornecer não leva taxa");
    // Um sítio só: em src/, mais ninguém lhe dá um valor.
    const quemADefine = FONTES.filter((f) => f.startsWith("src/") && !f.endsWith(".test.ts")).filter((f) =>
      /\bTAXA_DAS_MUDANCAS\s*(?::[^=]+)?=\s*[\d.]/.test(readFileSync(join(RAIZ, f), "utf8")),
    );
    expect(quemADefine).toEqual(["src/lib/taxas-plataforma.ts"]);
    // A ajuda (com e sem a taxa das Configs) e o «Como funciona».
    const taxas = { cliente: 0, profissional: t.TAXA_TOTAL };
    const quantoLeva = (lista: Array<{ pergunta: string; resposta: string }>) => lista.find((p) => p.pergunta === "Quanto é que a CLYON leva?")?.resposta;
    expect(quantoLeva(perguntasDoProfissional(taxas))).toContain(t.TAXA_DAS_MUDANCAS_EM_FRASE);
    // A lista que a app CLYON Pro traz consigo diz a regra sem o número (como a taxa das negociações).
    expect(quantoLeva(PERGUNTAS_DO_PROFISSIONAL)).toContain(t.TAXA_DAS_MUDANCAS_SEM_NUMERO);
    expect(t.TAXA_DAS_MUDANCAS_SEM_NUMERO).not.toMatch(/\d\s?%/);
    expect(t.TAXA_DAS_MUDANCAS_SEM_NUMERO).toContain("só sobre as horas e os km");
    expect(comissaoEmPalavras(taxas, "iva_incluido").nasMudancas).toBe(t.TAXA_DAS_MUDANCAS_EM_FRASE);
    // d216: a quem se candidata, a mesma regra sem o número (as percentagens só no pedido oferecido).
    expect(t.TAXA_DAS_MUDANCAS_PARA_CANDIDATOS).not.toMatch(/\d\s?%/);
    expect(t.TAXA_DAS_MUDANCAS_PARA_CANDIDATOS).toContain("só sobre as horas e os km");
    for (const f of ["src/app/profissionais/page.tsx", "src/app/quero-ser-parceiro/page.tsx"]) {
      expect(readFileSync(join(RAIZ, f), "utf8"), f).toContain("{TAXA_DAS_MUDANCAS_PARA_CANDIDATOS}");
    }
  });

  it("a tabela das páginas: com parceiros, os exemplos da lista; a de referência só com a lista vazia", () => {
    const t = readFileSync(join(RAIZ, "src/components/mudancas/TabelaDasMudancas.tsx"), "utf8").replace(/\s+/g, " ");
    expect(t).toContain('{!compacta && preco.tipo !== "parceiros" && ( <> <h3 className="mt-6 text-sm font-semibold text-slate-900">A tabela de referência</h3>');
    expect(t).toContain("Pela lista de hoje, por tipologia");
    expect(t).toContain("preco.desde3 && (");
    expect(readFileSync(join(RAIZ, "src/app/mudancas/[cidade]/page.tsx"), "utf8")).toContain("{precoDaMudancaEmDetalhe(preco)}");
  });
});

/*
 * d51 (16-11-2026) — TRÊS REGRAS NOVAS.
 *  1) O IVA pelo regime do parceiro: «com IVA incluído» como regra geral só com a
 *     condição — a frase é `NA_PROPOSTA_COM_IVA`; sem ela, a regra s chumba
 *     (`palavras-do-modelo-antigo.ts`, «com IVA incluído, sem condição»).
 *  2) As mudanças não têm «preço fechado antes de começar»: combina-se o preço por
 *     hora, e o valor final é a conta da folha do dia, que o cliente valida.
 *  3) A inicial não mostra testemunhos com «mesmo dia» (lê-se como promessa).
 */
describe("d51) o IVA pelo regime, as mudanças sem «preço fechado» e a inicial sem «mesmo dia»", () => {
  it("1) a regra apanha o «com IVA incluído» geral e deixa a frase com a condição", () => {
    expect(falaDoModeloAntigo("Cada proposta mostra o preço já com a taxa da plataforma e com IVA incluído.", "cliente")).not.toBeNull();
    expect(falaDoModeloAntigo("Cada uma com preço fechado, com IVA incluído, antes de haver trabalho nenhum.", "cliente")).not.toBeNull();
    expect(falaDoModeloAntigo("Propõe o seu valor, sem IVA, e o cliente vê-o com IVA incluído.", "todos")).not.toBeNull();
    expect(falaDoModeloAntigo(NA_PROPOSTA_COM_IVA, "cliente")).toBeNull();
    expect(NA_PROPOSTA_COM_IVA).toMatch(/isento, conforme o regime do parceiro/);
    // O valor de UMA negociação diz o que ela é, e fica.
    expect(falaDoModeloAntigo("Valor com IVA incluído. Recebe fatura.", "cliente")).toBeNull();
    for (const f of [
      "src/app/page.tsx",
      "src/app/contactos/page.tsx",
      "src/lib/como-funciona.ts",
      "src/lib/blog-data.ts",
      "src/app/plataforma/pedir/components/ValoresEFaturacao.tsx",
      "src/lib/textos-do-pedido.ts",
      "src/app/termos/page.tsx",
    ]) {
      expect(readFileSync(join(RAIZ, f), "utf8"), f).toContain("NA_PROPOSTA_COM_IVA");
      expect(ACHADOS.filter((a) => a.ficheiro === f && a.regra === "s-modelo-antigo"), f).toEqual([]);
    }
  });

  it("1) o 2.º passo do «Pedido enviado» no modelo novo diz a condição", async () => {
    const { tresPassosDepoisDeEnviar } = await import("./textos-do-pedido");
    expect(tresPassosDepoisDeEnviar(new Date("2026-11-16T12:00:00Z"))[1].texto).toContain(NA_PROPOSTA_COM_IVA);
  });

  it("2) nenhuma página nem texto das mudanças diz «preço fechado»", async () => {
    const DAS_MUDANCAS = FONTES.filter(
      (f) => f.startsWith("src/app/mudancas/") || f.startsWith("src/components/mudancas/") || /^src\/lib\/[^/]*mudanc[^/]*\.ts$/.test(f),
    ).filter((f) => !f.endsWith(".test.ts"));
    expect(DAS_MUDANCAS).toContain("src/app/mudancas/[cidade]/page.tsx");
    expect(DAS_MUDANCAS).toContain("src/app/mudancas/page.tsx");
    const fechado = /pre[çc]o (fica |j[áa] )?fechad[oa]|fica fechad[oa] antes/i;
    const achados = DAS_MUDANCAS.flatMap((f) =>
      lerFicheiro(f).textos.filter((t) => fechado.test(t.texto)).map((t) => `${f}:${t.linha} ${t.texto.slice(0, 80)}`),
    );
    expect(achados).toEqual([]);
    const { O_PRECO_DA_MUDANCA_COMBINA_SE } = await import("./modelo-da-mudanca");
    expect(O_PRECO_DA_MUDANCA_COMBINA_SE).toBe("Preço por hora combinado antes, e a conta da folha do dia validada por si");
    expect(readFileSync(join(RAIZ, "src/app/mudancas/[cidade]/page.tsx"), "utf8")).toContain("{O_PRECO_DA_MUDANCA_COMBINA_SE}");
  });

  it("3) a inicial não mostra testemunhos com «mesmo dia»", async () => {
    const { TESTEMUNHOS_DA_INICIAL, FALA_DO_MESMO_DIA } = await import("./testemunhos-da-inicial");
    const mesmoDia = PROMESSAS.find(({ foraDe }) => foraDe === "src/lib/reviews-data.ts")!;
    expect(TESTEMUNHOS_DA_INICIAL.length).toBeGreaterThan(10);
    for (const r of TESTEMUNHOS_DA_INICIAL) {
      expect(mesmoDia.re.test(r.text), r.name).toBe(false);
      expect(FALA_DO_MESMO_DIA.test(r.text), r.name).toBe(false);
    }
    expect(FALA_DO_MESMO_DIA.test("Responderam rápido, vieram no mesmo dia e resolveram tudo.")).toBe(true);
    const desfile = readFileSync(join(RAIZ, "src/components/DesfileDeAvaliacoes.tsx"), "utf8");
    expect(desfile).toContain("TESTEMUNHOS_DA_INICIAL.map(");
    expect(desfile).not.toMatch(/from "@\/lib\/reviews-data"/);
    expect(readFileSync(join(RAIZ, "src/app/page.tsx"), "utf8")).toContain("<DesfileDeAvaliacoes />");
  });
});

/*
 * d61) O CUSTO REAL DO TRABALHO, UMA SÓ CONTA — 16-11-2026 (fase a, modo sombra).
 *
 * O motor de custos vive em custo-do-trabalho.ts: os minutos (`TEMPOS_DO_MOTOR`),
 * as chaves das Configs da categoria «motor» e a função `custoDoTrabalho`.
 * Nenhum outro ficheiro as lê para fazer contas: só a definição das chaves
 * (simulator-settings.ts), o ecrã das Configs que as mostra, e quem prepara a
 * entrada e grava o resultado. E o `custoJson` (a conta interna, com custos e
 * margens) só passa pela base, pelo servidor do motor e pela Mesa — nunca por
 * uma rota ou um ecrã do cliente, da app de cliente ou do parceiro.
 */
describe("d61) o custo do trabalho só em custo-do-trabalho.ts", () => {
  const CHAVES_DO_MOTOR =
    /\b(consumo_l_100km|desgaste_por_km|custo_hora_equipa_[123]|motor_[a-z_]+|moveis_carga_adicional_fator|deposicao_(valorsul|amarsul|provisoria)_eur_t|deposicao_minimo_por_entrega|portagem_ponte_[a-z_0-9]+)\b/;
  const ONDE_AS_CHAVES_PODEM_ESTAR = new Set([
    "src/lib/custo-do-trabalho.ts",
    "src/lib/simulator-settings.ts",
    "src/components/admin/LegacyAdminClient.tsx",
  ]);
  const ONDE_O_MOTOR_PODE_SER_CHAMADO = new Set([
    "src/lib/custo-do-trabalho.ts",
    "src/lib/custo-do-trabalho-do-pedido.ts",
    "src/lib/custo-do-trabalho-no-servidor.ts",
  ]);
  const ONDE_O_CUSTO_JSON_PODE_ESTAR = new Set([
    "src/lib/db.ts",
    // A decisão da anonimização (d32): fica — não tem dados de pessoas.
    "src/lib/regras-novas-da-retencao.ts",
    "src/lib/custo-do-trabalho.ts",
    "src/lib/custo-do-trabalho-no-servidor.ts",
  ]);
  const semComentarios = (f: string) =>
    readFileSync(join(RAIZ, f), "utf8")
      .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, "")
      .replace(/^[ \t]*\/\/.*$/gm, "");

  it("as chaves do motor só na fonte, na definição e no ecrã das Configs", () => {
    const fora = FONTES.filter((f) => !ONDE_AS_CHAVES_PODEM_ESTAR.has(f) && CHAVES_DO_MOTOR.test(semComentarios(f)));
    expect(fora).toEqual([]);
  });

  it("os minutos do motor e a conta só em custo-do-trabalho.ts (e em quem a chama para gravar)", () => {
    const tempos = FONTES.filter((f) => f !== "src/lib/custo-do-trabalho.ts" && /\bTEMPOS_DO_MOTOR\b/.test(semComentarios(f)));
    expect(tempos).toEqual([]);
    const chamam = FONTES.filter((f) => !ONDE_O_MOTOR_PODE_SER_CHAMADO.has(f) && /\bcustoDoTrabalho\s*\(/.test(semComentarios(f)));
    expect(chamam).toEqual([]);
  });

  it("o custoJson nunca sai para o cliente nem para o parceiro", () => {
    const fora = FONTES.filter((f) => !ONDE_O_CUSTO_JSON_PODE_ESTAR.has(f) && /\bcustoJson\b/.test(semComentarios(f)));
    expect(fora).toEqual([]);
  });

  it("a regra apanha o que devia apanhar", () => {
    expect(CHAVES_DO_MOTOR.test("mapa.desgaste_por_km * km")).toBe(true);
    expect(CHAVES_DO_MOTOR.test("mapa.custo_hora_equipa_2")).toBe(true);
    expect(CHAVES_DO_MOTOR.test("custo_hora_pessoa")).toBe(false);
  });
});

/*
 * d63) NENHUM «DESDE» PÚBLICO ABAIXO DO MÍNIMO DO MOTOR — 17-11-2026 (o CEO e o
 * dono). Depois da d60 o site ainda dizia «monos 30 – 100 €» e «esvaziamento desde
 * 250 €», números que o motor já não cobrava: a recolha mínima são 60 € e o T0/T1
 * começa nos 260 €. Um «desde» que o motor nunca dá é uma promessa que não se
 * cumpre. Aqui o motor corre de verdade (`calculateFastEstimate`, como a rota do
 * pedido o chama) com o pedido MAIS PEQUENO de cada serviço, e o «desde» publicado
 * (o `minimo` de `PRECOS`, cada linha das grelhas) não pode ficar abaixo do que ele
 * dá. Cada serviço de `PRECOS` está numa de duas listas — com o pedido mais pequeno,
 * ou fora do motor com o motivo —, e um serviço novo sem lista chumba.
 */
describe("d63: nenhum «desde» público abaixo do mínimo do motor", () => {
  type Pedido = Record<string, unknown>;
  const NO_RES_DO_CHAO: Pedido = { floor: "rés-do-chão", parkingDistance: "door" };

  /** O pedido mais pequeno de cada serviço, como o simulador o grava. */
  const MAIS_PEQUENO: Record<string, Pedido[]> = {
    recolha_moveis: [{ movelMode: "item", movelItemsPequeno: 1 }],
    // Com a peça contada e sem ela (a faixa do motor).
    recolha_monos: [{ movelItemsPequeno: 1 }, { description: "um colchão" }, {}],
    recolha_entulho: [{ entulho: "chao", entulhoVolume: "ate1" }],
    esvaziamento_casa: [{ tipologia: "T0/T1" }],
    esvaziamento_apartamento: [{ tipologia: "T0/T1" }],
    esvaziamento_garagem: [{ volumeTier: "carrinha", acessoDoEspaco: "rua" }],
    esvaziamento_sotao: [{ volumeTier: "carrinha", acessoDoEspaco: "rua" }],
    esvaziamento_cave: [{ volumeTier: "carrinha", acessoDoEspaco: "rua" }],
    // d132: uma peça pequena a montar (abaixo do mínimo), e sem peças (o «desde»).
    montagem_moveis: [{ operacaoDaMontagem: "montar", pecasDaMontagem: { pequena: 1 } }, { operacaoDaMontagem: "desmontar", pecasDaMontagem: { pequena: 1 } }, {}],
  };

  /** Fora desta comparação, e porquê. */
  const FORA_DO_MOTOR: Record<string, string> = {
    // A mudança compara-se à parte, equipa a equipa (abaixo): o «desde» do cartão é o de 2 pessoas.
    mudanca: "equipa a equipa, no teste seguinte",
    // O motor ainda não lê a grelha da manutenção (`MANUTENCAO_POR_TIPO`): dá a conta geral. A R12 e o
    // simulador dão a grelha (o «desde» é o mínimo dela), e o preço é o da proposta do parceiro.
    manutencao_casa: "o motor não tem a grelha da manutenção (a R12 tem)",
    jardinagem: "fora do simulador e do Google desde 25-10-2026",
  };

  async function oMotor(servico: string, pedido: Pedido) {
    const { calculateFastEstimate, camposDoPedidoParaOMotor } = await import("./pricing-helper");
    const { camposDaCategoriaParaGravar } = await import("./pedido-por-categoria");
    const o: Pedido = { serviceType: servico, ...NO_RES_DO_CHAO, ...pedido };
    const gravado = { ...o, ...camposDaCategoriaParaGravar(o) };
    const e = await calculateFastEstimate({
      serviceType: servico,
      description: (gravado.description as string | undefined) ?? "",
      floor: gravado.floor as string | undefined,
      hasElevator: gravado.hasElevator as string | undefined,
      parkingDistance: gravado.parkingDistance as string | undefined,
      tipologia: gravado.tipologia as string | undefined,
      distanceFromBase: { distanceKm: 5 },
      ...camposDoPedidoParaOMotor(gravado),
    } as never);
    const valores = [e.estimatedPriceWithoutVat, e.estimateMinWithoutVat].filter((v): v is number => typeof v === "number" && v > 0);
    return Math.min(...valores);
  }

  async function minimoDoMotor(servico: string, pedidos: Pedido[]) {
    let m = Infinity;
    for (const p of pedidos) m = Math.min(m, await oMotor(servico, p));
    return m;
  }

  it("cada serviço de PRECOS tem o pedido mais pequeno, ou o motivo de ficar de fora", async () => {
    const { PRECOS } = await import("./precos-publicos");
    const semLista = Object.keys(PRECOS).filter((s) => !(s in MAIS_PEQUENO) && !(s in FORA_DO_MOTOR));
    expect(semLista).toEqual([]);
    expect(Object.keys(MAIS_PEQUENO).filter((s) => s in FORA_DO_MOTOR)).toEqual([]);
  });

  it("o número de cada etiqueta «desde N €» é o mínimo que ela declara", async () => {
    const { PRECOS } = await import("./precos-publicos");
    const errados = Object.entries(PRECOS).flatMap(([s, p]) => {
      const m = /^desde (\d[\d ]*)\s?€/.exec(p.etiqueta);
      return m && Number(m[1].replace(/ /g, "")) !== p.minimo ? [`${s}: «${p.etiqueta}» com minimo ${p.minimo}`] : [];
    });
    expect(errados).toEqual([]);
  });

  it("o «desde» de cada serviço não fica abaixo do que o motor dá ao pedido mais pequeno", async () => {
    const { PRECOS } = await import("./precos-publicos");
    const abaixo: string[] = [];
    for (const [servico, pedidos] of Object.entries(MAIS_PEQUENO)) {
      const publico = PRECOS[servico]?.minimo;
      expect(publico, servico).toBeTypeOf("number");
      const motor = await minimoDoMotor(servico, pedidos);
      expect(Number.isFinite(motor), servico).toBe(true);
      if ((publico as number) < motor) abaixo.push(`${servico}: «desde ${publico} €» e o motor nunca dá menos de ${motor} €`);
    }
    expect(abaixo).toEqual([]);
  }, 120_000);

  it("nem cada linha das grelhas: as tipologias do esvaziamento, a garagem, o sótão e a cave, os 10 sacos", async () => {
    const { ESVAZIAMENTO_POR_TIPOLOGIA, ESVAZIAMENTO_POR_ESPACO, ENTULHO_ATE_10_SACOS } = await import("./precos-publicos");
    const abaixo: string[] = [];
    for (const t of ESVAZIAMENTO_POR_TIPOLOGIA) {
      const motor = await minimoDoMotor("esvaziamento_casa", [{ tipologia: t.chave }]);
      if (t.minimo < motor) abaixo.push(`${t.tipo}: desde ${t.minimo} € e o motor ${motor} €`);
    }
    for (const e of ESVAZIAMENTO_POR_ESPACO) {
      const motor = await minimoDoMotor(e.servico, [{ volumeTier: "carrinha", acessoDoEspaco: "rua" }]);
      if (e.faixas.carrinha.de < motor) abaixo.push(`${e.espaco}: desde ${e.faixas.carrinha.de} € e o motor ${motor} €`);
    }
    const sacos = await minimoDoMotor("recolha_entulho", [{ entulho: "ensacado", tipoDeSaco: "pequeno", quantidade: 1 }]);
    if (ENTULHO_ATE_10_SACOS.minimo < sacos) abaixo.push(`10 sacos: desde ${ENTULHO_ATE_10_SACOS.minimo} € e o motor ${sacos} €`);
    expect(abaixo).toEqual([]);
  }, 120_000);

  it("a mudança, equipa a equipa: o mínimo de 3 pessoas não fica abaixo do motor, e o de 2 é o da tabela de 2", async () => {
    const t = await import("./tabela-das-mudancas");
    const { PRECOS } = await import("./precos-publicos");
    const { SEM_PARCEIROS, lembrarPrecoPublico } = await import("./preco-publico-das-mudancas");
    lembrarPrecoPublico(SEM_PARCEIROS);
    // O motor, na referência (lista vazia), estima sempre com a equipa de 3.
    const motor = await minimoDoMotor("mudanca", [{ tipologia: "itens" }, { description: "só um sofá" }]);
    expect(t.MINIMO_DA_MUDANCA).toBeGreaterThanOrEqual(motor);
    // O «desde» do cartão é o de 2 pessoas, e diz-se sempre com as pessoas.
    expect(PRECOS.mudanca.minimo).toBe(t.MINIMO_DA_MUDANCA_DUAS_PESSOAS);
    expect(t.MINIMO_DA_MUDANCA_DUAS_PESSOAS).toBe(t.PRECO_POR_HORA_DUAS_PESSOAS * t.MINIMO_DE_HORAS);
    expect(t.MINIMO_DA_MUDANCA_EM_TEXTO).toBe(
      `mínimo ${t.MINIMO_DE_HORAS} horas: ${t.MINIMO_DA_MUDANCA_DUAS_PESSOAS} € + IVA com 2 pessoas, ${t.MINIMO_DA_MUDANCA} € + IVA com ${t.PESSOAS_NA_EQUIPA}`,
    );
    expect(t.MINIMO_DA_MUDANCA_COM_IVA_EM_TEXTO).toMatch(/com IVA\) com 2 pessoas, .+ \+ IVA \(.+ com IVA\) com 3$/);
  }, 120_000);

  it("nenhum mínimo da mudança dito com uma equipa só: as páginas, o blog e a tabela dizem as duas", () => {
    const comAsDuas = ["src/lib/mudanca-no-blog.ts", "src/lib/pagina-do-preco-das-mudancas.ts", "src/components/mudancas/TabelaDasMudancas.tsx"];
    for (const f of comAsDuas) expect(readFileSync(join(RAIZ, f), "utf8"), f).toContain("MINIMO_DA_MUDANCA_COM_IVA_EM_TEXTO");
    // O mínimo de 3 sozinho, interpolado num texto («${MINIMO_DA_MUDANCA} € + IVA»), não volta.
    const sozinho = /\$\{(euros\()?MINIMO_DA_MUDANCA\)?\} ?€? \+ IVA/;
    const fora = FONTES.filter((f) => f !== FONTE_DAS_MUDANCAS && !f.endsWith("o-que-o-site-sabe.ts") && sozinho.test(readFileSync(join(RAIZ, f), "utf8")));
    expect(fora).toEqual([]);
  });

  it("a regra apanha o que devia apanhar (prova com uma grelha a fingir)", () => {
    const sozinho = /\$\{(euros\()?MINIMO_DA_MUDANCA\)?\} ?€? \+ IVA/;
    expect(sozinho.test("na referência, ${MINIMO_DA_MUDANCA} € + IVA")).toBe(true);
    expect(sozinho.test("na referência, ${euros(MINIMO_DA_MUDANCA)} + IVA")).toBe(true);
    expect(sozinho.test("na referência, ${MINIMO_DA_MUDANCA_COM_IVA_EM_TEXTO}")).toBe(false);
    const etiqueta = /^desde (\d[\d ]*)\s?€/.exec("desde 1 300 €");
    expect(Number(etiqueta![1].replace(/ /g, ""))).toBe(1300);
  });
});

/*
 * d70 (17-11-2026): as pessoas a mais na folha da mudança. O preço de cada
 * pessoa acima de 3 vive só em tabela-das-mudancas.ts; ninguém lhe dá outro
 * valor, nem escreve o «13» à mão nas folhas, e a conta passa pela função da
 * fonte.
 */
describe("d70) o preço das pessoas a mais só da fonte", () => {
  it("só tabela-das-mudancas.ts dá um valor a PRECO_POR_PESSOA_A_MAIS_SEM_IVA", () => {
    const quemADefine = FONTES.filter((f) => /\bPRECO_POR_PESSOA_A_MAIS_SEM_IVA\s*(?::[^=]+)?=\s*[\d.]/.test(readFileSync(join(RAIZ, f), "utf8")));
    expect(quemADefine).toEqual([FONTE_DAS_MUDANCAS]);
  });

  it("as folhas não escrevem o 13 à mão: lêem a constante ou a função", () => {
    const FOLHAS = [
      "src/lib/folha-da-mudanca.ts",
      "src/lib/folha-final.ts",
      "src/lib/conta-da-mudanca.ts",
      "src/components/admin/FolhaFinalDaMudanca.tsx",
      "src/components/admin/HorasNaMesa.tsx",
      "src/app/profissionais/painel/FolhaDaMudanca.tsx",
    ];
    const treze = /(?<![\d.,])13(?:[.,]00)?\s*(?:€|euros)|\b1300\b|\+\s*13\b/;
    for (const f of FOLHAS) {
      const t = readFileSync(join(RAIZ, f), "utf8");
      expect(treze.test(t), f).toBe(false);
      if (f !== "src/lib/folha-final.ts") expect(/PRECO_POR_PESSOA_A_MAIS_SEM_IVA|precoDaHoraParaPessoas/.test(t), f).toBe(true);
    }
    expect(treze.test("+ 13 €/h")).toBe(true);
    expect(treze.test("13,00 € + IVA")).toBe(true);
    expect(treze.test("413 €")).toBe(false);
  });
});

/*
 * d5) O MÁXIMO DAS PEÇAS É A PRIMEIRA GRANDE — 18-11-2026 (o CEO e o dono).
 *
 * Desde a d60 a primeira peça grande conta 65 € + IVA e só as seguintes 50 €.
 * A descrição de /precos/recolha-de-monos-e-moveis dizia «15 a 50 € + IVA»
 * (o máximo lido de `PRECO_POR_ITEM.grande`) e a linha «Só algumas peças» do
 * esvaziamento «15 – 50 € / peça». A faixa das peças acaba em
 * `PRECO_MAXIMO_DA_PECA`; ninguém fecha uma faixa que começa nas pequenas com o
 * 50 € das grandes seguintes, nem o escreve à mão («15 a 50 €», «15–50 €»).
 * As linhas de comentário não contam (a regra é ancorada ao início da linha).
 */
const FAIXA_ATE_A_GRANDE_SEGUINTE: RegExp[] = [
  /de:\s*PRECO_POR_ITEM\.pequeno\s*,\s*ate:\s*PRECO_POR_ITEM\.grande\b/,
  /PRECO_POR_ITEM\.pequeno\)?(?:\.replace\([^)]*\))?\}\s*(?:a|até|–|-)\s*\$\{(?:\w+\()*PRECO_POR_ITEM\.grande\b/,
  /(?<![\d.,])15\s?(?:€\s?)?(?:a|até|–|-)\s?50(?:[.,]00)?\s?€/,
];
const SEM_COMENTARIOS = (t: string) =>
  t
    .split(/\r?\n/)
    .filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l))
    .join("\n");

describe("d5) o máximo das peças é a primeira grande (65 €), não o 50 € das seguintes", () => {
  it("nenhuma faixa das peças acaba no 50 €, no código nem escrita à mão", () => {
    const achados: string[] = [];
    for (const f of FONTES) {
      if (FONTES_DE_PRECOS.has(f)) continue;
      const t = SEM_COMENTARIOS(readFileSync(join(RAIZ, f), "utf8"));
      for (const re of FAIXA_ATE_A_GRANDE_SEGUINTE) {
        const m = re.exec(t);
        if (m) achados.push(`${f}: ${m[0]}`);
      }
    }
    expect(achados).toEqual([]);
  });

  it("a descrição dos monos e móveis lê a frase curta da fonte (15 a 65 € + IVA, com o IVA ao lado)", () => {
    const t = readFileSync(join(RAIZ, "src/app/precos/recolha-de-monos-e-moveis/page.tsx"), "utf8");
    expect(t).toMatch(/descricaoQueCabe\(\[\s*`[^`]*\$\{MOVEIS_POR_PECA_CURTO\}/);
    const curto = readFileSync(join(RAIZ, "src/lib/preco-de-referencia.ts"), "utf8");
    expect(curto).toMatch(/MOVEIS_POR_PECA_CURTO = `[^`]*PRECO_MAXIMO_DA_PECA[^`]*comIva\(PRECO_MAXIMO_DA_PECA\)/);
  });

  it("o menu «Soluções» não fala de serviços futuros (a limpeza)", () => {
    const t = SEM_COMENTARIOS(readFileSync(join(RAIZ, "src/components/Header.tsx"), "utf8"));
    expect(t).not.toMatch(/limpeza/i);
  });

  it("a regra apanha o que devia apanhar", () => {
    const apanha = (s: string) => FAIXA_ATE_A_GRANDE_SEGUINTE.some((re) => re.test(s));
    expect(apanha("móveis por peça, ${PRECO_POR_ITEM.pequeno} a ${euros(PRECO_POR_ITEM.grande)} + IVA")).toBe(true);
    expect(apanha('valor: { tipo: "faixa", de: PRECO_POR_ITEM.pequeno, ate: PRECO_POR_ITEM.grande }')).toBe(true);
    expect(apanha("por peça, 15 a 50 € + IVA")).toBe(true);
    expect(apanha("15 – 50 € / peça")).toBe(true);
    expect(apanha("por peça, 15 a 65 € + IVA")).toBe(false);
    expect(apanha("115 a 150 €")).toBe(false);
    expect(apanha("${PRECO_DA_PRIMEIRA_GRANDE} € a primeira e ${PRECO_POR_ITEM.grande} € as seguintes")).toBe(false);
    expect(SEM_COMENTARIOS("// era «15 – 50 € / peça»\nconst x = 1;")).not.toMatch(/50/);
  });
});

/*
 * d7) «É PAGO?» DIZ COM QUEM SE PAGA — d7 (CEO e dono, 19-11-2026). Na mesma
 * página de destino, a FAQ do esvaziamento dizia que se paga ao parceiro e a da
 * recolha (a página do Google Ads) não. Toda a pergunta «… é pago?» de uma FAQ
 * responde com a frase única `PAGA_AO_PARCEIRO_QUE_CONTRATOU`.
 */
const PERGUNTA_E_PAGO = /q:\s*"([^"]* é pag[oa]\?)",\s*a:\s*(`[^`]*`|"[^"]*")/g;
describe("d7) as FAQ «… é pago?» dizem com quem se paga", () => {
  const perguntas: Array<{ f: string; q: string; a: string }> = [];
  for (const f of FONTES) {
    const t = readFileSync(join(RAIZ, f), "utf8");
    for (const m of t.matchAll(PERGUNTA_E_PAGO)) perguntas.push({ f, q: m[1], a: m[2] });
  }

  it("encontra as duas da página de destino", () => {
    const daLanding = perguntas.filter((p) => p.f === "src/app/orcamento-recolha-lisboa/LandingClient.tsx").map((p) => p.q);
    expect(daLanding).toEqual(expect.arrayContaining(["O serviço de recolha é pago?", "O esvaziamento é pago?"]));
  });

  it("todas respondem com PAGA_AO_PARCEIRO_QUE_CONTRATOU", () => {
    expect(perguntas.filter((p) => !p.a.includes("${PAGA_AO_PARCEIRO_QUE_CONTRATOU}")).map((p) => `${p.f}: ${p.q}`)).toEqual([]);
  });
});

/*
 * d2) UM SÓ «DESDE» DAS MUDANÇAS EM TODAS AS PÁGINAS — d2 (CEO e dono, 22-11-2026).
 * A inicial lia 40 €/h da memória da instância e /mudancas 45 €/h da lista de
 * parceiros — e a mesma página mudava de uma visita para a outra. Agora as
 * páginas leem `precoPublicoDasMudancas()` e passam-no às etiquetas; a
 * referência (40 €/h) só com a lista vazia.
 */
describe("d2) o «desde» das mudanças é o da lista de parceiros, em todas as páginas", () => {
  const PAGINAS_DO_DESDE = [
    "src/app/page.tsx",
    "src/app/sobre-nos/page.tsx",
    "src/app/empresas/page.tsx",
    "src/app/contactos/page.tsx",
    "src/app/servicos/page.tsx",
  ];
  const COM_LISTA = {
    tipo: "parceiros" as const,
    parceiros: 3,
    desde: { semIvaCent: 4500, comIvaCent: 5535 },
  };

  it("as 5 páginas leem a lista da base e não a memória da instância", () => {
    for (const f of PAGINAS_DO_DESDE) {
      const t = SEM_COMENTARIOS(readFileSync(join(RAIZ, f), "utf8"));
      expect(t, f).toContain("await precoPublicoDasMudancas()");
      expect(t, f).not.toContain("precoPublicoConhecido");
    }
  });

  it("com a lista cheia nenhuma etiqueta diz a referência de 40 €/h", async () => {
    const { etiquetaDoCartao, etiquetaComOIvaAoLado, comIvaDaEtiqueta } = await import("./preco-de-referencia");
    for (const e of [
      etiquetaDoCartao("mudanca", COM_LISTA),
      etiquetaComOIvaAoLado("mudanca", COM_LISTA),
      comIvaDaEtiqueta("mudanca", COM_LISTA),
    ]) {
      expect(e).toMatch(/45|55,35/);
      expect(e).not.toMatch(/referência|\b40\b/);
    }
    expect(etiquetaComOIvaAoLado("mudanca", COM_LISTA)).toBe("desde 45 €/hora + IVA (55,35 €/hora com IVA)");
  });

  it("com a lista vazia, a referência — dita como referência", async () => {
    const { etiquetaComOIvaAoLado } = await import("./preco-de-referencia");
    expect(etiquetaComOIvaAoLado("mudanca", { tipo: "referencia" })).toMatch(/^referência desde/);
  });

  it("nenhum texto diz «por desde» (a gralha do «por desde 60 €»)", () => {
    const achados: string[] = [];
    for (const f of FONTES) {
      const t = SEM_COMENTARIOS(readFileSync(join(RAIZ, f), "utf8"));
      if (/\bpor desde\b/i.test(t) || t.includes("por ${PRECO_MONOS}")) achados.push(f);
    }
    expect(achados).toEqual([]);
  });
});

/*
 * d132b — 26-11-2026 (o CEO e o dono, «Sim, substitui»). Na mudança, a caixa
 * «Acesso difícil ou desmontagem necessária» somava as horas da desmontagem, e
 * a d132 trouxe o extra «Desmontar e montar no destino» (75 % da soma, pela
 * tabela da montagem): com os dois, a desmontagem cobrava-se duas vezes. A
 * caixa passa a ser só o acesso; a desmontagem conta APENAS pelo extra. Os
 * pedidos antigos (sem a marca) ficam como estavam.
 */
describe("d132b: na mudança, o acesso difícil já não é desmontagem — nunca se cobra duas vezes", () => {
  const PECAS = { roupeiro_2: 1, cama_casal: 1 };
  const MUDANCA = {
    serviceType: "mudanca",
    tipologia: "T2",
    movingDistance: { distanceKm: 10 },
    originAccess: { floor: "2º", hasElevator: "yes", parkingDistance: "door" },
    destinationAccess: { floor: "rés-do-chão", parkingDistance: "door" },
  };
  const comAcessoDificil = {
    ...MUDANCA,
    originAccess: { ...MUDANCA.originAccess, difficultAccess: true },
    destinationAccess: { ...MUDANCA.destinationAccess, difficultAccess: true },
  };

  it("o motor: marcar «acesso difícil» + o extra dá o mesmo que só o extra — a desmontagem conta uma vez", async () => {
    const { calculateFastEstimate } = await import("./pricing-helper");
    const { extraDaDesmontagem } = await import("./tabela-da-montagem");
    const motor = (o: Record<string, unknown>) =>
      calculateFastEstimate({ description: "", ...o, desmontagemSoPelaTabela: true } as Parameters<typeof calculateFastEstimate>[0]);
    const so = await motor({ ...MUDANCA, desmontarPecas: PECAS });
    const os2 = await motor({ ...comAcessoDificil, desmontarPecas: PECAS });
    const nada = await motor(MUDANCA);
    const extra = extraDaDesmontagem("mudanca", PECAS)?.valor ?? 0;
    expect(extra).toBeGreaterThan(0);
    expect(os2.estimatedPriceWithoutVat).toBe(so.estimatedPriceWithoutVat);
    expect(os2.estimatedPriceWithVat).toBe(so.estimatedPriceWithVat);
    // A diferença para a mudança sem nada é só o extra (nenhuma hora a mais).
    expect(Math.round(((so.estimatedPriceWithoutVat ?? 0) - (nada.estimatedPriceWithoutVat ?? 0)) * 100) / 100).toBe(extra);
    expect((await motor(comAcessoDificil)).estimatedPriceWithoutVat).toBe(nada.estimatedPriceWithoutVat);
  });

  it("um pedido antigo (sem a marca) com a caixa marcada fica como estava: soma as horas", async () => {
    const { calculateFastEstimate } = await import("./pricing-helper");
    const motor = (o: Record<string, unknown>) => calculateFastEstimate({ description: "", ...o } as Parameters<typeof calculateFastEstimate>[0]);
    expect((await motor(comAcessoDificil)).estimatedPriceWithoutVat ?? 0).toBeGreaterThan((await motor(MUDANCA)).estimatedPriceWithoutVat ?? 0);
    const { horasPrevistasDaLinha } = await import("./horas-do-trabalho");
    const linha = (o: Record<string, unknown>) => horasPrevistasDaLinha({ serviceType: "mudanca", rawOrderJson: JSON.stringify(o) });
    expect(linha(comAcessoDificil)).toBeGreaterThan(linha(MUDANCA));
    expect(linha({ ...comAcessoDificil, desmontagemSoPelaTabela: true })).toBe(linha(MUDANCA));
    const { corpoDoSimuladorDoSite } = await import("./preco-de-referencia");
    expect(corpoDoSimuladorDoSite(comAcessoDificil as never)?.desmontagem).toBe(true);
    expect(corpoDoSimuladorDoSite({ ...comAcessoDificil, desmontagemSoPelaTabela: true } as never)?.desmontagem).toBeUndefined();
  });

  it("o simulador e a R12: o acesso difícil não muda a estimativa; o extra vai numa linha à parte", async () => {
    const { valorDoSimuladorDoSite } = await import("./preco-de-referencia");
    const v = (o: Record<string, unknown>) => valorDoSimuladorDoSite(o as never);
    expect(v({ ...comAcessoDificil, desmontarPecas: PECAS })).toBe(v({ ...MUDANCA, desmontarPecas: PECAS }));
    expect(v(comAcessoDificil)).toBe(v(MUDANCA));
    const SIM = SEM_COMENTARIOS(readFileSync(join(RAIZ, "src/app/simulador/SimulatorThreePhaseForm.tsx"), "utf8"));
    const i = SIM.indexOf("<PecasADesmontar servico=\"mudanca\"");
    expect(i).toBeGreaterThan(-1);
    const bloco = SIM.slice(i, SIM.indexOf("TabelaDasMudancas compacta", i));
    expect(bloco).not.toContain("difficultAccess");
    expect(SEM_COMENTARIOS(readFileSync(join(RAIZ, "src/app/simulador/components/ParceirosDaMudanca.tsx"), "utf8"))).toMatch(/const desmontagem = false;/);
    expect(readFileSync(join(RAIZ, "src/app/api/mudancas/parceiros/route.ts"), "utf8")).toContain("desmontagem: false");
    expect(readFileSync(join(RAIZ, "src/app/api/cliente/referencia/route.ts"), "utf8")).toContain("desmontagemSoPelaTabela: true");
    expect(readFileSync(join(RAIZ, "src/app/api/simulador/pedido/route.ts"), "utf8")).toMatch(/order\[MARCA_DA_DESMONTAGEM_SO_PELA_TABELA\] = true/);
  });

  it("a caixa diz só o acesso, no simulador e no /plataforma/pedir — e o /plataforma/pedir tem o extra", async () => {
    const { CAIXA_DO_ACESSO_DIFICIL } = await import("./tabela-das-mudancas");
    expect(CAIXA_DO_ACESSO_DIFICIL).not.toMatch(/desmont|montag/i);
    for (const f of ["src/app/simulador/SimulatorThreePhaseForm.tsx", "src/app/plataforma/pedir/FormularioDePedido.tsx"]) {
      const t = readFileSync(join(RAIZ, f), "utf8");
      const i = t.indexOf("function AccessFields(");
      expect(i, f).toBeGreaterThan(-1);
      const caixa = t.slice(i, t.indexOf("function Phase2Location(", i));
      expect(caixa, f).toContain("{CAIXA_DO_ACESSO_DIFICIL}");
      // Sem os comentários (os de JSX também): o que o cliente lê.
      expect(SEM_COMENTARIOS(caixa.replace(/\{\/\*[\s\S]*?\*\/\}/g, "")), f).not.toMatch(/desmontagem/i);
    }
    expect(readFileSync(join(RAIZ, "src/app/plataforma/pedir/FormularioDePedido.tsx"), "utf8")).toContain("<PecasADesmontar servico=\"mudanca\"");
  });

  it("a R7: a mudança já não pergunta o «desmontar sim/não» das horas, e o acesso difícil diz o que é", async () => {
    const { perguntasDoServico } = await import("./simulador-por-categoria");
    const { AJUDA_DO_ACESSO_DIFICIL, tituloDoAcessoDificil } = await import("./tabela-das-mudancas");
    const l = perguntasDoServico("mudanca");
    expect(l.map((p) => p.id)).not.toContain("desmontagem");
    expect(l.some((p) => p.id.startsWith("desmontarPecas."))).toBe(true);
    const o = l.find((p) => p.id === "origem.difficultAccess");
    expect(o?.titulo).toBe(tituloDoAcessoDificil(" na casa de onde sai"));
    expect(o?.ajuda).toBe(AJUDA_DO_ACESSO_DIFICIL);
    for (const p of l) expect(`${p.titulo} ${p.ajuda ?? ""}`, p.id).not.toMatch(/acrescenta de .* h/i);
  });

  it("a Vitória, o modelo e as páginas dizem o mesmo: desmontar e montar à parte, sem horas", async () => {
    const { DESMONTAGEM_NA_MUDANCA, EXTRAS_DA_MUDANCA, tabelaEmLinhas } = await import("./tabela-das-mudancas");
    const { oQueOSiteSabe } = await import("./o-que-o-site-sabe");
    const { regrasDaMudancaParaOModelo, precoPublicoConhecido } = await import("./preco-publico-das-mudancas");
    expect(oQueOSiteSabe(new Date())).toContain(DESMONTAGEM_NA_MUDANCA);
    const modelo = regrasDaMudancaParaOModelo(precoPublicoConhecido());
    expect(modelo).toContain(DESMONTAGEM_NA_MUDANCA);
    expect(modelo).not.toMatch(/soma aos dois extremos/);
    expect(EXTRAS_DA_MUDANCA).not.toMatch(/desmontagem e montagem de móveis pesam nas horas/);
    expect(JSON.stringify(tabelaEmLinhas())).not.toContain("acrescenta horas");
    expect(readFileSync(join(RAIZ, "src/components/mudancas/TabelaDasMudancas.tsx"), "utf8")).toContain("{DESMONTAGEM_NA_MUDANCA}");
  });
});

/*
 * d17 — 29-11-2026 (o CEO e o dono). UM SÓ «DESDE» PARA A MUDANÇA À HORA.
 * Havia três números para o mesmo serviço: 40 €/h no formulário da inicial, 45
 * €/h nas páginas (o parceiro mais barato) e 55 €/h no texto-modelo do selo das
 * 3 h. Agora todos lêem `desdeDaMudanca` (tabela-das-mudancas.ts): com parceiros
 * na lista, o do parceiro mais barato com 2 pessoas e o com IVA ao lado; a
 * referência só com a lista vazia, dita como referência. Este teste chumba um
 * segundo número para a mesma mudança.
 */
describe("d17) um só «desde» para a mudança à hora", () => {
  const COM_LISTA = {
    tipo: "parceiros" as const,
    parceiros: 2,
    desde: { semIvaCent: 4500, comIvaCent: 5535 },
    desde3: { semIvaCent: 6000, comIvaCent: 7380 },
  };
  const VAZIA = { tipo: "referencia" as const };
  type PP = typeof COM_LISTA | typeof VAZIA;

  /** Todos os euros de um texto, como números («45», «55,35 €», «45 €/hora»). */
  const eurosDoTexto = (t: string) =>
    [...t.matchAll(/(?<![\d,.])(\d{1,4}(?:,\d{1,2})?) ?€/g)].map((m) => Number(m[1].replace(",", ".")));
  /** O primeiro número a seguir a «desde» — o «desde» que o texto diz. */
  const primeiroDesde = (t: string) => {
    const m = /desde (\d{1,4}(?:,\d{1,2})?) ?€/i.exec(t);
    if (m) return Number(m[1].replace(",", "."));
    // Sem «desde» (a referência escrita «referência: 40,00 € …»): o primeiro número.
    return eurosDoTexto(t)[0] ?? null;
  };

  async function textosDoDesde(pp: PP): Promise<Record<string, string>> {
    const r = await import("./preco-de-referencia");
    const pub = await import("./preco-publico-das-mudancas");
    const g = await import("./grupos-da-app");
    const t = await import("./tabela-das-mudancas");
    const m = await import("./mudanca-a-hora-sem-valor");
    const textos: Record<string, string | null | undefined> = {
      "cartão (etiquetaDoCartao)": r.etiquetaDoCartao("mudanca", pp),
      "cartão, linha do com IVA": r.comIvaDaEtiqueta("mudanca", pp),
      "cartão com o IVA ao lado": r.etiquetaComOIvaAoLado("mudanca", pp),
      "simulador e app (precoDeReferencia)": r.precoDeReferencia("mudanca", pp),
      "app: desdeCurto": g.desdeCurto("mudanca", pp),
      "app: o grupo «Mudar de casa»": g.gruposDoInicio(pp).find((x) => x.id === "mudar")?.desde,
      "páginas: curto": pub.precoDaMudancaCurto(pp),
      "páginas: título": pub.precoDaMudancaNoTitulo(pp)[0],
      "páginas: descrição": pub.precoDaMudancaNaDescricao(pp),
      "páginas: cabeça": pub.precoDaMudancaNaCabeca(pp),
      "inicial: formulário": t.desdeDaMudancaEmTexto(pp),
      "Mesa: texto-modelo do selo das 3 h": m.textoModeloDoValorDaMudanca(701, pp),
    };
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(textos)) {
      expect(v, k).toBeTruthy();
      out[k] = v as string;
    }
    return out;
  }

  /** O que chumba: o «desde» de um texto que não é o da função, ou um número da referência com a lista cheia. */
  async function doisNumeros(pp: PP, textos: Record<string, string>): Promise<string[]> {
    const { desdeDaMudanca, PRECO_POR_HORA, PRECO_POR_HORA_COM_IVA, PRECO_POR_HORA_DUAS_PESSOAS, PRECO_POR_HORA_DUAS_PESSOAS_COM_IVA } =
      await import("./tabela-das-mudancas");
    const d = desdeDaMudanca(pp);
    const oDesde = [d.semIvaCent / 100, d.comIvaCent / 100];
    const daReferencia = [PRECO_POR_HORA, PRECO_POR_HORA_COM_IVA, PRECO_POR_HORA_DUAS_PESSOAS, PRECO_POR_HORA_DUAS_PESSOAS_COM_IVA];
    const achados: string[] = [];
    for (const [onde, texto] of Object.entries(textos)) {
      const desde = primeiroDesde(texto);
      if (desde == null || !oDesde.includes(desde)) achados.push(`${onde}: «desde ${desde}» em vez de ${oDesde.join(" / ")} — ${texto}`);
      if (pp.tipo === "parceiros") {
        const ref = eurosDoTexto(texto).filter((n) => daReferencia.includes(n) && !oDesde.includes(n));
        if (ref.length > 0) achados.push(`${onde}: a referência (${ref.join(", ")}) com a lista cheia — ${texto}`);
        if (/refer[êe]ncia/i.test(texto)) achados.push(`${onde}: diz «referência» com a lista cheia — ${texto}`);
      } else if (!/refer[êe]ncia/i.test(texto)) {
        achados.push(`${onde}: a lista vazia sem dizer «referência» — ${texto}`);
      }
    }
    return achados;
  }

  it("com parceiros na lista: o mesmo «desde» (45 €/h, 55,35 € com IVA) no cartão, nas páginas, na app e no texto-modelo", async () => {
    expect(await doisNumeros(COM_LISTA, await textosDoDesde(COM_LISTA))).toEqual([]);
  });

  it("com a lista vazia: a referência, sempre a mesma e dita como referência", async () => {
    expect(await doisNumeros(VAZIA, await textosDoDesde(VAZIA))).toEqual([]);
  });

  it("o texto-modelo diz o «desde» da lista, com o IVA ao lado, e o mínimo do parceiro", async () => {
    const { textoModeloDoValorDaMudanca } = await import("./mudanca-a-hora-sem-valor");
    const t = textoModeloDoValorDaMudanca(701, COM_LISTA);
    expect(t).toContain("desde 45,00 € + IVA por hora (55,35 € com IVA) com 2 pessoas");
    expect(t).toContain("o mínimo de horas é o do parceiro");
    expect(t).not.toMatch(/\b(40|55),00 €/);
  });

  it("a regra apanha o que devia apanhar (o formulário da inicial e o selo de antes)", async () => {
    const achados = await doisNumeros(COM_LISTA, {
      "formulário de antes": "referência desde 40 €/hora + IVA",
      "selo de antes": "O valor é de 55 € + IVA por hora (67,65 € com IVA) e paga-se só as horas feitas.",
      "o de hoje": "desde 45 €/hora + IVA (55,35 €/hora com IVA)",
    });
    expect(achados.some((a) => a.startsWith("formulário de antes"))).toBe(true);
    expect(achados.some((a) => a.startsWith("selo de antes"))).toBe(true);
    expect(achados.some((a) => a.startsWith("o de hoje"))).toBe(false);
  });

  it("quem mostra o «desde» lê a função única, e não a hora da tabela à mão", () => {
    const ler = (f: string) => SEM_COMENTARIOS(readFileSync(join(RAIZ, f), "utf8"));
    for (const f of ["src/lib/grupos-da-app.ts", "src/lib/mudanca-a-hora-sem-valor.ts", "src/lib/preco-de-referencia.ts", "src/components/mudancas/TabelaDasMudancas.tsx"]) {
      const t = ler(f);
      expect(t, f).toContain("desdeDaMudanca");
      expect(t, f).not.toMatch(/\bPRECO_POR_HORA_DUAS_PESSOAS\b/);
    }
    expect(ler("src/lib/mudanca-a-hora-sem-valor.ts")).not.toMatch(/\bPRECO_POR_HORA\b/);
    // A inicial passa ao formulário o «desde» do preço público; a Mesa recebe-o da rota.
    expect(ler("src/app/page.tsx")).toContain("desdeDaMudancaEmTexto(pp)");
    expect(ler("src/components/HeroQuoteForm.tsx")).toContain('form.tipoServico === "mudanca" && desdeDaMudanca');
    expect(ler("src/app/api/admin/negociacoes/mudanca-sem-valor/route.ts")).toContain("precoPublicoParaFora(");
    expect(ler("src/components/admin/DoNossoLado.tsx")).toContain("precoPublicoDeFora(d?.precoPublico)");
    expect(ler("src/lib/do-nosso-lado.ts")).toContain("fontes.precoDasMudancas");
    // A app de cliente não escreve o «desde»: lê-o do catálogo do servidor (R7).
    expect(ler("src/lib/catalogo-da-app.ts")).toMatch(/desdeCurto\(c\.id, precoPublicoConhecido\(\)\)/);
    expect(ler("src/app/api/cliente/catalogo/route.ts")).toContain("await precoPublicoDasMudancas()");
  });
});

describe("d157b) a lista de parceiros e o «desde» dão o mesmo valor com IVA para a mesma tarifa", () => {
  it("45 €/h → 55,35 € na lista do WhatsApp, na página, no cartão do simulador e no «desde»", async () => {
    const { desdeDaMudanca } = await import("./tabela-das-mudancas");
    const { precoPublicoDosCandidatos } = await import("./preco-publico-das-mudancas");
    const { cartaoDoParceiro } = await import("./lista-de-parceiros-da-mudanca");
    const { linhaDoParceiro } = await import("./lista-de-parceiros-no-whatsapp");
    const agora = new Date("2026-12-01T11:00:00Z");
    const achados: string[] = [];
    // d209b: acima do piso de 58 €/h (abaixo, o «desde» é o piso — ver d157c).
    for (const hora of [60, 58, 59.5, 61.35, 72.65, 85]) {
      const c = {
        id: 1,
        nome: "Mudanças Exemplo",
        isActive: true,
        estado: "aprovado",
        categorias: ["mudancas"],
        raioKm: 60,
        emiteFatura: true,
        emiteGuiaTransporte: false,
        guiaVerificadaEm: null,
        contaDeTeste: false,
        verificado: true,
        notaMedia: null,
        avaliacoes: 0,
        regimeIva: "normal",
        regimeIvaConfirmadoEm: "2026-11-16T10:00:00Z",
        tarifa: {
          precoHora2: hora,
          precoHora3: hora + 15,
          minimoHoras: 3,
          precoKm: 0.5,
          kmMinimo: 20,
          kmMaximo: 100,
          caixa: null,
          cartaoMetro: null,
          filmeRolo: null,
          plasticoBolhaRolo: null,
          aparecerNaLista: true,
        },
      };
      const desde = desdeDaMudanca(precoPublicoDosCandidatos([c])).comIvaCent;
      const lista = linhaDoParceiro({ candidato: c, id: "x", assinatura: "y" }, agora).hora2ComIvaCent;
      const cartao = cartaoDoParceiro(
        c,
        { tipologia: "T1", desmontagem: false, pessoas: 2, kmPercurso: 10, formaDePagamento: "na_plataforma", cidade: null },
        "x",
        agora,
      )?.precoHora[2].comIvaCent;
      if (lista !== desde || cartao !== desde) achados.push(`${hora} €/h: «desde» ${desde}, lista ${lista}, cartão ${cartao}`);
    }
    expect(achados).toEqual([]);
    const c45 = desdeDaMudanca({ tipo: "parceiros", parceiros: 1, desde: { semIvaCent: 4500, comIvaCent: 5535 } });
    expect(c45.comIvaCent).toBe(5535);
  });
});

describe("d157c) o «desde» é o total que se paga de facto, com o regime do parceiro mais barato", () => {
  const agora = new Date("2026-12-01T11:00:00Z");
  const parceiro = (id: number, hora: number, regimeIva: "normal" | "isento") => ({
    id,
    nome: `Mudanças Exemplo ${id}`,
    isActive: true,
    estado: "aprovado",
    categorias: ["mudancas"],
    raioKm: 60,
    emiteFatura: true,
    emiteGuiaTransporte: false,
    guiaVerificadaEm: null,
    contaDeTeste: false,
    verificado: true,
    notaMedia: null,
    avaliacoes: 0,
    regimeIva,
    regimeIvaConfirmadoEm: "2026-11-16T10:00:00Z",
    tarifa: {
      precoHora2: hora,
      precoHora3: hora + 15,
      minimoHoras: 3,
      precoKm: 0.5,
      kmMinimo: 20,
      kmMaximo: 100,
      caixa: null,
      cartaoMetro: null,
      filmeRolo: null,
      plasticoBolhaRolo: null,
      aparecerNaLista: true,
    },
  });

  it("um isento a 60 €/h mais barato que um normal a 65 €/h: «desde 61,38 €», o mesmo número da lista", async () => {
    const { desdeDaMudanca, desdeDaMudancaEmTexto } = await import("./tabela-das-mudancas");
    const pub = await import("./preco-publico-das-mudancas");
    const r = await import("./preco-de-referencia");
    const g = await import("./grupos-da-app");
    const { linhaDoParceiro } = await import("./lista-de-parceiros-no-whatsapp");
    const isento = parceiro(1, 60, "isento");
    const pp = pub.precoPublicoDosCandidatos([parceiro(2, 65, "normal"), isento], agora);
    const d = desdeDaMudanca(pp);
    const lista = linhaDoParceiro({ candidato: isento, id: "x", assinatura: "y" }, agora).hora2ComIvaCent;
    expect(d.comIvaCent).toBe(lista);
    expect(d.comIvaCent).toBe(6138);
    expect(d.isento).toBe(true);
    // Nenhum texto diz «60 € + IVA» (seria falso): o total, com «(IVA incluído)».
    const textos = [
      desdeDaMudancaEmTexto(pp),
      pub.precoDaMudancaCurto(pp),
      pub.precoDaMudancaNaCabeca(pp),
      pub.precoDaMudancaNaDescricao(pp),
      pub.precoDaMudancaNoTitulo(pp)[0],
      r.etiquetaDoCartao("mudanca", pp),
      r.comIvaDaEtiqueta("mudanca", pp),
      r.etiquetaComOIvaAoLado("mudanca", pp),
      r.precoDeReferencia("mudanca", pp),
      g.desdeCurto("mudanca", pp),
    ];
    for (const t of textos) {
      expect(t).toMatch(/61,38/);
      expect(t).not.toMatch(/60(,00)? ?€?(\/h(ora)?)? ?\+ IVA/);
    }
    expect(desdeDaMudancaEmTexto(pp)).toBe("desde 61,38 € por hora com 2 pessoas (IVA incluído)");
  });

  it("só com parceiros do regime normal, nada muda (62 €/h → 76,26 €, «+ IVA»)", async () => {
    const { desdeDaMudanca, desdeDaMudancaEmTexto } = await import("./tabela-das-mudancas");
    const pub = await import("./preco-publico-das-mudancas");
    const pp = pub.precoPublicoDosCandidatos([parceiro(2, 62, "normal"), parceiro(3, 70, "normal")], agora);
    expect(desdeDaMudanca(pp)).toEqual({ semIvaCent: 6200, comIvaCent: 7626, pessoas: 2, referencia: false });
    expect(desdeDaMudancaEmTexto(pp)).toBe("desde 62,00 € + IVA por hora (76,26 € com IVA) com 2 pessoas");
  });

  it("d209c: abaixo do piso (58 €/h com 2, 65 €/h com 3) sai da lista; com a lista vazia, a referência 58/65", async () => {
    const { desdeDaMudanca } = await import("./tabela-das-mudancas");
    const pub = await import("./preco-publico-das-mudancas");
    const abaixo = [parceiro(1, 40, "isento"), parceiro(2, 45, "normal")];
    const pp = pub.precoPublicoDosCandidatos(abaixo, agora);
    expect(pp).toEqual(pub.SEM_PARCEIROS);
    expect(desdeDaMudanca(pp)).toMatchObject({ semIvaCent: 5800, comIvaCent: 7134 });
    // Com um acima do piso, só ele conta para o «desde».
    const com = pub.precoPublicoDosCandidatos([...abaixo, parceiro(3, 61, "normal")], agora);
    expect(com.tipo === "parceiros" && com.parceiros).toBe(1);
    expect(desdeDaMudanca(com)).toMatchObject({ semIvaCent: 6100 });
  });
});
