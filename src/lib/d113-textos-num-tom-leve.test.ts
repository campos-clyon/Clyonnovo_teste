import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AS_TRES_OPCOES,
  aUltimaSaidaE,
  textoDoFechoAoCliente,
  textoDoLembrete,
  textoDoUltimoAviso,
} from "./validade-do-orcamento";
import {
  AS_OPCOES_DO_SEGUIMENTO,
  eMensagemDoSeguimento,
  textoDaMensagem1,
  textoDaMensagem2,
  textoDaMensagem3,
  textoDoFechoDoSeguimento,
} from "./seguimento-do-cliente";
import { mensagemAutomaticaDoQueFalta, mensagemDoQueFalta } from "./mensagem-do-que-falta";
import { textoDoArquivo, textoDoLembrete1, textoDoLembrete2, textoDoLembrete3 } from "./lembrete-do-que-falta";
import { eEnvioDeModelo, pedidoDoEnvioDeModelo } from "./envio-de-modelo";
import { MENSAGEM_DE_PASSAR_A_UMA_PESSOA } from "./voz-da-vitoria";
import { AVISO_AO_MODELO } from "./vitoria-agente/aviso-ao-modelo";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { MARCA_DE_MAO } from "./rajada-do-whatsapp";
import { DIAS_DE_RETENCAO_DOS_PEDIDOS } from "./retencao";

/**
 * d113 — OS TEXTOS FIXOS DA VITÓRIA NUM TOM LEVE, DO DIA A DIA (25-11-2026).
 * Nomes, números e parceiros inventados.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const AGORA = new Date("2026-11-25T10:00:00Z");
const LEMBRETE = { pedidoId: 612, nome: "Rosalinda", servico: "recolha de monos", semIva: 100, total: 123, parceiro: "Recolhas Exemplo", validaAte: "2026-11-27" };
const SEGUIMENTO = { pedidoId: 612, nome: "Rosalinda", servico: "recolha de monos", resposta: "vai_pensar" as const };
const PEDIDO = { id: 812, serviceType: "recolha_monos", city: "Almada" };
const FALTAS = ["fotografias", "andar"] as const;

const todos = (): string[] => {
  const ms: string[] = [];
  for (const id of [612, 613]) {
    for (const unidade of [null, "carga", "hora"] as const) {
      const d = { ...LEMBRETE, pedidoId: id, unidade };
      ms.push(textoDoLembrete(d), textoDoUltimoAviso(d), textoDoLembrete({ ...d, parceiro: null, validaAte: null }));
    }
    for (const resposta of ["vai_pensar", "nao_atendeu", "outra_data"] as const) {
      const d = { ...SEGUIMENTO, pedidoId: id, resposta };
      ms.push(textoDaMensagem1(d), textoDaMensagem2(d), textoDaMensagem3(d));
    }
  }
  ms.push(textoDoFechoAoCliente(612), textoDoFechoDoSeguimento(612), MENSAGEM_DE_PASSAR_A_UMA_PESSOA);
  ms.push(textoDoLembrete1(PEDIDO, [...FALTAS], AGORA), textoDoLembrete2(PEDIDO, [...FALTAS], AGORA), textoDoLembrete3(PEDIDO, [...FALTAS], AGORA), textoDoArquivo(PEDIDO, AGORA));
  return ms;
};

describe("os oito textos, como ficaram", () => {
  it("1. o lembrete da validade (d238: tirar a pressão): as propostas ficam em aberto até ao dia real; o parceiro faz por X com IVA (Y + IVA)", () => {
    expect(textoDoLembrete(LEMBRETE)).toBe(
      "Olá, Rosalinda! Se agora não for o melhor momento, esteja à vontade. As propostas do pedido #612 (recolha de monos) ficam em aberto até sexta-feira, 27/11; se não fizer sentido avançar agora, falamos noutra altura. " +
        `O parceiro Recolhas Exemplo faz por 123 € com IVA (100 € + IVA). ${AS_TRES_OPCOES}`,
    );
  });

  it("2. o último aviso (d238: a última, sem culpa): uma dica, a última mensagem, amanhã às 18h arquivo-o sem compromisso", () => {
    expect(textoDoUltimoAviso(LEMBRETE)).toBe(
      "Olá, Rosalinda! Uma dica para o dia: um acesso livre até à porta e a indicação de onde a carrinha pode parar poupam tempo ao parceiro. " +
        "Não lhe quero ocupar mais tempo com o pedido #612 (recolha de monos): esta é a última mensagem que lhe mando sobre ele. " +
        "O parceiro Recolhas Exemplo faz por 123 € com IVA (100 € + IVA). " +
        `Amanhã às 18h arquivo-o, sem compromisso nenhum; se mais tarde precisar, é só responder aqui e abrimo-lo de novo. ${AS_TRES_OPCOES}`,
    );
  });

  it("3. o fecho (d238): para não ficar pendente, arquivado sem compromisso; responda e abrimo-lo de novo; apagado ao fim de N dias", () => {
    expect(textoDoFechoAoCliente(612)).toBe(
      "Para não ficar pendente, o pedido #612 foi arquivado, sem compromisso nenhum da sua parte. Se ainda precisar, responda a esta mensagem e abrimo-lo de novo. " +
        `Se ninguém lhe mexer, um pedido arquivado é apagado ${DIAS_DE_RETENCAO_DOS_PEDIDOS} dias depois; fica só um registo sem o seu contacto.`,
    );
  });

  it("4. o «Pedir o que falta» automático é a Vitória; o da equipa fica tal e qual", () => {
    const auto = mensagemAutomaticaDoQueFalta(PEDIDO, [...FALTAS]);
    expect(auto.startsWith("Olá! Aqui é a Vitória, a assistente automática da CLYON.")).toBe(true);
    expect(auto).toContain("Falta pouco para o seu pedido #812 (recolha de monos em Almada) seguir para os parceiros da sua zona. Só preciso de:");
    expect(auto.endsWith("Pode mandar só uma parte. Se preferir falar com uma pessoa, diga.")).toBe(true);
    expect(textoDoLembrete1(PEDIDO, [...FALTAS], AGORA)).toBe(auto);
    // O envio à mão da equipa: o mesmo texto de sempre, e a d86 reconhece os dois.
    const daEquipa = mensagemDoQueFalta(PEDIDO, [...FALTAS], AGORA);
    expect(daEquipa).toContain("Aqui é a equipa da CLYON.");
    expect(daEquipa).toContain("Pode responder a esta mensagem com o que falta.");
    expect(daEquipa.endsWith("Obrigado,\nEquipa CLYON")).toBe(true);
    expect(pedidoDoEnvioDeModelo(`${MARCA_DE_MAO} ${daEquipa}`)).toBe(812);
    expect(pedidoDoEnvioDeModelo(auto)).toBe(812);
    // Uma conversa da equipa com «Pode mandar só uma parte» não é um envio de modelo.
    expect(eEnvioDeModelo(`${MARCA_DE_MAO} Olá! Pode mandar só uma parte do pedido #812.`)).toBe(false);
  });

  it("5. o seguimento, 1.ª (d238): sem pedir resposta — tira a pressão (par) ou dá uma dica (ímpar)", () => {
    expect(textoDaMensagem1(SEGUIMENTO)).toBe(
      "Olá, Rosalinda! Se agora não for o melhor momento, esteja à vontade. O seu pedido #612 (recolha de monos) fica guardado; se não fizer sentido avançar agora, falamos noutra altura. " +
        AS_OPCOES_DO_SEGUIMENTO,
    );
    expect(textoDaMensagem1({ ...SEGUIMENTO, pedidoId: 613 })).toBe(
      "Olá, Rosalinda! Uma dica: fotografias do que há a fazer ajudam o parceiro a dar um valor certo, sem surpresas. O seu pedido #613 (recolha de monos) continua guardado, para quando lhe der jeito. " +
        AS_OPCOES_DO_SEGUIMENTO,
    );
  });

  it("6. o seguimento, 3.ª (d238: a última, com a porta aberta): amanhã às 18h (d186) arquivo-o, sem compromisso", () => {
    expect(textoDaMensagem3({ ...SEGUIMENTO, hora: "10:00" })).toBe(
      "Olá, Rosalinda! Não lhe quero ocupar mais tempo com o pedido #612 (recolha de monos): esta é a última mensagem que lhe mando sobre ele. " +
        `Amanhã às 18h arquivo-o, sem compromisso nenhum; se mais tarde precisar, é só responder aqui e abrimo-lo de novo. ${AS_OPCOES_DO_SEGUIMENTO}`,
    );
  });

  it("7. passar a uma pessoa: combinado, vou chamar uma pessoa da equipa — com o horário de todo o lado", () => {
    expect(MENSAGEM_DE_PASSAR_A_UMA_PESSOA).toBe("Combinado, vou chamar uma pessoa da equipa, que lhe responde aqui (de segunda a sábado, das 9h às 20h).");
    expect(ler("src/lib/promessas-publicas.ts")).toContain("ATENDIMENTO = ATENDIMENTO_POR_EXTENSO");
  });

  it("8. a proposta nova: chegou uma proposta para o serviço certo; serve-lhe, ou prefere propor outro valor?", () => {
    const fonte = ler("src/lib/assistente-automatico.ts");
    expect(fonte).toContain("`${ola} Chegou uma proposta de ${pro} para ${servico}: `");
    expect(fonte).toContain("Serve-lhe, ou prefere propor outro valor${comIvaNaResposta(modelo)}?");
    expect(fonte).toContain("const servico = oSeuServico(p.serviceType);");
    expect(fonte).not.toContain("Acabou de receber uma proposta");
  });
});

describe("as frases que o código lê ficam letra a letra", () => {
  it("«Responda 1 para avançar» (os primeiros 23 caracteres) e o reconhecimento do lembrete", () => {
    expect(AS_TRES_OPCOES.slice(0, 23)).toBe("Responda 1 para avançar");
    for (const id of [612, 613]) {
      expect(aUltimaSaidaE(textoDoLembrete({ ...LEMBRETE, pedidoId: id }), id)).toBe("lembrete");
      expect(aUltimaSaidaE(textoDoUltimoAviso({ ...LEMBRETE, pedidoId: id }), id)).toBe("lembrete");
    }
  });

  it("AS_OPCOES_DO_SEGUIMENTO, letra a letra, e o seguimento reconhece-se", () => {
    expect(AS_OPCOES_DO_SEGUIMENTO).toBe("Responda 1 para escolher o parceiro, 2 se precisar de outra data, ou 3 para cancelar.");
    for (const t of [textoDaMensagem1(SEGUIMENTO), textoDaMensagem2(SEGUIMENTO), textoDaMensagem3(SEGUIMENTO)]) {
      expect(eMensagemDoSeguimento(t, 612)).toBe(true);
    }
  });
});

describe("as regras que não podem falhar", () => {
  it("«parceiro», nunca «profissional»; sem «no próprio dia»; sem «IA» nem «virtual»; no máximo um emoji", () => {
    for (const t of todos()) {
      expect(t).not.toMatch(/profissiona/i);
      expect(t).not.toMatch(/pr[oó]prio dia/i);
      expect(t).not.toMatch(/\bIA\b|virtual|intelig[eê]ncia artificial/i);
      expect((t.match(/\p{Extended_Pictographic}/gu) ?? []).length).toBeLessThanOrEqual(1);
    }
  });

  it("o preço sem IVA nunca aparece sozinho", () => {
    for (const t of todos()) {
      const semIva = t.match(/[\d ,]+ € \+ IVA/g) ?? [];
      const comIva = t.match(/[\d ,]+ € com IVA/g) ?? [];
      expect(comIva.length, t).toBeGreaterThanOrEqual(semIva.length);
    }
  });

  it("o trabalho é do parceiro, nunca da CLYON", () => {
    for (const t of todos()) expect(t).not.toMatch(/\b(levamos|recolhemos|fazemos|carregamos)\b/i);
  });

  it("português de Portugal, sem o do Brasil", () => {
    for (const t of todos()) expect(t).not.toMatch(/\bvocê\b|\bseu time\b|\bcelular\b|\bequipe\b|\bgostaria de te\b|\bestá sendo\b/i);
  });
});

describe("as traduções fixas — sem elas, o cliente estrangeiro não recebe a mensagem", () => {
  it("as frases novas da validade, do seguimento e da passagem a uma pessoa, em inglês, francês e espanhol", () => {
    const ms = todos().filter((t) => !t.includes("Só preciso de:") && !(t.includes("continua guardado") && !t.includes("para quando lhe der jeito")) && !t.includes("Ainda falta:") && !t.includes("arquivei"));
    for (const l of ["en", "fr", "es"] as const) {
      expect(ms.filter((m) => traducaoFixa(m, l) == null), l).toEqual([]);
    }
    expect(traducaoFixa(textoDoUltimoAviso(LEMBRETE), "fr")).toContain("c'est le dernier message que je vous envoie à son sujet");
    expect(traducaoFixa(textoDoFechoAoCliente(612), "es")).toBe(
      "Para que no quede pendiente, el pedido n.º 612 ha sido archivado, sin ningún compromiso por su parte. Si todavía lo necesita, responda a este mensaje y lo volvemos a abrir. " +
        `Si nadie lo toca, un pedido archivado se elimina ${DIAS_DE_RETENCAO_DOS_PEDIDOS} días después; solo queda un registro sin su contacto.`,
    );
  });
});

describe("o aviso ao modelo", () => {
  it("escreve como uma pessoa simpática ao telemóvel, frases curtas, sem jargão, sem repetir o cliente", () => {
    expect(AVISO_AO_MODELO).toContain("Escreve como uma pessoa simpática a escrever ao telemóvel");
    expect(AVISO_AO_MODELO).toContain("Frases curtas, palavras do dia a dia, uma ideia por frase.");
    expect(AVISO_AO_MODELO).toContain("«taxa da plataforma» só quando for mesmo preciso");
    expect(AVISO_AO_MODELO).toContain("Não repitas o que o cliente acabou de dizer");
    expect(AVISO_AO_MODELO).toContain("No máximo um emoji");
    expect(AVISO_AO_MODELO).toContain("Português de Portugal (nunca o do Brasil)");
  });
});
