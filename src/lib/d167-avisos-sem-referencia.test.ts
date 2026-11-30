import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { textoDoTrabalhoConfirmado } from "./email-proposta";
import { avisoAoProfissional } from "./avisos-do-backoffice";
import { avisoDeDividaNaCarteira } from "./pagar-na-carteira-no-ecra";
import { NADA_A_PAGAR_AGORA_NO_NOVO_MODELO } from "./nada-a-pagar-agora";
import { respostaAoProfissional } from "./vitoria-aos-profissionais";

/*
 * d167 (CEO e dono, 30-11-2026): OS AVISOS AO PARCEIRO SEM NÚMEROS DE
 * REFERÊNCIA, E NENHUMA REFERÊNCIA AUTOMÁTICA POR TRABALHO.
 *
 * A referência gera-se quando o parceiro carrega em «Pagar» na carteira. Os
 * avisos (email, app, WhatsApp) dizem quanto deve e mandam-no lá. Prazos,
 * lembretes e bloqueio ficam iguais. Dados inventados.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");
const semComentarios = (s: string) =>
  s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");

describe("d167 — os avisos não levam números de referência", () => {
  it("«Deve X € — pague na carteira»", () => {
    expect(avisoDeDividaNaCarteira(40)).toBe("Deve 40,00 € à CLYON — pague na carteira, em «Pagar» (Multibanco ou MB WAY).");
  });

  it("o email do trabalho confirmado manda à carteira, mesmo que lhe chegue uma referência", () => {
    const comRef = { entidade: "21921", referencia: "900 100 200", expiraEm: new Date("2026-12-03T12:00:00Z") };
    for (const faturaUnica of [false, true]) {
      const t = textoDoTrabalhoConfirmado({
        pedidoId: 9167,
        liquido: 90,
        destino: "em_mao",
        divida: { recebidoDoCliente: 123, iva: faturaUnica ? 0 : 2.3, comissao: 10, total: faturaUnica ? 10 : 12.3, noNovoModelo: true, faturaUnica, referencia: comRef },
      });
      expect(t.corpo).not.toContain("900 100 200");
      expect(t.corpo).not.toContain("Entidade");
      expect(t.corpo).toContain("em «Pagar»");
      expect(t.botao).toBe("Abrir a carteira");
    }
    const antigo = textoDoTrabalhoConfirmado({
      pedidoId: 9168,
      liquido: 90,
      destino: "em_mao",
      divida: { recebidoDoCliente: 123, iva: 23, comissao: 10, total: 33, referencia: comRef },
    });
    expect(antigo.corpo).not.toContain("900 100 200");
    expect(antigo.corpo).toContain("em «Pagar»");
  });

  it("o aviso do valor corrigido diz quanto deve, sem Ent./Ref.", () => {
    const a = avisoAoProfissional("valor_corrigido", 9167, { referencia: { valor: 12.3 } });
    expect(a.body).toContain("Deve 12,30 € à CLYON — pague na carteira");
    expect(a.body).not.toMatch(/Ent\.|Ref\./);
  });

  it("a Vitória e a ajuda falam do «Pagar», não de «uma referência por trabalho»", () => {
    const r = respostaAoProfissional("pagar_a_taxa");
    expect(r).toContain("«Pagar»");
    expect(r).not.toContain("uma referência por trabalho");
    expect(NADA_A_PAGAR_AGORA_NO_NOVO_MODELO).not.toContain("por email a referência");
    expect(NADA_A_PAGAR_AGORA_NO_NOVO_MODELO).toContain("«Pagar»");
    expect(ler("src/lib/como-funciona-para-o-profissional.ts")).not.toContain("por referência, uma por trabalho");
    expect(ler("src/lib/ajuda-plataforma.ts")).not.toContain("«Gerar referência Multibanco»");
  });
});

describe("d167 — nenhuma referência automática por trabalho", () => {
  it("a confirmação, o «registar recebido» e o «corrigir o pagamento» já não geram referência", () => {
    for (const f of [
      "src/lib/avisar-confirmacao.ts",
      "src/app/api/admin/pagamentos/recebido/route.ts",
      "src/app/api/admin/pagamentos/corrigir-pagamento/route.ts",
      "src/lib/folha-final-no-servidor.ts",
      "src/app/api/admin/negociacoes/valor/route.ts",
    ]) {
      expect(semComentarios(ler(f)), f).not.toContain("gerarReferenciaDaDivida(");
    }
  });

  it("corrigir o valor anula a referência de outro valor e não gera outra", () => {
    const C = semComentarios(ler("src/lib/cobrar-divida-do-profissional.ts"));
    const corpo = C.slice(C.indexOf("export async function acompanharOValorNaReferencia("));
    expect(corpo).toContain('fecharSemPagar(p.id, "cancelado"');
    expect(corpo).toContain("substituirOsAgrupadosDoTrabalho(");
    expect(corpo.slice(0, corpo.indexOf("export function aPagarParaOAviso"))).not.toContain("gerarReferenciaDaDivida(");
  });

  it("a carteira tem o «Pagar» (painel e app CLYON Pro), e a rota gera um pagamento pelo total", () => {
    expect(ler("src/app/api/profissionais/carteira/route.ts")).toContain("pagar,");
    expect(ler("src/app/profissionais/painel/Carteira.tsx")).toContain("<PagarNaCarteira");
    expect(ler("app-pro/src/app/(app)/carteira.tsx")).toContain("<PagarNaCarteira");
    const rota = semComentarios(ler("src/app/api/profissionais/divida/route.ts"));
    expect(rota).toContain("gerarPagamentoNaCarteira(sessao.providerId");
    expect(rota).not.toContain("gerarReferenciaDaDivida");
    // Nem o painel nem a app pedem referências trabalho a trabalho.
    expect(semComentarios(ler("src/app/profissionais/painel/Carteira.tsx"))).not.toContain("Gerar referência Multibanco");
    expect(semComentarios(ler("app-pro/src/app/(app)/carteira.tsx"))).not.toContain("Gerar referência Multibanco");
  });

  it("o webhook e as duas conferências conhecem o pagamento na carteira", () => {
    expect(ler("src/app/api/pagamentos/webhook/route.ts")).toContain("idDoAgrupado(aviso.identificador)");
    expect(ler("src/app/api/cron/conferir-pagamentos/route.ts")).toContain("agrupadosParaSondar(");
    expect(ler("src/app/api/admin/pagamentos/conferir/route.ts")).toContain("conferirAgrupado(");
  });

  it("os prazos, lembretes e bloqueio por dívida não mudaram de sítio: leem as mesmas linhas", () => {
    // A linha de cada trabalho pago continua a ser de `pagamentos`, pelo `darPorPago` de sempre.
    const P = semComentarios(ler("src/lib/aplicar-pagamento-na-carteira.ts"));
    expect(P).toContain("await darPorPago(linhaId, i.negociacaoId");
    expect(P).toContain("parte: i.parte,");
  });
});
