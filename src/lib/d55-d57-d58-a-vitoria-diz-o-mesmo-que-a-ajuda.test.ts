import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { perguntasDoProfissional } from "./ajuda-plataforma";
import { respostaAoCandidato, comANotaDaZonaCoberta } from "./candidato-a-parceiro";
import { NOTA_DE_ZONA_JA_COBERTA } from "./pagina-de-recrutamento";
import { traducaoFixa } from "./traducoes-fixas-da-vitoria";
import { decidirPelaIntencao } from "./vitoria-agente/intencao";
import { decidirARespostaAoProfissional, qualTemaDoParceiro, respostaAoProfissional } from "./vitoria-aos-profissionais";
import {
  FATURAS_DO_TRABALHO_RESPOSTA,
  FOLHA_DE_HORAS_RESPOSTA,
  REGIME_DE_IVA_OBRIGATORIO_TEXTO,
} from "./textos-aos-parceiros";

/*
 * d55 / d57 / d58 (04-12-2026), a parte do I&D: a Vitória responde ao regime
 * de IVA, às faturas e à folha de horas com a MESMA frase da Ajuda, e a quem
 * vem de uma zona já coberta diz que fica em lista.
 * relógio: datas explícitas (o novo modelo vigora a 20-12-2026).
 */
const DEPOIS = new Date("2026-12-20T12:00:00Z");

const FRASES: Array<[string, string]> = [
  // regime de iva
  ["tenho de confirmar o regime de iva?", "regime_de_iva"],
  ["sou isento de iva, o que escolho?", "regime_de_iva"],
  ["tenho de indicar o tipo de fatura?", "regime_de_iva"],
  // fatura única
  ["que fatura passo ao cliente?", "fatura_unica"],
  ["que fatura emito nos trabalhos novos?", "fatura_unica"],
  ["que IVA cobro ao cliente?", "fatura_unica"],
  ["o que muda no dia 16?", "fatura_unica"],
  ["agora é uma só fatura?", "fatura_unica"],
  ["quantas faturas tem um trabalho?", "fatura_unica"],
  ["Quantas facturas tenho de fazer", "fatura_unica"],
  ["são duas faturas ou uma?", "fatura_unica"],
  // folha de horas
  ["como preencho a folha de horas?", "folha_de_horas"],
  ["a app não me deixa dar por feito", "folha_de_horas"],
  ["não me deixa dar o trabalho por feito, porquê?", "folha_de_horas"],
  ["como preencho as horas da mudança?", "folha_de_horas"],
];

describe("a Vitória percebe o regime, as faturas e a folha de horas", () => {
  for (const [frase, tema] of FRASES) {
    it(`«${frase}» é ${tema}`, () => {
      expect(qualTemaDoParceiro(frase)).toBe(tema);
    });
  }

  it("o que não é disto não é apanhado", () => {
    expect(qualTemaDoParceiro("estou livre dia 16 para a mudança")).toBeNull();
    expect(qualTemaDoParceiro("que horas são")).toBeNull();
    expect(qualTemaDoParceiro("o cliente pagou-me em dinheiro sem iva")).toBe("pagou_em_dinheiro");
    expect(qualTemaDoParceiro("a minha conta está bloqueada")).toBe("stand_by");
  });
});

describe("a resposta é a da Ajuda, palavra por palavra", () => {
  const resposta = (t: string) => {
    const d = decidirARespostaAoProfissional({ texto: t, agora: DEPOIS, interruptorLigado: true });
    return d.tipo === "resposta" ? d.texto : null;
  };

  it("regime, faturas e folha de horas", () => {
    expect(resposta("tenho de confirmar o regime de iva?")).toBe(REGIME_DE_IVA_OBRIGATORIO_TEXTO);
    expect(resposta("quantas faturas tem um trabalho?")).toBe(FATURAS_DO_TRABALHO_RESPOSTA);
    expect(resposta("como preencho a folha de horas?")).toBe(FOLHA_DE_HORAS_RESPOSTA);
  });

  it("nenhum dos três tira a resposta à Ajuda: as perguntas da Ajuda têm o mesmo texto", () => {
    const ajuda = perguntasDoProfissional(null, DEPOIS);
    const de = (p: string) => ajuda.find((x) => x.pergunta === p)?.resposta;
    expect(resposta("tenho de confirmar o regime de iva?")).toBe(de("Tenho de confirmar o regime de IVA?"));
    expect(resposta("quantas faturas tem um trabalho?")).toBe(de("Quantas faturas tem um trabalho?"));
    expect(resposta("como preencho a folha de horas?")).toBe(de("Como preencho a folha de horas numa mudança?"));
  });

  it("«quem me paga» diz as faturas com a frase única, sem a frase própria", () => {
    expect(respostaAoProfissional("quem_me_paga")).toContain(FATURAS_DO_TRABALHO_RESPOSTA);
    expect(respostaAoProfissional("quem_me_paga")).not.toMatch(/uma só fatura, pelo total/);
  });

  it("o regime não leva o «regime confirmado» nem aconselha", () => {
    expect(REGIME_DE_IVA_OBRIGATORIO_TEXTO).not.toMatch(/regime confirmado/i);
    expect(REGIME_DE_IVA_OBRIGATORIO_TEXTO).toContain("contabilista");
  });

  it("sem o interruptor ligado, nada muda: como antes (nada é enviado)", () => {
    const d = decidirARespostaAoProfissional({ texto: "quantas faturas tem um trabalho?", agora: DEPOIS, interruptorLigado: false });
    expect(d).toEqual({ tipo: "como_antes" });
  });

  it("a fonte da Vitória não escreve datas nem números à mão nestes temas", () => {
    const fonte = readFileSync(join(process.cwd(), "src/lib/vitoria-aos-profissionais.ts"), "utf8");
    expect(fonte).not.toMatch(/15-12/);
    expect(fonte).not.toMatch(/\b1[56]\/12\b/);
  });
});

describe("d58 — a quem vem de zona já coberta, fica em lista", () => {
  it("a resposta ao candidato leva a nota do formulário, e só quando a zona está coberta", () => {
    expect(respostaAoCandidato("almada", true).split("\n")).toContain(NOTA_DE_ZONA_JA_COBERTA);
    expect(respostaAoCandidato("almada").split("\n")).toHaveLength(3);
    expect(respostaAoCandidato("almada")).not.toContain(NOTA_DE_ZONA_JA_COBERTA);
  });

  it("não promete trabalho nem fala de «profissional» ao candidato", () => {
    const r = respostaAoCandidato("almada", true);
    expect(r).not.toMatch(/profissional/i);
    expect(r).not.toMatch(/muito trabalho|garant/i);
  });

  it("a resposta do modelo recebe a nota uma só vez", () => {
    const base = "Obrigada pelo interesse! Candidate-se aqui: https://clyon.pt/quero-ser-parceiro";
    expect(comANotaDaZonaCoberta(base, true)).toBe(`${base}\n${NOTA_DE_ZONA_JA_COBERTA}`);
    expect(comANotaDaZonaCoberta(comANotaDaZonaCoberta(base, true), true).split(NOTA_DE_ZONA_JA_COBERTA)).toHaveLength(2);
    expect(comANotaDaZonaCoberta(base, false)).toBe(base);
  });

  it("a decisão pela intenção leva a nota nos dois caminhos", () => {
    const l = {
      intencao: "candidato_a_parceiro",
      respondeAPergunta: false,
      resposta: "Obrigada pelo interesse em trabalhar connosco! [ligação da candidatura]",
    } as unknown as Parameters<typeof decidirPelaIntencao>[0];
    const com = decidirPelaIntencao(l, { perguntaPendente: null, zona: "almada", zonaJaCoberta: true });
    const sem = decidirPelaIntencao(l, { perguntaPendente: null, zona: "almada" });
    expect(com).toMatchObject({ tipo: "candidato" });
    expect((com as { texto: string }).texto).toContain(NOTA_DE_ZONA_JA_COBERTA);
    expect((sem as { texto: string }).texto).not.toContain(NOTA_DE_ZONA_JA_COBERTA);
  });

  it("tem tradução fixa nas três línguas, e a resposta inteira também", () => {
    for (const lingua of ["en", "fr", "es"] as const) {
      expect(traducaoFixa(respostaAoCandidato("almada", true), lingua), lingua).not.toBeNull();
    }
  });
});
