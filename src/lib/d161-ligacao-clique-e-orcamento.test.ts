import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gerarTokenDeAcesso } from "./pedido-acesso";
import {
  ligacaoDoPedidoValida,
  pedidoFechadoParaAsLigacoes,
  pedidoPelaLigacaoAnterior,
  prazoDaLigacao,
  PRAZO_MINIMO_DA_LIGACAO_DIAS,
} from "./ligacoes-do-pedido";
import { LIGACAO_JA_NAO_VALIDA, pedidoDeNovaLigacao, respostaDeLigacaoMorta } from "./ligacao-ja-nao-valida";
import { pelaOrdemUnica } from "./vista-do-pedido";
import { ordenarAsPropostas, chegadaDaProposta } from "./ordem-das-propostas";
import { haVersaoNova, oQueFazerComAVersaoNova } from "./versao-do-backoffice";

/**
 * d161 (29-11-2026, o #705) — urgência, ordem do CEO e do dono.
 *
 * A) uma ligação nova (o aviso de uma proposta) matava a que o cliente tinha;
 * B) o clique no «Aceitar» de uma ligação morta não dizia nada, e a página
 *    mostrava os cartões por outra ordem que não a da mensagem;
 * C) o «Enviar orçamento» de um separador antigo mandou o formato antigo, sem
 *    a proposta que tinha chegado segundos antes.
 *
 * Os nomes dos parceiros são inventados.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (f: string) =>
  f.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

const DIA = 24 * 60 * 60 * 1000;
const CRIADA = new Date("2026-11-29T18:30:00Z");

describe("A — a ligação do cliente não morre", () => {
  it("o prazo mínimo é de 3 dias, o mesmo das propostas", () => {
    expect(PRAZO_MINIMO_DA_LIGACAO_DIAS).toBe(3);
    expect(prazoDaLigacao(CRIADA).getTime()).toBe(CRIADA.getTime() + 3 * DIA);
  });

  it("com um «válido até» mais tarde vale até essa data; mais cedo, nunca menos de 3 dias", () => {
    const daqui10 = new Date(CRIADA.getTime() + 10 * DIA);
    expect(prazoDaLigacao(CRIADA, daqui10).getTime()).toBe(daqui10.getTime());
    const amanha = new Date(CRIADA.getTime() + 1 * DIA);
    expect(prazoDaLigacao(CRIADA, amanha).getTime()).toBe(CRIADA.getTime() + 3 * DIA);
  });

  it("uma proposta nova não invalida a ligação: a antiga e a nova abrem o mesmo pedido", () => {
    const antiga = gerarTokenDeAcesso(CRIADA);
    const nova = gerarTokenDeAcesso(new Date(CRIADA.getTime() + 60_000));
    const pedidoAgora = { id: 705, status: "sem_assistente", acessoTokenHash: nova.hash, acessoTokenExpiraEm: nova.expiraEm };
    // A ligação anterior, como a base a devolve (a linha guardada junta ao pedido).
    const pelaAntiga = pedidoPelaLigacaoAnterior({
      ...pedidoAgora,
      hashDaLigacaoAnterior: antiga.hash,
      prazoDaLigacaoAnterior: antiga.expiraEm,
    });
    const agora = new Date(CRIADA.getTime() + 5 * 60_000);
    expect(ligacaoDoPedidoValida(antiga.token, pelaAntiga, agora)).toEqual({ valido: true });
    expect(ligacaoDoPedidoValida(nova.token, pedidoAgora, agora)).toEqual({ valido: true });
    expect(pelaAntiga.id).toBe(705);
    // E uma não abre com o resumo da outra: o token continua a ser a prova.
    expect(ligacaoDoPedidoValida(antiga.token, pedidoAgora, agora).valido).toBe(false);
  });

  it("a ligação ainda abre ao 3.º dia", () => {
    const t = gerarTokenDeAcesso(CRIADA);
    const pedido = { status: "sem_assistente", acessoTokenHash: t.hash, acessoTokenExpiraEm: prazoDaLigacao(CRIADA) };
    expect(ligacaoDoPedidoValida(t.token, pedido, new Date(CRIADA.getTime() + 2.9 * DIA))).toEqual({ valido: true });
  });

  it("ao 4.º dia mostra a mensagem de expirada", () => {
    const t = gerarTokenDeAcesso(CRIADA);
    const pedido = { status: "sem_assistente", acessoTokenHash: t.hash, acessoTokenExpiraEm: prazoDaLigacao(CRIADA) };
    expect(ligacaoDoPedidoValida(t.token, pedido, new Date(CRIADA.getTime() + 3.5 * DIA))).toEqual({
      valido: false,
      motivo: "expirado",
    });
    const PAGINA = ler("src/app/pedido/[token]/page.tsx");
    expect(PAGINA).toContain("<LigacaoQueJaNaoAbre");
    expect(PAGINA).toContain("titulo = LIGACAO_JA_NAO_VALIDA");
    expect(PAGINA).toContain("{titulo}");
  });

  it("com o pedido cancelado mostra a mensagem (e arquivado ou recusado também); concluído ainda abre", () => {
    const t = gerarTokenDeAcesso(CRIADA);
    const agora = new Date(CRIADA.getTime() + DIA);
    for (const status of ["cancelado", "arquivado", "rejeitado"]) {
      expect(ligacaoDoPedidoValida(t.token, { status, acessoTokenHash: t.hash, acessoTokenExpiraEm: t.expiraEm }, agora)).toEqual({
        valido: false,
        motivo: "fechado",
      });
    }
    expect(pedidoFechadoParaAsLigacoes("concluido")).toBe(false);
    expect(ligacaoDoPedidoValida(t.token, { status: "concluido", acessoTokenHash: t.hash, acessoTokenExpiraEm: t.expiraEm }, agora).valido).toBe(true);
    const PAGINA = ler("src/app/pedido/[token]/page.tsx");
    expect(PAGINA).toContain('resultado.motivo === "fechado"');
  });

  it("«fechado» só se diz a quem tem o token certo", () => {
    const t = gerarTokenDeAcesso(CRIADA);
    const outro = gerarTokenDeAcesso(CRIADA);
    const r = ligacaoDoPedidoValida(outro.token, { status: "cancelado", acessoTokenHash: t.hash, acessoTokenExpiraEm: t.expiraEm }, CRIADA);
    expect(r).toEqual({ valido: false, motivo: "nao_corresponde" });
  });

  it("gerar uma ligação nova guarda a anterior, e a leitura procura nas anteriores", () => {
    const DB = semComentarios(ler("src/lib/db.ts"));
    const i = DB.indexOf("export async function substituirTokenDoPedido(");
    const corpo = DB.slice(i, DB.indexOf("\n}\n", i));
    expect(corpo.indexOf("await guardarALigacaoAnterior(pool, pedidoId, hash);")).toBeGreaterThan(0);
    expect(corpo.indexOf("await guardarALigacaoAnterior(")).toBeLessThan(corpo.indexOf("UPDATE simulatorOrders SET acessoTokenHash"));
    expect(DB).toContain("INSERT IGNORE INTO ligacoesAnterioresDoPedido (hash, pedidoId, expiraEm)");
    const j = DB.indexOf("export async function getSimulatorOrderByAcessoTokenHash(");
    const leitura = DB.slice(j, DB.indexOf("\n}\n", j));
    expect(leitura).toContain("FROM ligacoesAnterioresDoPedido l");
    // Um pedido anonimizado (sem ligação actual) não abre por nenhuma anterior.
    expect(leitura).toContain("o.acessoTokenHash IS NOT NULL");
    // A purga leva as anteriores com o pedido.
    expect(DB).toContain('DELETE FROM ligacoesAnterioresDoPedido WHERE pedidoId = ?');
  });

  it("todas as portas do link usam a mesma regra", () => {
    for (const f of [
      "src/app/pedido/[token]/page.tsx",
      "src/app/api/negociacao/[token]/route.ts",
      "src/app/api/cliente/pedido-do-link/route.ts",
      "src/app/api/cliente/pedidos/[id]/alteracao/route.ts",
      "src/lib/acesso-ao-pagamento.ts",
    ]) {
      expect(ler(f), f).toContain("ligacaoDoPedidoValida(");
    }
  });

  it("o aviso de proposta continua a gerar ligação pelo mesmo caminho — que agora guarda a anterior", () => {
    expect(ler("src/lib/avisar-da-proposta.ts")).toContain("substituirTokenDoPedido(dados.pedidoId, novo.hash, novo.expiraEm)");
  });

  it("a Mesa já não diz que a ligação foi substituída", () => {
    const PAINEL = semComentarios(ler("src/components/admin/AdminNegociacoesPanel.tsx"));
    expect(PAINEL).not.toContain("Esta ligação já não serve — foi substituída entretanto.");
    expect(PAINEL).not.toContain("essa deixa de funcionar");
    expect(PAINEL).toContain("essa continua a abrir o pedido");
  });
});

describe("B — o clique nunca fica mudo, e a 1.ª é a 1.ª", () => {
  const PROPOSTAS = semComentarios(ler("src/app/pedido/[token]/PropostasRecebidas.tsx"));

  it("a frase e a mensagem do WhatsApp", () => {
    expect(LIGACAO_JA_NAO_VALIDA).toBe("Esta ligação já não está válida — peça uma nova no WhatsApp");
    expect(pedidoDeNovaLigacao(705)).toContain("#705");
    expect(respostaDeLigacaoMorta(403, true)).toBe(true);
    expect(respostaDeLigacaoMorta(410, true)).toBe(true);
    expect(respostaDeLigacaoMorta(403, false)).toBe(false);
    expect(respostaDeLigacaoMorta(409, true)).toBe(false);
  });

  it("a ligação morta acende a faixa com o botão do WhatsApp da CLYON", () => {
    expect(PROPOSTAS).toContain("if (respostaDeLigacaoMorta(res.status, !!token)) {");
    expect(PROPOSTAS).toContain("setLigacaoMorta(true);");
    expect(PROPOSTAS).toContain("linkDeWhatsApp(TELEFONE_DA_CLYON, pedidoDeNovaLigacao(pedidoId ?? null))");
    expect(PROPOSTAS).toContain("{faixaDaLigacaoMorta}");
  });

  it("o erro sai no cartão onde se carregou", () => {
    expect(PROPOSTAS).toContain("setErroNoCartao(id);");
    expect(PROPOSTAS).toContain("{erro && erroNoCartao === n.id && (");
  });

  it("a rota do link responde à ligação morta com a frase da regra", () => {
    expect(ler("src/app/api/negociacao/[token]/route.ts")).toContain("Esta ligação já não está válida — peça uma nova no WhatsApp.");
  });

  /*
   * O #705, com nomes inventados: a base devolvia as negociações pela última
   * mexida (a que acabava de chegar em 1.º); a mensagem dizia-as da mais
   * barata para a mais cara. O cliente queria a «1» da mensagem.
   */
  const em = (min: number) => new Date(Date.UTC(2026, 10, 29, 16, 0) + min * 60_000).toISOString();
  const p = (id: number, nome: string, valor: number, min: number) => ({
    id,
    nome,
    total: valor,
    propostas: [{ por: "profissional" as const, valor, estado: "pendente" as const, criadaEm: em(min) }],
  });
  const PELA_BASE = [
    p(4517, "Parceiro E", 75, 151),
    p(4518, "Parceiro F", 103, 23),
    p(4515, "Parceiro B", 65, 64),
    p(4512, "Parceiro D", 100, 76),
    p(4513, "Parceiro A", 60, 45),
    p(4511, "Parceiro C", 90, 64),
  ];

  it("a página mostra pela ordem única — a mesma da mensagem", () => {
    const naPagina = pelaOrdemUnica(PELA_BASE, (n) => n.total);
    const naMensagem = ordenarAsPropostas(PELA_BASE, { total: (n) => n.total, chegada: (n) => chegadaDaProposta(n.propostas) });
    expect(naPagina.map((n) => n.id)).toEqual(naMensagem.map((n) => n.id));
    expect(naPagina.map((n) => n.nome)).toEqual(["Parceiro A", "Parceiro B", "Parceiro E", "Parceiro C", "Parceiro D", "Parceiro F"]);
  });

  it("sem valor, fica no fim", () => {
    const l = pelaOrdemUnica([{ id: 1, propostas: [] }, { id: 2, propostas: [] }], (n) => (n.id === 2 ? 50 : null));
    expect(l.map((n) => n.id)).toEqual([2, 1]);
  });

  it("clicar na 1.ª aceita a 1.ª: o n.º do cartão é a posição, e o botão leva o id do próprio cartão", () => {
    // A vista do cliente é ordenada no servidor, e o ecrã não reordena.
    expect(ler("src/lib/vista-do-pedido.ts")).toContain("return pelaOrdemUnica(prontas,");
    expect(PROPOSTAS).not.toMatch(/\.sort\(/);
    const i = PROPOSTAS.indexOf("{activas.map((n, i) => {");
    expect(i).toBeGreaterThan(0);
    const cartao = PROPOSTAS.slice(i, PROPOSTAS.indexOf("</article>", i));
    expect(cartao).toContain("{activas.length > 1 ? `${i + 1}. ` : \"\"}");
    expect(cartao).toContain('onClick={() => agir(n.id, "contratar")}');
    expect(cartao).toContain('onClick={() => agir(n.id, "aceitar")}');
    // A 1.ª da página é a «1» da mensagem — e é o id dela que o botão leva.
    const primeira = pelaOrdemUnica(PELA_BASE, (n) => n.total)[0];
    expect(primeira.id).toBe(4513);
  });
});

describe("C — o orçamento vem sempre fresco do servidor", () => {
  const PAINEL = semComentarios(ler("src/components/admin/AdminNegociacoesPanel.tsx"));
  const ROTA = ler("src/app/api/admin/negociacoes/route.ts");

  it("o «Enviar orçamento» pede o texto ao servidor e não o monta no separador", () => {
    const i = PAINEL.indexOf("async function enviarOrcamento(p: Pedido) {");
    const corpo = PAINEL.slice(i, PAINEL.indexOf("\n  }\n", i));
    expect(corpo).toContain('accao: "preparar_orcamento"');
    expect(corpo).toContain("const texto = String(dados.texto);");
    expect(corpo).not.toContain("textoDoOrcamento(");
    // O separador abre no clique, vazio; se o servidor falhar, fecha e não sai nada.
    expect(corpo).toContain('window.open("about:blank", "_blank")');
    expect(corpo).toContain("janela?.close();");
  });

  it("o «Enviar pela CLYON» também usa o texto do servidor", () => {
    expect(PAINEL).toContain("doServidor: true,");
    expect(ROTA).toContain("if (corpo.doServidor === true) {");
  });

  it("o servidor lê o pedido da base na hora, faz a mensagem de sempre e grava a lista com os ids", () => {
    const i = ROTA.indexOf('if (corpo.accao === "preparar_orcamento") {');
    const corpo = ROTA.slice(i, ROTA.indexOf('if (corpo.accao === "orcamento_enviado") {', i));
    expect(corpo).toContain("await orcamentoFresco(pedidoId)");
    expect(corpo).toContain('await gravarAListaEnviada(fresco.telefone, fresco.texto, "mesa");');
    expect(corpo).toContain("await marcarOrcamentoEnviado(pedidoId);");
    expect(ROTA).toContain("await aMesaCompleta(1, pedidoId)");
    expect(ROTA).toContain("textoDoOrcamentoDaMesa(p, agora, propostas)");
    expect(ler("src/lib/db.ts")).toContain('${soOPedido != null ? "AND o.id = ?" : ""}');
  });

  it("o «Enviar pela CLYON» grava a lista que saiu", () => {
    const i = ROTA.indexOf('if (corpo.accao === "enviar_pela_clyon") {');
    expect(ROTA.slice(i)).toContain('await gravarAListaEnviada(telefone, texto, "mesa");');
  });

  it("uma versão nova publicada: recarrega quando não há nada a meio, avisa quando há", () => {
    expect(haVersaoNova("abc", "abc")).toBe(false);
    expect(haVersaoNova("abc", "def")).toBe(true);
    expect(haVersaoNova("", "def")).toBe(false);
    expect(haVersaoNova("abc", "")).toBe(false);
    expect(oQueFazerComAVersaoNova(true, false)).toBe("recarregar");
    expect(oQueFazerComAVersaoNova(true, true)).toBe("avisar");
    expect(oQueFazerComAVersaoNova(false, false)).toBe("nada");
    expect(ler("src/app/admin/layout.tsx")).toContain("<VersaoNovaDoBackoffice />");
    expect(ler("next.config.ts")).toContain("VERSAO_DO_SITE: process.env.VERCEL_GIT_COMMIT_SHA");
    expect(ler("src/app/api/admin/versao/route.ts")).toContain("requireAdmin(req)");
  });
});
