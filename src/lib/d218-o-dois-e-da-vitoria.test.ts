import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { lerRespostaAoLembrete } from "./validade-do-orcamento";
import { MENSAGEM_DE_PASSAR_A_UMA_PESSOA, QUAL_E_A_DUVIDA, QUAL_E_A_DUVIDA_OU_A_DATA } from "./voz-da-vitoria";
import {
  perguntaPorqueAsPropostasSaoDiferentes,
  PORQUE_AS_PROPOSTAS_SAO_DIFERENTES,
  respostaFrequente,
} from "./perguntas-frequentes-da-vitoria";
import { AVISO_AO_MODELO } from "./vitoria-agente/aviso-ao-modelo";
import { motivoParaBloquearOAgente } from "./vitoria-agente/guarda";
import { quemResponde } from "./vitoria-agente/ao-vivo";
import { pedeUmaPessoa } from "./whatsapp-recolha";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { comORelogioEm } from "./relogio-dos-testes";

comORelogioEm(new Date("2026-12-05T10:00:00Z"));

/**
 * O «2» É DA VITÓRIA — d218 (CEO e dono, 05-12-2026), o #712 (inventado aqui:
 * nada de dados de pessoas). O lembrete dizia «Responda 1 para avançar, 2 se
 * tiver dúvidas ou quiser outra data, ou 3 se já não precisar»; a cliente
 * respondeu «2», levou «vou chamar uma pessoa da equipa», e a dúvida era
 * «porque é que os valores das propostas são tão diferentes?».
 *
 * A conversa do «2» com o código à volta está em d2-cancelar-pelo-lembrete
 * (lembrete do orçamento) e d83-seguimento-do-cliente (seguimento); a resposta
 * do agente, na 13.ª conversa de teste (d92-vitoria-agente-fases-4-e-5).
 */

const CODIGO = readFileSync("src/lib/whatsapp-negociacao.ts", "utf8").replace(/\r\n/g, "\n");

/** O ramo do «2» dentro de uma função: do `if (leitura === "duvidas") {` ao primeiro `return;`. */
function oRamoDoDois(inicioDaFuncao: string): string {
  const corpo = CODIGO.slice(CODIGO.indexOf(inicioDaFuncao));
  const i = corpo.indexOf('if (leitura === "duvidas") {');
  expect(i, inicioDaFuncao).toBeGreaterThan(-1);
  return corpo.slice(i, corpo.indexOf("return;", i));
}

describe("d218 — o «2» (e as respostas iguais) leva a uma pergunta da Vitória", () => {
  it("o «2», «tenho dúvidas» e «outra data» lêem-se todos como a mesma resposta", () => {
    for (const t of ["2", "2.", "opção 2", "tenho dúvidas", "Tenho uma dúvida", "outra data", "Prefiro outra data"]) {
      expect(lerRespostaAoLembrete(t), t).toBe("duvidas");
    }
  });

  it("no lembrete do orçamento e no seguimento: pergunta qual é a dúvida ou a data, sem passar à equipa", () => {
    for (const f of ["export async function responderAoLembreteDoOrcamento(", "export async function responderAoSeguimentoDoCliente("]) {
      const ramo = oRamoDoDois(f);
      expect(ramo, f).toContain("QUAL_E_A_DUVIDA_OU_A_DATA");
      expect(ramo, f).not.toContain("passarAUmaPessoa");
      expect(ramo, f).not.toContain("interromperNumeroWhatsApp");
    }
  });

  it("no lembrete do que falta («2 se tiver uma dúvida»): a mesma pergunta, sem a data", () => {
    const i = CODIGO.indexOf('if (r.tipo === "duvida") {');
    const ramo = CODIGO.slice(i, CODIGO.indexOf("return;", i));
    expect(ramo).toContain("QUAL_E_A_DUVIDA");
    expect(ramo).not.toContain("passarAUmaPessoa");
  });

  it("a pergunta é da Vitória, curta, e nunca diz que chama uma pessoa", () => {
    for (const t of [QUAL_E_A_DUVIDA_OU_A_DATA, QUAL_E_A_DUVIDA]) {
      expect(t).not.toContain("pessoa");
      expect(t).toMatch(/dúvida/);
      expect(motivoParaBloquearOAgente(t, [])).toBeNull();
      for (const l of ["en", "fr", "es"] as const) expect(traducaoFixa(t, l), `${l}: ${t}`).not.toBeNull();
    }
    expect(QUAL_E_A_DUVIDA_OU_A_DATA).toContain("dia");
    expect(QUAL_E_A_DUVIDA_OU_A_DATA).not.toBe(MENSAGEM_DE_PASSAR_A_UMA_PESSOA);
  });

  it("a resposta que vem a seguir vai ao agente (conversa livre); o «2» sozinho fica com o código", () => {
    const base = { temPedidos: true, interrompida: false, recolhaEmCurso: false, imagens: 0, videos: 0, perguntaDeDadosAEspera: false };
    expect(quemResponde({ ...base, texto: "Porque é que os valores das propostas são tão diferentes?" }).quem).toBe("agente");
    expect(quemResponde({ ...base, texto: "Preferia na próxima semana, de manhã" }).quem).toBe("agente");
    expect(quemResponde({ ...base, texto: "2" }).quem).toBe("regras");
    // A conversa não ficou com a equipa: o «2» já não interrompe o número.
    expect(quemResponde({ ...base, interrompida: true, texto: "Porque é que os valores são tão diferentes?" }).quem).toBe("regras");
  });

  it("quem pede uma pessoa ainda passa à equipa", () => {
    for (const t of ["Quero falar com uma pessoa", "Prefiro falar com uma pessoa da equipa.", "Posso falar com alguém?"]) {
      expect(pedeUmaPessoa(t), t).toBe(true);
    }
    expect(AVISO_AO_MODELO).toMatch(/Só quando é mesmo preciso: o cliente pede uma pessoa/);
  });
});

describe("d218 — «porque é que as propostas têm valores tão diferentes?»", () => {
  it("reconhece a pergunta, e não a confunde com outras", () => {
    for (const t of [
      "Porque é que os valores das propostas são tão diferentes?",
      "porque os preços são tão diferentes",
      "Porquê tanta diferença entre os orçamentos?",
      "Why are the quotes so different?",
    ]) {
      expect(perguntaPorqueAsPropostasSaoDiferentes(t), t).toBe(true);
    }
    for (const t of ["Qual é a diferença entre carga e valor total?", "O valor já tem IVA?", "Fico com a proposta mais barata", "2"]) {
      expect(perguntaPorqueAsPropostasSaoDiferentes(t), t).toBe(false);
    }
  });

  it("a resposta tem os pontos todos: empresa independente, os custos, o mesmo pedido, aprovados, local autorizado, cuidado, pagar no fim", () => {
    const r = PORQUE_AS_PROPOSTAS_SAO_DIFERENTES;
    for (const s of [
      "empresa independente",
      "distância",
      "carrinha e a equipa",
      "agenda",
      "regime de IVA",
      "isentos",
      "mesmas fotografias",
      "mesma descrição",
      "aprovados pela CLYON",
      "local autorizado",
      "não quer dizer menos cuidado",
      "paga diretamente ao parceiro",
      "no fim do trabalho",
    ]) {
      expect(r, s).toContain(s);
    }
  });

  it("sem o que não se promete: a CLYON não faz o trabalho, «parceiro», sem «no próprio dia», sem «verificados» de todos", () => {
    const r = PORQUE_AS_PROPOSTAS_SAO_DIFERENTES;
    expect(r).not.toMatch(/profissiona/i);
    expect(r).not.toMatch(/pr[óo]prio dia/i);
    expect(r).not.toMatch(/verificad/i);
    expect(r).not.toMatch(/a CLYON (faz|leva|recolhe)/i);
    expect(r).not.toMatch(/\binclui\b/i);
    // A guarda do agente deixa-a sair tal e qual.
    expect(motivoParaBloquearOAgente(r, [])).toBeNull();
    for (const l of ["en", "fr", "es"] as const) expect(traducaoFixa(r, l), l).not.toBeNull();
  });

  it("as regras respondem-na (respostaFrequente) e o agente lê-a no aviso ao modelo", () => {
    expect(respostaFrequente("Porque é que os valores das propostas são tão diferentes?", new Date("2026-12-05T10:00:00Z"))).toContain(PORQUE_AS_PROPOSTAS_SAO_DIFERENTES);
    expect(AVISO_AO_MODELO).toContain(PORQUE_AS_PROPOSTAS_SAO_DIFERENTES);
    expect(AVISO_AO_MODELO).toContain("Ter respondido a um lembrete não é motivo para passar à equipa.");
    const accoes = readFileSync("src/lib/vitoria-agente/accoes-na-base.ts", "utf8");
    expect(accoes).toContain("resposta: PORQUE_AS_PROPOSTAS_SAO_DIFERENTES");
  });
});
