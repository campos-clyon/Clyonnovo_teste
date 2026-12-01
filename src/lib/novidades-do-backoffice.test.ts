import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  JANELA_SEM_MARCA_MS,
  SECCOES_COM_AVISO,
  desdeQuando,
  eSeccaoComAviso,
  nenhumaNovidade,
} from "./novidades-do-backoffice";

/**
 * O SELO VERMELHO EM TODAS AS SECÇÕES — e o «3 novos» que nunca chegava a zero.
 *
 * "Diz que tem 3 pedidos novos mas se já foi visto tem que ficar em 0. Coloque
 * todas as categorias — Pedidos, Profissionais, Agenda, WhatsApp, Carteiras —
 * para terem notificações como no supp, mas devem sumir ao abrir ou
 * visualizar." — 17-09-2026.
 *
 * Duas coisas no mesmo pedido:
 *
 * 1. O CARTÃO «NOVOS» contava os pedidos que ninguém abriu — a tabela INTEIRA,
 *    com arquivados e concluídos lá dentro. A lista, com o mesmo filtro,
 *    manda um arquivado para a prateleira dos arquivados. Três pedidos fora
 *    da fila ficavam a contar para sempre, e não havia clique que lá chegasse.
 *
 * 2. AS OUTRAS SECÇÕES não tinham aviso nenhum. Para saber se entrou um pedido
 *    era preciso abrir Pedidos e comparar de cabeça com o que lá estava da
 *    última vez — trabalho que o ecrã devia fazer.
 */

/*
 * Com as linhas todas em `\n`. Os ficheiros do repositório estão em CRLF, e
 * uma asserção de duas linhas nunca casaria com o `\r\n` que vem do disco —
 * chumbava por causa do fim de linha e não do que está lá escrito.
 */
const ler = (p: string) =>
  readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

/*
 * O código sem comentários: os comentários desta mudança citam colunas e nomes
 * de funções para explicar de onde viemos, e um teste que os procure no
 * ficheiro inteiro encontra-os lá dentro e fica verde sem guardar nada.
 */
const semComentarios = (f: string) =>
  f.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("que secções avisam", () => {
  it("as cinco que ele nomeou, os levantamentos, as quatro de 17-10-2026 e «Assistentes» (31-10-2026)", () => {
    expect([...SECCOES_COM_AVISO]).toEqual([
      "pedidos",
      "profissionais",
      "agenda",
      "whatsapp",
      "carteiras",
      "levantamentos",
      // «Deve ter sempre notificações» — ver selos-em-todas-as-seccoes.test.ts.
      "negociacoes_clyon",
      "trabalhos_clyon",
      "pagamentos",
      "contas",
      // As marcações novas nas agendas das assistentes — ver presenca-do-backoffice.test.ts.
      "equipa",
      // Os formulários do site, na secção Leads (d175, 01-12-2026).
      "leads",
    ]);
  });

  it("o suporte NÃO entra — já tem o dele, e é outra pergunta", () => {
    /*
     * O do suporte conta quem espera por resposta: é uma fila de trabalho e só
     * se esvazia respondendo. Este conta o que chegou desde que ele olhou, e
     * apaga-se por se olhar. Dois selos no mesmo item seriam dois números a
     * discordar sobre a mesma secção.
     */
    expect(eSeccaoComAviso("suporte")).toBe(false);
    expect(eSeccaoComAviso("pedidos")).toBe(true);
  });

  it("e nada que venha de fora passa por secção", () => {
    for (const lixo of ["", "configs", "DROP TABLE", null, 7, undefined]) {
      expect(eSeccaoComAviso(lixo)).toBe(false);
    }
  });
});

describe("a partir de quando é que uma coisa é nova", () => {
  const agora = Date.parse("2026-09-17T18:00:00Z");

  it("com marca, conta a partir dela — e a marca está em UTC, como a base", () => {
    /*
     * EM UTC, desde 01-10-2026 — e não no fuso da máquina.
     *
     * A marca sai da base pelo `toMySQLDateTime`, que escreve em UTC, e volta
     * para lá como parâmetro de uma consulta. A ligação passou a ler e a
     * escrever em UTC (`FUSO_DA_BASE` em `db.ts`), e a ida e a volta usam a
     * mesma regra: UTC nas duas pontas. Lida «no fuso da máquina», a marca
     * ficava uma hora atrás no Verão no servidor em Lisboa, e o selo contava
     * como novidade o que já se tinha visto.
     */
    expect(desdeQuando("2026-09-17 09:30:00", agora).toISOString()).toBe(
      "2026-09-17T09:30:00.000Z",
    );
  });

  it("e a marca ganha à janela — é essa a diferença que interessa", () => {
    expect(desdeQuando("2026-09-17 09:30:00", agora).getTime()).not.toBe(
      desdeQuando(null, agora).getTime(),
    );
  });

  it("sem marca, conta as últimas 24 horas", () => {
    /*
     * As duas saídas extremas são más: contar desde sempre põe «107» ao lado
     * de Pedidos no primeiro dia — um número que não é notícia nenhuma e que
     * ensina a ignorar o selo; contar zero esconde o que entrou esta manhã a
     * quem entra pela primeira vez.
     */
    expect(desdeQuando(null, agora).getTime()).toBe(agora - JANELA_SEM_MARCA_MS);
    expect(desdeQuando(undefined, agora).getTime()).toBe(agora - JANELA_SEM_MARCA_MS);
    expect(desdeQuando("", agora).getTime()).toBe(agora - JANELA_SEM_MARCA_MS);
  });

  it("uma data ilegível conta como não haver marca — mostra a mais", () => {
    // Esconder novidades não se vê; mostrar a mais vê-se e corrige-se.
    expect(desdeQuando("nem uma data", agora).getTime()).toBe(agora - JANELA_SEM_MARCA_MS);
  });

  it("zeros em todas é o ponto de partida, e o que se devolve quando falha", () => {
    expect(nenhumaNovidade()).toEqual({
      pedidos: 0,
      profissionais: 0,
      agenda: 0,
      whatsapp: 0,
      carteiras: 0,
      levantamentos: 0,
      negociacoes_clyon: 0,
      trabalhos_clyon: 0,
      pagamentos: 0,
      contas: 0,
      equipa: 0,
      leads: 0,
    });
  });
});

describe("«Novos» passa a querer dizer a mesma coisa nos dois sítios", () => {
  const DB = semComentarios(ler("src/lib/db.ts"));
  const MENU = semComentarios(ler("src/components/admin/LegacyAdminClient.tsx"));

  it("o cartão não conta o que já saiu da fila", () => {
    expect(DB).toContain(
      "SUM(CASE WHEN viewedAt IS NULL\n                  AND (status IS NULL OR status NOT IN ('arquivado','concluido','cancelado'))",
    );
  });

  it("e a lista continua a mandá-los para as prateleiras deles", () => {
    // É a outra metade da mesma definição. Se um dia isto mudar sem o de cima
    // mudar, o cartão volta a contar pedidos onde é impossível chegar.
    expect(MENU).toContain('if (p.status === "arquivado") return filtro === "arquivado";');
    expect(MENU).toContain('if (p.status === "concluido") return filtro === "concluido";');
    expect(MENU).toContain('if (filtro === "pendente") return !p.viewedAt;');
  });
});

describe("a contagem conta o que ali é novidade", () => {
  const DB = semComentarios(ler("src/lib/db.ts"));
  /* Só o corpo desta função: daqui até à seguinte, e não até ao fim do ficheiro. */
  const CONTAR = (() => {
    const i = DB.indexOf("export async function contarNovidades");
    const j = DB.indexOf("export async function", i + 10);
    return j === -1 ? DB.slice(i) : DB.slice(i, j);
  })();

  it("no WhatsApp, só o que ELES escreveram", () => {
    // Contar as nossas punha o selo a acender por causa do que nós próprios
    // acabámos de mandar.
    expect(CONTAR).toContain("direccao = 'in'");
  });

  it("nos pedidos, só os que ainda estão em jogo", () => {
    expect(CONTAR).toContain("status NOT IN ('arquivado','concluido','cancelado')");
  });

  it("nos levantamentos, só os que estão por processar", () => {
    expect(CONTAR).toContain("estado = 'pedido'");
  });

  it("uma tabela em baixo apaga o número dela e não os dos outros", () => {
    /*
     * Seis consultas a seis sítios. Se a do WhatsApp rebentar, o selo dos
     * pedidos tem de continuar certo — um menu que não desenha é um backoffice
     * que não abre.
     */
    expect(CONTAR).toContain("catch (e)");
    expect(CONTAR).toContain("const um = async (");
  });
});

describe("o menu acende e apaga", () => {
  const MENU = semComentarios(ler("src/components/admin/LegacyAdminClient.tsx"));
  const ROTA = semComentarios(ler("src/app/api/admin/novidades/route.ts"));

  it("uma chamada só para o menu inteiro", () => {
    // Seis pedidos de dois em dois minutos, um por secção, paga-se na factura
    // e no tempo de resposta de toda a gente.
    expect(MENU).toContain("/api/admin/novidades?_=");
    expect((MENU.match(/\/api\/admin\/novidades/g) ?? []).length).toBe(2);
  });

  it("abrir a secção apaga o selo, e apaga-o já", () => {
    /*
     * Antes da rede responder. Meio segundo de espera pelo servidor lê-se como
     * «não funcionou», e ao segundo dia ninguém acredita no número.
     */
    expect(MENU).toContain("setNovidades((n) => (n[seccao] ? { ...n, [seccao]: 0 } : n))");
    expect(MENU).toContain('method: "PATCH"');
  });

  it("e apaga-se venha ele do menu ou de um link antigo", () => {
    // Há mais de um caminho para abrir uma secção, e um selo que só se apaga
    // por um deles fica aceso sem razão.
    // Por cada metade do separador desde 20-10-2026 (a Mesa tem duas).
    expect(MENU).toContain("if (token) for (const x of metades) marcarSeccaoVista(x);");
  });

  it("o selo actualiza-se com a secção FECHADA — é essa a razão de existir", () => {
    expect(MENU).toContain("if (token) void carregarNovidades(token);");
  });

  it("a rota só aceita as secções que têm selo", () => {
    expect(ROTA).toContain("eSeccaoComAviso(corpo.seccao)");
    expect(ROTA).toContain("Secção desconhecida.");
  });

  it("e uma falha devolve zeros em vez de partir o menu", () => {
    expect(ROTA).toContain("nenhumaNovidade()");
  });
});

/**
 * ⚠️ UM SELO QUE APONTA PARA UMA LISTA TEM DE CONTAR AS LINHAS DESSA LISTA.
 *
 * *«Carteira marca que tem notificação mas quando abro não há nada.»*
 * — 18-09-2026. E não havia mesmo: o ecrã dizia «POR TRANSFERIR 0,00 €,
 * 0 profissionais».
 *
 * Contava-se qualquer trabalho confirmado nas últimas horas, INCLUINDO os que
 * já tinham sido pagos ao profissional. Um trabalho confirmado e pago no mesmo
 * dia acendia o selo e não deixava nada para ver.
 */
describe("o selo das carteiras conta o que a carteira mostra", () => {
  const DB = readFileSync(join(process.cwd(), "src/lib/db.ts"), "utf8");
  /*
   * Recorta-se entre os dois nomes de secção, e não por um pedaço de código
   * com quebras de linha lá dentro: os ficheiros estão em CRLF e um `\n`
   * escrito à mão nunca lá acerta. Já foi apanhado antes.
   */
  const inicio = DB.indexOf('"carteiras",', DB.indexOf("async function contarNovidades"));
  const consulta = DB.slice(inicio, DB.indexOf('"levantamentos",', inicio));

  it("exclui o que já foi pago — não há nada a transferir", () => {
    expect(consulta).toContain("n.pagoEm IS NULL");
  });

  it("e exclui os trabalhos da própria casa, que não entram naquela lista", () => {
    expect(consulta).toContain("p.isClyon = 0");
  });

  it("continua a ser «desde que olhaste», e não um total", () => {
    // O dono pediu selos que somem ao abrir. Um contador do que falta fazer
    // ficava aceso depois de se olhar, que é o contrário do que ele pediu.
    expect(consulta).toContain("n.confirmadoEm > ?");
  });
});

/**
 * ⚠️ O SELO DOS PEDIDOS CONTA O QUE A LISTA «NOVOS» MOSTRA.
 *
 * *«O "Pedidos" marca 1 notificação mas não tem pedidos novos — já foi tudo
 * visualizado.»* — 29-09-2026. O cartão «Novos» dizia 0.
 *
 * O selo contava tudo o que ENTROU desde que se abriu a secção; o cartão conta
 * o que ninguém ABRIU. Um pedido criado no backoffice, aberto na mesa, ou lido
 * pelo WhatsApp tinha `viewedAt` — ficava fora de «Novos» e dentro do selo.
 * É o erro das Carteiras outra vez, e a lição é a mesma.
 */
describe("o selo dos pedidos conta o que a lista «Novos» mostra", () => {
  const DB = readFileSync(join(process.cwd(), "src/lib/db.ts"), "utf8");
  // Recortado entre dois nomes de secção: o ficheiro é CRLF, e uma quebra de
  // linha escrita à mão nunca lá acerta.
  const inicio = DB.indexOf('"pedidos",', DB.indexOf("async function contarNovidades"));
  const consulta = DB.slice(inicio, DB.indexOf('"profissionais",', inicio));

  it("um pedido que alguém já abriu deixa de contar", () => {
    expect(inicio).toBeGreaterThan(-1);
    expect(consulta).toContain("viewedAt IS NULL");
  });

  it("e continua a apagar-se por se abrir a secção", () => {
    // Os dois gestos têm de funcionar: abrir Pedidos, ou abrir o pedido.
    expect(consulta).toContain("createdAt > ?");
  });

  it("com os mesmos estados excluídos que o cartão «Novos» — nunca é maior que ele", () => {
    const i = DB.indexOf("as pendente_viewed");
    const cartao = DB.slice(i - 400, i);
    const excluidos = "status NOT IN ('arquivado','concluido','cancelado')";
    expect(cartao).toContain(excluidos);
    expect(consulta).toContain(excluidos);
  });
});
