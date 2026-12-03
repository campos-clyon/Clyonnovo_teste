/**
 * O CADERNO DA d207 — 03-12-2026 (CEO e dono). Um pedido arquivado pela
 * validade («Como não tivemos resposta, o pedido #… foi arquivado. Se ainda
 * precisar, responda a esta mensagem e abrimo-lo de novo.») recebeu um «2»
 * uma hora depois — e a Vitória começou um pedido NOVO («Fica anotado:
 * recolha de monos. Qual é a morada?»). Os números de pedido e os textos do
 * cliente aqui são inventados.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as Recolha from "./whatsapp-recolha";
import * as Arquivado from "./arquivado-pela-validade";
import { textoDoFechoAoCliente } from "./validade-do-orcamento";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Qualquer = any;
const R = Recolha as Qualquer;
const A = Arquivado as Qualquer;
const FECHO = textoDoFechoAoCliente(4321);

describe("d207 — a resposta a um pedido arquivado pela validade", () => {
  it("1. um número solto não é um serviço, sem a lista numerada à frente", () => {
    // A conversa do arquivo: o último lembrete (com o menu 1/2/3) e o arquivo — nenhuma lista de serviços.
    const fio = [
      { direccao: "out", texto: "Responda 1 para avançar, 2 se tiver dúvidas ou quiser outra data, ou 3 se já não precisar." },
      { direccao: "out", texto: FECHO },
      { direccao: "in", texto: "2" },
    ];
    const lista = R.listaRecenteNoFio(fio);
    expect(lista).toEqual([]);
    expect(R.eUmNumeroSolto("2")).toBe(true);
    expect(R.servicoDoTexto("2", lista)).toBeNull();
    // Com a lista que ele viu, o número escolhe da lista, como sempre.
    expect(R.servicoDoTexto("2", ["recolha_moveis", "recolha_monos"])).toBe("recolha_monos");
  });

  it("2. «2» ao arquivo é «dúvida ou outra data» desse pedido — reabre-o e pergunta qual", () => {
    expect(A.respostaAoArquivado(FECHO, "2")).toEqual({ pedidoId: 4321, leitura: "duvidas" });
    const t: string = A.perguntaDepoisDeReabrir(4321);
    expect(t).toContain("#4321");
    expect(t).toMatch(/d[uú]vida/);
    expect(t).toMatch(/data/);
  });

  it("3. «1» avança e «3» confirma que fica fechado", () => {
    expect(A.respostaAoArquivado(FECHO, "1")).toEqual({ pedidoId: 4321, leitura: "avancar" });
    expect(A.respostaAoArquivado(FECHO, "3")).toEqual({ pedidoId: 4321, leitura: "cancelar" });
    expect(A.ficaArquivado(4321)).toContain("#4321");
  });

  it("4. outra coisa a dizer que ainda precisa reabre; um pedido claramente novo, não", () => {
    expect(A.respostaAoArquivado(FECHO, "Ainda preciso, sim")).toEqual({ pedidoId: 4321, leitura: null });
    expect(A.respostaAoArquivado(FECHO, "Não, é outra coisa: quero pedir uma mudança nova")).toBeNull();
    // Sem o arquivo como última mensagem, nada disto se aplica.
    expect(A.respostaAoArquivado("Qual é a morada?", "2")).toBeNull();
    expect(A.respostaAoArquivado(null, "2")).toBeNull();
  });

  it("5. o código lê o arquivo antes do lembrete e reabre pelo caminho de sempre", () => {
    const neg = readFileSync(join(process.cwd(), "src", "lib", "whatsapp-negociacao.ts"), "utf8");
    const i = neg.indexOf("respostaAoArquivado");
    const j = neg.indexOf("ciclosComLembreteDoTelefone(telefone)");
    expect(i).toBeGreaterThan(0);
    expect(i).toBeLessThan(j);
    const base = readFileSync(join(process.cwd(), "src", "lib", "arquivado-pela-validade-na-base.ts"), "utf8");
    expect(base).toMatch(/restaurarPedidoArrumado\(/);
    expect(base).not.toMatch(/UPDATE simulatorOrders/);
  });
});
