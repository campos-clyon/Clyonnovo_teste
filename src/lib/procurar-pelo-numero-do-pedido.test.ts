import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  combinaComABusca,
  numeroDoPedidoNoTermo,
  primeiroOPedidoDoTermo,
  soOPedidoDoTermo,
} from "./procurar-pedido";
import { procurarNasLinhas, type LinhaParaProcurar } from "./procurar-em-todo-o-lado";

/**
 * O NÚMERO DO PEDIDO GANHA — d183 (01-12-2026), CEO e dono.
 *
 * O dono escreveu «710» nos Pagamentos. O #710 estava em «Pagos em mão», mas o
 * ecrã saltou para «Recebidos», onde aparecia outro pedido só porque o
 * telefone do cliente tem «710» no meio. Pensou que o #710 não estava lá.
 */

type Linha = { pedidoId: number; telefone: string };
const O_710: Linha = { pedidoId: 710, telefone: "912345678" };
// O outro pedido: o telefone tem «710» no meio.
const O_531: Linha = { pedidoId: 531, telefone: "960000710" };

/** A mesma conta do gestor dos Pagamentos: só o pedido, ou a procura de sempre. */
function filtrar(lista: Linha[], termo: string): number[] {
  const ids = new Set(lista.map((l) => l.pedidoId));
  const so = soOPedidoDoTermo(termo, (id) => ids.has(id));
  return lista
    .filter((l) => (so != null ? l.pedidoId === so : combinaComABusca({ id: l.pedidoId, contactPhone: l.telefone }, termo)))
    .map((l) => l.pedidoId);
}

describe("o número do pedido no termo", () => {
  it("«710», «#710» e «pedido 710» são o pedido 710", () => {
    expect(numeroDoPedidoNoTermo("710")).toEqual({ numero: 710, explicito: false, digitos: 3 });
    expect(numeroDoPedidoNoTermo(" #710 ")).toEqual({ numero: 710, explicito: true, digitos: 3 });
    expect(numeroDoPedidoNoTermo("Pedido #710")?.explicito).toBe(true);
    expect(numeroDoPedidoNoTermo("pedido 710")?.numero).toBe(710);
  });

  it("um nome, uma morada ou um telefone com espaços não são", () => {
    expect(numeroDoPedidoNoTermo("silva")).toBeNull();
    expect(numeroDoPedidoNoTermo("710 lisboa")).toBeNull();
    expect(numeroDoPedidoNoTermo("912 345 678")).toBeNull();
    expect(numeroDoPedidoNoTermo("0")).toBeNull();
  });
});

describe("«710» encontra o #710, e não o telefone com 710 no meio", () => {
  const lista = [O_710, O_531];

  it("«710» é só o #710", () => {
    expect(filtrar(lista, "710")).toEqual([710]);
  });

  it("«#710» também", () => {
    expect(filtrar(lista, "#710")).toEqual([710]);
  });

  it("sem pedido 710 na lista, «710» volta a procurar nos telefones", () => {
    expect(filtrar([O_531], "710")).toEqual([531]);
  });

  it("«#710» sem o pedido não traz o telefone: o cardinal é sempre o pedido", () => {
    expect(filtrar([O_531], "#710")).toEqual([]);
  });

  it("os 9 dígitos de um telefone encontram o pedido desse telefone", () => {
    expect(filtrar(lista, "960000710")).toEqual([531]);
    expect(filtrar(lista, "960 000 710")).toEqual([531]);
    expect(filtrar(lista, "+351 960 000 710")).toEqual([531]);
  });

  it("com 6 dígitos ou mais, um bocado de telefone procura nos telefones mesmo havendo o pedido", () => {
    expect(soOPedidoDoTermo("000710", () => true)).toBeNull();
    expect(filtrar(lista, "000710")).toEqual([531]);
    expect(soOPedidoDoTermo("71000", () => true)).toBe(71000);
  });
});

describe("o pedido procurado vem primeiro", () => {
  it("sobe para a frente e o resto fica na mesma ordem", () => {
    const l = [{ id: 900 }, { id: 801 }, { id: 710 }, { id: 5 }];
    expect(primeiroOPedidoDoTermo(l, "710", (x) => x.id).map((x) => x.id)).toEqual([710, 900, 801, 5]);
    expect(primeiroOPedidoDoTermo(l, "#710", (x) => x.id).map((x) => x.id)).toEqual([710, 900, 801, 5]);
  });

  it("sem número no termo, ou sem esse pedido, nada muda", () => {
    const l = [{ id: 900 }, { id: 801 }];
    expect(primeiroOPedidoDoTermo(l, "silva", (x) => x.id)).toEqual(l);
    expect(primeiroOPedidoDoTermo(l, "710", (x) => x.id)).toEqual(l);
  });
});

describe("«Em todo o backoffice» (a barra do topo) segue a mesma regra", () => {
  const linha = (id: number, phone: string, nome: string): LinhaParaProcurar => ({
    id,
    status: "concluido",
    contactName: nome,
    contactPhone: phone,
    address: null,
    city: "Lisboa",
    serviceType: "mudanca",
    valorFixoClyon: null,
    negociacoes: 1,
    profissional: null,
    createdAt: null,
  });
  const linhas = [linha(900, "910000222", "Ana Teste"), linha(710, "912345678", "Bruno Teste"), linha(531, "960000710", "Carla Teste")];

  it("«710» e «#710» dão só o #710", () => {
    expect(procurarNasLinhas(linhas, "710").map((r) => r.pedidoId)).toEqual([710]);
    expect(procurarNasLinhas(linhas, "#710").map((r) => r.pedidoId)).toEqual([710]);
  });

  it("o telefone inteiro dá o pedido desse telefone", () => {
    expect(procurarNasLinhas(linhas, "960000710").map((r) => r.pedidoId)).toEqual([531]);
  });

  it("o nome continua a procurar como sempre", () => {
    expect(procurarNasLinhas(linhas, "carla").map((r) => r.pedidoId)).toEqual([531]);
    expect(procurarNasLinhas(linhas, "teste").map((r) => r.pedidoId)).toEqual([900, 710, 531]);
  });
});

const tirar = (s: string) => s.replace(/\r\n/g, "\n").replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "");
const PAINEL = tirar(readFileSync(join(process.cwd(), "src/components/admin/AdminPagamentosPanel.tsx"), "utf8"));
const A_RECEBER = tirar(readFileSync(join(process.cwd(), "src/components/admin/AReceberDosProfissionais.tsx"), "utf8"));

describe("os Pagamentos usam a regra", () => {
  it("nos quatro separadores, conhecendo também os pedidos das dívidas dos parceiros", () => {
    expect(PAINEL).toContain("const soOPedido = q ? soOPedidoDoTermo(busca, (id) => pedidosConhecidos.has(id)) : null;");
    expect(PAINEL).toMatch(/soOPedido != null\s*\?\s*t\.pedidoId === soOPedido\s*:\s*combinaComABusca\(/);
    expect(PAINEL).toMatch(/aReceber\.dados\?\.profissionais \?\? \[\]\)\.flatMap/);
  });

  it("abrem o separador onde ESSE pedido está, e não o primeiro com alguma coisa", () => {
    expect(PAINEL).toMatch(/const separadoresDoPedido =\s*numeroProcurado != null \? contas\.filter/);
    expect(PAINEL).toContain("setSeparador(separadoresDoPedido[0].id);");
    // O número vem antes da regra antiga do primeiro separador com resultados.
    const efeito = PAINEL.slice(PAINEL.indexOf("if (numeroProcurado != null && (separadoresDoPedido.length > 0 || pedidoNaDivida))"));
    expect(efeito.indexOf("setSeparador(separadoresDoPedido[0].id);")).toBeGreaterThan(-1);
    expect(efeito.indexOf("setSeparador(separadoresDoPedido[0].id);")).toBeLessThan(efeito.indexOf("setSeparador(comResultados[0].id);"));
  });

  it("e dizem numa linha, com ligação, quando o pedido está noutro separador", () => {
    expect(PAINEL).toContain('`O #${numeroProcurado} ${pedidoAqui ? "também está" : "está"} em`');
    expect(PAINEL).toMatch(/onClick=\{o\.abrir\}[\s\S]{0,200}abrir\s*<\/button>/);
    expect(PAINEL).toContain('rotulo: "A receber dos profissionais"');
  });

  it("e passam a procura aos cartões «A receber dos profissionais»", () => {
    expect(PAINEL).toContain('procura={{ termo: q ? busca : "", soOPedido }}');
    expect(A_RECEBER).toMatch(/procura\?\.soOPedido != null\s*\?\s*t\.pedidoId === procura\.soOPedido/);
  });
});

describe("«Corrigir valor» na dívida do parceiro", () => {
  it("usa o mesmo fluxo do cartão do trabalho, com motivo (CorrigirOPagamento)", () => {
    const corrigir = PAINEL.slice(PAINEL.indexOf("corrigir={"));
    expect(corrigir).toMatch(/^corrigir=\{\s*mexeNoDinheiro/);
    expect(corrigir).toContain('rotulo="Corrigir valor"');
    expect(corrigir).toContain("void agir(t, ROTA_DA_CORRECCAO, c, \"gaveta\").then(() => aReceber.ler());");
    expect(PAINEL).toContain('const ROTA_DA_CORRECCAO = "/api/admin/pagamentos/corrigir-pagamento";');
  });

  it("só o administrador o vê", () => {
    expect(A_RECEBER).toContain("corrigir={eAdministrador ? corrigir : undefined}");
    expect(A_RECEBER).toContain("{eAdministrador && corrigir?.(t.negociacaoId)}");
  });
});
