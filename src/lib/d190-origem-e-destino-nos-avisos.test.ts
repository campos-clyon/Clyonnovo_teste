import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/*
 * d190 (02-12-2026) — ORIGEM → DESTINO E KM NAS MENSAGENS QUE CONVIDAM O
 * PARCEIRO PARA UMA MUDANÇA.
 *
 * O parceiro do #717 perguntou pelo WhatsApp para onde ia a mudança: o destino
 * estava gravado e os ecrãs mostravam-no, mas os convites (WhatsApp do pedido e
 * do Trabalho CLYON, push, email) e as perguntas da Vitória só levavam a
 * origem. Guarda-se aqui:
 *   (a) numa mudança, «Origem → Destino · N km de percurso · a X km de si»;
 *       noutros serviços fica como estava;
 *   (b) antes da contratação nunca sai a morada de destino nem o código
 *       postal completo — só a localidade;
 *   (c) as 4 chamadas da distribuição levam o destino, e todos os sítios que
 *       montam o pedido para a distribuição o preenchem;
 *   (d) as perguntas da Vitória dizem o serviço e onde, e continuam a ser
 *       reconhecidas quando o parceiro responde.
 * Localidades e moradas de exemplo inventadas.
 */

const capturados: Array<{ subject: string; html: string; text: string }> = [];
vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: async (a: { subject: string; html: string; text: string }) => {
        capturados.push(a);
        return { error: null };
      },
    };
  },
}));

import {
  destinoDoPedidoParaOAviso,
  origemEDestinoParaOAviso,
  origemEDestinoEmPalavras,
} from "./origem-e-destino-no-aviso";
import { avisoDePedidoAoProfissional } from "./aviso-de-pedido-ao-profissional";
import { avisoDeOfertaAoProfissional } from "./aviso-de-oferta-clyon";
import { avisoDePedidoNovo } from "./textos-dos-avisos-ao-profissional";
import { avisarProfissional } from "./email-profissional";
import { mensagemDeDisponibilidade, pedidoDaPerguntaDeDisponibilidade } from "./vitoria-agente/disponibilidade";
import { avisoDaPerguntaNaApp, pedidoDaPergunta } from "./vitoria-agente/pergunta-ao-parceiro";
import { mensagemAoParceiro } from "./vitoria-agente/propostas-do-agente";
import { sobreOPedido } from "./vitoria-agente/sobre-o-pedido";

const MORADA_DESTINO = "Rua Inventada das Flores 12, 2800-123 Almada";
const CRU_DA_MUDANCA = JSON.stringify({
  destinationAddress: { formattedAddress: MORADA_DESTINO, city: "Almada", postalCode: "2800-123" },
  movingDistance: { distanceKm: 14.2, isEstimate: true },
});
const TAXAS = { cliente: 0, profissional: 0.15 };
const agora = new Date("2026-12-02T10:00:00Z");

/** Nada que aponte a uma casa: nem a rua, nem o código postal de 7 dígitos. */
function semMoradaNemCodigoPostal(texto: string) {
  expect(texto).not.toContain("Rua Inventada");
  expect(texto).not.toMatch(/\b\d{4}-\d{3}\b/);
}

describe("d190 (a) — a linha «onde», numa só função", () => {
  it("numa mudança com destino: origem → destino · km de percurso · km de si", () => {
    expect(
      origemEDestinoParaOAviso({
        servico: "mudanca",
        localidade: "Alfragide",
        localidadeDestino: "Almada",
        percursoKm: 14.2,
        distanciaKm: 6.6,
      }),
    ).toBe("Alfragide → Almada · 14 km de percurso · a 7 km de si");
  });

  it("numa mudança sem destino gravado fica como estava", () => {
    expect(origemEDestinoParaOAviso({ servico: "mudanca", localidade: "Alfragide", distanciaKm: 7 })).toBe(
      "Alfragide · a 7 km de si",
    );
  });

  it("noutros serviços o destino não entra, mesmo que venha", () => {
    expect(
      origemEDestinoParaOAviso({
        servico: "recolha_moveis",
        localidade: "Sintra",
        localidadeDestino: "Almada",
        percursoKm: 30,
        distanciaKm: 7,
      }),
    ).toBe("Sintra · a 7 km de si");
  });

  it("um código postal colado à localidade sai fora", () => {
    expect(
      origemEDestinoEmPalavras({ servico: "Mudança", localidade: "2610-001 Alfragide", localidadeDestino: "2800-123 Almada" }),
    ).toBe("Alfragide → Almada");
  });
});

describe("d190 (b) — o destino que entra nos avisos é só a localidade e os km", () => {
  it("lê a localidade e o percurso do pedido, nunca a morada nem o código postal", () => {
    const d = destinoDoPedidoParaOAviso("mudanca", CRU_DA_MUDANCA);
    expect(d).toEqual({ localidadeDestino: "Almada", percursoKm: 14.2 });
    semMoradaNemCodigoPostal(JSON.stringify(d));
  });

  it("noutros serviços, ou sem JSON legível, nada", () => {
    expect(destinoDoPedidoParaOAviso("recolha_moveis", CRU_DA_MUDANCA)).toEqual({ localidadeDestino: null, percursoKm: null });
    expect(destinoDoPedidoParaOAviso("mudanca", "{partido")).toEqual({ localidadeDestino: null, percursoKm: null });
  });
});

describe("d190 (a/b) — os textos dos convites, com e sem destino", () => {
  const base = {
    pedidoId: 717,
    localidade: "Alfragide",
    servico: "mudanca",
    descricao: `Morada: ${MORADA_DESTINO}`,
    urgencia: null,
    distanciaKm: 7,
    link: "https://clyon.pt/profissionais/pedidos/abc",
  };

  it("WhatsApp do pedido normal", () => {
    const com = avisoDePedidoAoProfissional(
      null,
      { ...base, valorDesejadoCliente: 150, baseDoPreco: "hora", taxas: TAXAS, localidadeDestino: "2800-123 Almada", percursoKm: 14.2 },
      agora,
    );
    expect(com).toContain("📍 Alfragide → Almada · 14 km de percurso · a 7 km de si");
    semMoradaNemCodigoPostal(com);
    const sem = avisoDePedidoAoProfissional(null, { ...base, valorDesejadoCliente: 150, baseDoPreco: "hora", taxas: TAXAS }, agora);
    expect(sem).toContain("📍 Alfragide · a 7 km de si");
    expect(sem).not.toContain("→");
  });

  it("WhatsApp do Trabalho CLYON", () => {
    const com = avisoDeOfertaAoProfissional(
      null,
      { ...base, valor: 300, ganhos: 255, modo: "distribuida", localidadeDestino: "Almada", percursoKm: 14.2 },
      agora,
    );
    expect(com).toContain("📍 Alfragide → Almada · 14 km de percurso · a 7 km de si");
    semMoradaNemCodigoPostal(com);
    const recolha = avisoDeOfertaAoProfissional(
      null,
      { ...base, servico: "recolha_moveis", valor: 100, ganhos: 85, modo: "distribuida", localidadeDestino: "Almada", percursoKm: 14 },
      agora,
    );
    expect(recolha).toContain("📍 Alfragide · a 7 km de si");
    expect(recolha).not.toContain("Almada");
  });

  it("push (pedido e Trabalho CLYON)", () => {
    const pedido = avisoDePedidoNovo({ pedidoId: 717, servico: "Mudança", cidade: "Alfragide", distanciaKm: 7, recebe: 100, localidadeDestino: "Almada", percursoKm: 14.2 });
    expect(pedido.body).toContain("Alfragide → Almada · 14 km de percurso · a 7 km de si.");
    const clyon = avisoDePedidoNovo({ pedidoId: 717, servico: "Mudança", cidade: "Alfragide", distanciaKm: 7, recebe: 100, trabalhoClyon: true, localidadeDestino: "Almada", percursoKm: 14.2 });
    expect(clyon.body).toContain("Alfragide → Almada · 14 km de percurso · a 7 km de si.");
    const sem = avisoDePedidoNovo({ pedidoId: 9, servico: "Recolha de móveis", cidade: "Sintra", distanciaKm: 7, recebe: 50 });
    expect(sem.body.startsWith("Sintra · a 7 km de si.")).toBe(true);
  });

  describe("email", () => {
    beforeEach(() => {
      capturados.length = 0;
      process.env.RESEND_API_KEY = "teste";
    });
    const aviso = {
      paraEmail: "pro@exemplo.pt",
      paraNome: "Parceiro",
      pedidoId: 717,
      token: "abc",
      serviceType: "mudanca",
      zona: "Alfragide",
      urgencia: null,
      descricao: null,
      quantidadeDeFotos: 0,
      valorDesejadoCliente: 150,
      recebeLiquido: 127.5,
      distanciaKm: 7,
      precisaGuiaTransporte: false,
      baseUrl: "https://clyon.pt",
    };

    it("pedido normal: assunto, primeira frase, texto e HTML levam origem → destino e o percurso", async () => {
      await avisarProfissional({ ...aviso, localidadeDestino: "Almada", percursoKm: 14.2 });
      const m = capturados[0];
      expect(m.subject).toContain("Alfragide → Almada");
      expect(m.text).toContain("Alfragide → Almada");
      expect(m.text).toContain("Percurso: 14 km de percurso");
      expect(m.html).toContain("Alfragide → Almada · 14 km de percurso · a 7 km de si");
      for (const t of [m.subject, m.text, m.html]) semMoradaNemCodigoPostal(t);
    });

    it("Trabalho CLYON: o assunto diz de onde para onde", async () => {
      await avisarProfissional({ ...aviso, valorFixo: 255, valorDoTrabalho: 300, localidadeDestino: "Almada", percursoKm: 14.2 });
      expect(capturados[0].subject).toBe("Trabalho CLYON · Alfragide → Almada — ganhos estimados 255,00 €");
    });

    it("sem destino, como estava", async () => {
      await avisarProfissional({ ...aviso, serviceType: "recolha_moveis", zona: "Sintra" });
      expect(capturados[0].subject).toBe("Pedido novo #717 · Recolha de móveis · Sintra");
      expect(capturados[0].text).not.toContain("Percurso");
    });
  });
});

describe("d190 (d) — as perguntas da Vitória dizem o serviço e onde", () => {
  const sobre = sobreOPedido({ serviceType: "mudanca", city: "Alfragide", rawOrderJson: CRU_DA_MUDANCA });

  it("o serviço e origem → destino, sem a morada", () => {
    expect(sobre).toBe("mudança, Alfragide → Almada");
    expect(sobreOPedido({ serviceType: "recolha_moveis", city: "Sintra", rawOrderJson: CRU_DA_MUDANCA })).toBe(
      "recolha de móveis, Sintra",
    );
  });

  it("a pergunta das datas leva-o e continua a ser reconhecida", () => {
    const m = mensagemDeDisponibilidade(717, "amanhã", sobre);
    expect(m).toBe("O cliente do pedido #717 (mudança, Alfragide → Almada) pergunta se consegue amanhã. Consegue? Responda com o dia que pode.");
    expect(pedidoDaPerguntaDeDisponibilidade(m)).toBe(717);
    expect(pedidoDaPergunta(m)).toBe(717);
    semMoradaNemCodigoPostal(m);
    // Sem `sobre`, como estava.
    expect(mensagemDeDisponibilidade(717, "amanhã")).toBe("O cliente do pedido #717 pergunta se consegue amanhã. Consegue? Responda com o dia que pode.");
  });

  it("a pergunta da condição leva-o e continua a ser reconhecida", () => {
    const m = mensagemAoParceiro({ pedidoId: 717, valorDoParceiro: 200 } as Parameters<typeof mensagemAoParceiro>[0], "sábado de manhã", sobre);
    expect(m).toContain("O cliente do pedido #717 (mudança, Alfragide → Almada) quer escolher a sua proposta");
    expect(pedidoDaPergunta(m)).toBe(717);
  });

  it("o aviso na app também", () => {
    expect(avisoDaPerguntaNaApp({ pedidoId: 717, condicao: "amanhã", rondaId: "717@x", sobre }).titulo).toBe(
      "Pergunta do cliente — pedido #717 (mudança, Alfragide → Almada)",
    );
    expect(avisoDaPerguntaNaApp({ pedidoId: 717, condicao: "amanhã" }).titulo).toBe("Pergunta do cliente — pedido #717");
  });
});

describe("d190 (b/c) — no código: as 4 chamadas levam o destino, e ninguém o esquece", () => {
  const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
  const semComentarios = (s: string) => s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");
  const DISTRIBUIR = semComentarios(ler("src/lib/distribuir-pedido.ts"));

  const bloco = (inicio: string) => {
    const i = DISTRIBUIR.indexOf(inicio);
    expect(i).toBeGreaterThan(-1);
    // Até ao fim da chamada: «});» nos objectos, «new Date()» nos textos do WhatsApp.
    const fins = [DISTRIBUIR.indexOf("});", i), DISTRIBUIR.indexOf("new Date()", i)].filter((x) => x > i);
    return DISTRIBUIR.slice(i, Math.min(...fins));
  };

  it("email, push, WhatsApp do Trabalho CLYON e WhatsApp do pedido normal", () => {
    for (const inicio of [
      "await avisarProfissional({",
      "await avisarProfissionalDePedidoPorPush({",
      "avisoDeOfertaAoProfissional(",
      "avisoDePedidoAoProfissional(",
    ]) {
      const b = bloco(inicio);
      expect(b, inicio).toContain("localidadeDestino: pedido.localidadeDestino");
      expect(b, inicio).toContain("percursoKm: pedido.percursoKm");
    }
  });

  it("o destino é obrigatório no pedido para a distribuição (um chamador novo não o esquece)", () => {
    const i = DISTRIBUIR.indexOf("export type PedidoParaDistribuicao");
    const tipo = DISTRIBUIR.slice(i, DISTRIBUIR.indexOf("};", i));
    expect(tipo).toMatch(/\blocalidadeDestino: string \| null;/);
    expect(tipo).toMatch(/\bpercursoKm: number \| null;/);
  });

  it("todos os sítios que chamam a distribuição preenchem o destino", () => {
    const chamadores = [
      "src/app/api/admin/trabalhos-clyon/route.ts",
      "src/app/api/admin/negociacoes/redistribuir/route.ts",
      "src/lib/correr-o-alcance.ts",
      "src/lib/enviar-aos-profissionais.ts",
      "src/lib/recomecar-do-zero.ts",
      "src/lib/mudanca-com-parceiros-escolhidos.ts",
    ];
    for (const f of chamadores) {
      const s = semComentarios(ler(f));
      expect(s, f).toContain("distribuirPedido(");
      expect(s, f).toMatch(/destinoDoPedidoParaOAviso\(|localidadeDestino:/);
    }
    // Duas montagens em trabalhos-clyon: as duas com o destino.
    const tc = semComentarios(ler("src/app/api/admin/trabalhos-clyon/route.ts"));
    expect(tc.split("...destinoDoPedidoParaOAviso(pedido.serviceType, pedido.rawOrderJson)").length - 1).toBeGreaterThanOrEqual(2);
  });

  it("nenhum aviso antes de contratado lê a morada de destino nem o código postal", () => {
    for (const f of [
      "src/lib/distribuir-pedido.ts",
      "src/lib/origem-e-destino-no-aviso.ts",
      "src/lib/aviso-de-pedido-ao-profissional.ts",
      "src/lib/aviso-de-oferta-clyon.ts",
      "src/lib/textos-dos-avisos-ao-profissional.ts",
      "src/lib/email-profissional.ts",
      "src/lib/vitoria-agente/sobre-o-pedido.ts",
      "src/lib/vitoria-agente/disponibilidade.ts",
    ]) {
      const s = semComentarios(ler(f));
      expect(s, f).not.toContain("moradaDestino");
      expect(s, f).not.toContain("formattedAddress");
      expect(s, f).not.toMatch(/postalCode/);
    }
  });

  it("o link do pedido mostra o percurso em km", () => {
    const pagina = ler("src/app/profissionais/pedidos/[token]/page.tsx");
    expect(pagina).toContain('["Percurso",');
    expect(pagina).toContain("km da origem ao destino");
  });
});
