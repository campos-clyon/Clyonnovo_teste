import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { numeroParaWhatsApp, linkDeWhatsApp } from "./link-de-whatsapp";

/**
 * O orçamento tem de chegar ao telemóvel certo.
 *
 * "Coloque nessa tela a opção de enviar o orçamento direto para o cliente."
 * — 11-09-2026.
 *
 * O que se guarda aqui não é o formato do link: é que um número mal montado
 * não abre uma conversa com outra pessoa. O `wa.me` aceita nove dígitos sem se
 * queixar e leva-os a um número de outro país — a mensagem sai, parece enviada,
 * e o cliente nunca a recebe.
 */

describe("os números como as pessoas os escrevem", () => {
  it("nove dígitos são portugueses e levam o indicativo", () => {
    expect(numeroParaWhatsApp("960000556")).toBe("351960000556");
  });

  it("espaços, traços e parênteses não são o número", () => {
    expect(numeroParaWhatsApp("960 000 556")).toBe("351960000556");
    expect(numeroParaWhatsApp("960-000-556")).toBe("351960000556");
    expect(numeroParaWhatsApp(" (+351) 960 000 556 ")).toBe("351960000556");
  });

  it("o +351 e o 00351 chegam ao mesmo sítio", () => {
    expect(numeroParaWhatsApp("+351960000556")).toBe("351960000556");
    expect(numeroParaWhatsApp("00351960000556")).toBe("351960000556");
  });

  it("de outro país, com o indicativo escrito com + ou 00, vai como está (21-10-2026)", () => {
    expect(numeroParaWhatsApp("+44 7700 900123")).toBe("447700900123");
    expect(numeroParaWhatsApp("0044 7700 900123")).toBe("447700900123");
    expect(numeroParaWhatsApp("+33 6 12 34 56 78")).toBe("33612345678");
    // Sem o sinal, desde 26-10-2026 também — ver «os de fora que perderam o «+»».
    // Com o sinal, mas curto ou comprido demais para um número.
    expect(numeroParaWhatsApp("+44 12")).toBeNull();
    expect(numeroParaWhatsApp("+44 1234 5678 9012 34")).toBeNull();
    // Um +351 mal escrito não passa por estrangeiro.
    expect(numeroParaWhatsApp("+351 96000055")).toBeNull();
  });

  it("o que não se percebe fica de fora, e não se adivinha", () => {
    /*
     * Um número a menos é um telefonema. Um número errado é uma mensagem com o
     * orçamento de um cliente a cair no telemóvel de um estranho.
     */
    expect(numeroParaWhatsApp("12345")).toBeNull();
    // Um português com uma extensão de sete algarismos colada passa dos 15.
    expect(numeroParaWhatsApp("9600005561234567")).toBeNull();
    expect(numeroParaWhatsApp("")).toBeNull();
    expect(numeroParaWhatsApp(null)).toBeNull();
    expect(numeroParaWhatsApp(undefined)).toBeNull();
    expect(numeroParaWhatsApp("não tem")).toBeNull();
  });
});

/**
 * DE OUTRO PAÍS, SEM O «+» — 26-10-2026. *«Porque o número pelo site não
 * funciona com o link? Corrija.»* — o dono, sobre um pedido registado pela
 * Vitória com um número da Rússia gravado sem o «+». Os números destes testes
 * são inventados.
 */
describe("os de fora que perderam o «+»", () => {
  it("o caso do pedido: um russo de 11 algarismos, sem sinal, abre o WhatsApp", () => {
    expect(numeroParaWhatsApp("79000000000")).toBe("79000000000");
    expect(numeroParaWhatsApp("7 900 000 00 00")).toBe("79000000000");
    expect(linkDeWhatsApp("79000000000", "olá")).toBe("https://api.whatsapp.com/send?phone=79000000000&text=ol%C3%A1");
  });

  it("de 10 a 15 algarismos, sem começar por 0, contam como de fora", () => {
    expect(numeroParaWhatsApp("4420000000")).toBe("4420000000"); // 10
    expect(numeroParaWhatsApp("447700900123")).toBe("447700900123"); // 12
    expect(numeroParaWhatsApp("5511900000000")).toBe("5511900000000"); // 13
    expect(numeroParaWhatsApp("123456789012345")).toBe("123456789012345"); // 15
    // Com 11 ou mais, um começo por 2 ou 9 é de outro país (África do Sul, Índia…).
    expect(numeroParaWhatsApp("27820000000")).toBe("27820000000");
    expect(numeroParaWhatsApp("919000000000")).toBe("919000000000");
  });

  it("os portugueses ficam como estavam, com e sem 351", () => {
    expect(numeroParaWhatsApp("912345678")).toBe("351912345678");
    expect(numeroParaWhatsApp("212345678")).toBe("351212345678");
    expect(numeroParaWhatsApp("351912345678")).toBe("351912345678");
    expect(numeroParaWhatsApp("+351 912 345 678")).toBe("351912345678");
    expect(numeroParaWhatsApp("00351912345678")).toBe("351912345678");
  });

  it("um português com um algarismo a mais não vira estrangeiro", () => {
    expect(numeroParaWhatsApp("9123456789")).toBeNull();
    expect(numeroParaWhatsApp("912 345 6789")).toBeNull();
    expect(numeroParaWhatsApp("2123456789")).toBeNull();
    // Nem um 351 com algarismos a mais ou a menos.
    expect(numeroParaWhatsApp("3519123456789")).toBeNull();
    expect(numeroParaWhatsApp("35191234567")).toBeNull();
  });

  it("os inválidos continuam de fora", () => {
    // Menos de 9 algarismos.
    expect(numeroParaWhatsApp("12345678")).toBeNull();
    // Um começo por 0 sem ser 00: um número nacional de algum sítio, sem país.
    expect(numeroParaWhatsApp("0612345678")).toBeNull();
    expect(numeroParaWhatsApp("07900000000")).toBeNull();
    // Mais de 15 algarismos.
    expect(numeroParaWhatsApp("1234567890123456")).toBeNull();
    // Lixo.
    expect(numeroParaWhatsApp("não sei")).toBeNull();
    expect(numeroParaWhatsApp("---")).toBeNull();
  });
});

/**
 * ⚠️ UMA REGRA SÓ. Quem monta um wa.me com o número de um cliente ou de um
 * profissional passa pela `numeroParaWhatsApp` — uma cópia à mão é como o
 * mesmo número abre num ecrã e não noutro. Lê-se o código sem comentários.
 */
describe("ninguém monta o número do wa.me à mão", () => {
  const semComentarios = (texto: string) =>
    texto
      .replace(/\r\n/g, "\n")
      .replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "")
      .replace(/^\s*\/\/.*$/gm, "");
  const ler = (p: string) => semComentarios(readFileSync(join(process.cwd(), p), "utf8"));

  for (const [ficheiro, deve] of [
    ["src/app/admin/pedidos/[id]/AdminPedidoDetalheClient.tsx", "numeroParaWhatsApp(order.contactPhone ?? BUSINESS_PHONE) ?? \"\""],
    ["src/components/admin/PedidoDetailModal.tsx", "numeroParaWhatsApp(order.contactPhone ?? BUSINESS_PHONE) ?? \"\""],
    ["src/components/admin/AdminWhatsAppPanel.tsx", "const digitos = numeroParaWhatsApp(telefone) ?? \"\";"],
    ["src/components/admin/LegacyAdminClient.tsx", "return numeroParaWhatsApp(telefone) ?? \"\";"],
    ["src/app/api/contact/route.ts", "const numeroDoWhatsApp = numeroParaWhatsApp(telemovel) ?? \"\";"],
    ["src/app/profissionais/painel/Trabalhos.tsx", "href={`https://wa.me/${numeroParaWhatsApp(pedido.contactoTelefone)}`}"],
    ["src/app/conta/components/OrderDetailModal.tsx", "return numeroParaWhatsApp(phone) ?? \"\";"],
    ["src/lib/mensagem-da-referencia.ts", "return linkDeWhatsApp(telefone, texto);"],
    ["src/lib/whatsapp-cloud.ts", "https://wa.me/${numeroParaWhatsApp(para) ?? \"\"}"],
    ["src/lib/whatsapp-cloud.ts", "send?phone=${numeroParaWhatsApp(para) ?? \"\"}"],
  ] as const) {
    it(`${ficheiro} vai pela regra de todos`, () => {
      expect(ler(ficheiro)).toContain(deve);
    });
  }

  it("em todo o src, nenhum wa.me leva os algarismos crus de um telefone", () => {
    /*
     * O número da CLYON (BUSINESS_PHONE) já traz o 351 e pode ir só com os
     * algarismos; o de uma pessoa não.
     */
    const pasta = join(process.cwd(), "src");
    const ficheiros = (readdirSync(pasta, { recursive: true }) as string[])
      .map((f) => f.replace(/\\/g, "/"))
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f));
    expect(ficheiros.length).toBeGreaterThan(100);
    const crus: string[] = [];
    for (const f of ficheiros) {
      const codigo = semComentarios(readFileSync(join(pasta, f), "utf8"));
      for (const m of codigo.matchAll(/(?:wa\.me\/|send\?phone=)\$\{([^}]*)\}/g)) {
        if (m[1].includes(".replace(") && !m[1].includes("BUSINESS_PHONE")) crus.push(`${f}: ${m[1]}`);
      }
    }
    expect(crus).toEqual([]);
  });
});

describe("o link leva o texto escrito", () => {
  it("monta o endereço com a mensagem codificada", () => {
    const l = linkDeWhatsApp("960000556", "Olá João, 150 € + IVA");
    expect(l).toContain("https://api.whatsapp.com/send?phone=351960000556&text=");
    expect(l).toContain(encodeURIComponent("Olá João, 150 € + IVA"));
  });

  it("sem número que sirva, não há link — o ecrã mostra outro caminho", () => {
    expect(linkDeWhatsApp(null, "seja o que for")).toBeNull();
  });
});

describe("a mesa manda o orçamento num gesto", () => {
  const PAINEL = readFileSync(
    join(process.cwd(), "src/components/admin/AdminNegociacoesPanel.tsx"),
    "utf8",
  );

  it("o botão existe e faz o percurso todo: link, mensagem, conversa", () => {
    expect(PAINEL).toContain("Enviar orçamento");
    expect(PAINEL).toContain("async function enviarOrcamento");
    expect(PAINEL).toContain("mensagemDasPropostas(");
    expect(PAINEL).toContain("linkDeWhatsApp(p.contactPhone, texto)");
  });

  it("não aparece quando não há proposta nenhuma para mandar", () => {
    // Um botão que promete um orçamento e abre uma mensagem vazia é pior do
    // que não existir.
    expect(PAINEL).toContain("propostasParaOCliente(p.negociacoes).length > 0 && (");
  });

  it("não envia sozinho — o último toque é de uma pessoa", () => {
    /*
     * `window.open` leva-o para dentro do WhatsApp com o texto escrito. Nenhuma
     * mensagem sai em nome da casa sem alguém a ter lido.
     */
    expect(PAINEL).toContain("A mensagem não sai sozinha");
  });

  it("o telemóvel do cliente chega ao painel — sem ele não há para onde mandar", () => {
    const DB = readFileSync(join(process.cwd(), "src/lib/db.ts"), "utf8");
    const i = DB.indexOf("export async function pedidosComNegociacoes");
    // A função é longa: da assinatura ao mapeamento vão cerca de 140 linhas.
    const corpo = DB.slice(i, i + 14000);
    expect(corpo).toContain("o.contactPhone");
    expect(corpo).toContain("contactPhone: (p.contactPhone as string) ?? null");
  });
});

/**
 * ⚠️ O BOTÃO QUE FAZIA TUDO E NÃO ABRIA NADA.
 *
 * *«Por que o botão "Enviar orçamento" não funciona?»* — 21-09-2026.
 *
 * `window.open` só é permitido enquanto o browser ainda se lembra do clique —
 * cinco segundos. A chamada vinha depois de uma caixa de confirmação para ler
 * e de duas idas ao servidor, uma delas a recarregar a mesa inteira. Passado
 * esse tempo o Chrome recusa a janela EM SILÊNCIO: sem separador e sem erro.
 *
 * E o link do cliente já tinha sido rodado nessa altura — ou seja, carregar
 * parecia não fazer nada e tinha feito só a parte destrutiva.
 *
 * O que estes testes guardam é a ORDEM, que é onde o erro vivia. Olham para o
 * código sem comentários: o comentário da função cita o erro para o explicar,
 * e proibir a frase à letra era chumbar por se ter escrito bem.
 */
describe("a ordem que faz o separador abrir", () => {
  const PAINEL = readFileSync(
    join(process.cwd(), "src/components/admin/AdminNegociacoesPanel.tsx"),
    "utf8",
  );
  const CORPO = PAINEL.slice(
    PAINEL.indexOf("async function enviarOrcamento"),
    PAINEL.indexOf("Espreitar o que o cliente vê"),
  )
    .replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "")
    .replace(/^\s*\/\/.*$/gm, "");

  it("a função ainda está onde estes testes a procuram", () => {
    // Sem isto, um corte mal feito deixava o resto a passar sobre um vazio.
    expect(CORPO).toContain("const janela");
    expect(CORPO.length).toBeGreaterThan(400);
  });

  it("o separador abre-se ANTES da primeira espera", () => {
    const abre = CORPO.indexOf("window.open(");
    const espera = CORPO.indexOf("await ");
    expect(abre).toBeGreaterThan(-1);
    expect(espera).toBeGreaterThan(-1);
    expect(abre).toBeLessThan(espera);
  });

  it("sem `noopener` — com ele o browser não devolve o separador", () => {
    /*
     * `window.open(url, "_blank", "noopener")` devolve `null` por desenho:
     * ficávamos sem a mão para levar o separador ao WhatsApp. O `opener` é
     * cortado à mão logo a seguir, que dá a mesma garantia.
     */
    // Desde a d47 (15-11-2026) abre-se vazio no clique e vai à conversa com o texto na língua do cliente.
    // Desde a d161 (29-11-2026) esse texto é o que o servidor devolveu, feito na hora do clique.
    expect(CORPO).toContain('window.open("about:blank", "_blank")');
    expect(CORPO).toContain('janela.location.href = linkDeWhatsApp(p.contactPhone, texto) ?? "about:blank"');
    expect(CORPO).toContain("janela.opener = null");
    expect(CORPO).not.toContain("noopener");
  });

  it("não roda o link do cliente — 03-10-2026 (e desde a d161 o texto vem do servidor, com o separador já aberto)", () => {
    /*
     * A mensagem deixou de levar o link, e o botão deixou de o gerar. Era
     * essa ida ao servidor que obrigava ao separador vazio e à recarga da
     * mesa — e era ela que matava o link que o cliente já tinha na mão.
     */
    expect(CORPO).not.toContain("reenviar(");
    expect(CORPO).not.toContain("carregar(true)");
    expect(CORPO).not.toContain("link:");
  });

  it("quando não abre, quem carregou fica a saber — no cartão", () => {
    /*
     * O `erro` geral mostra-se no TOPO do painel, e quem carrega neste botão
     * está a meio de uma lista de catorze pedidos. Era uma explicação num
     * sítio para onde ninguém estava a olhar.
     */
    expect(CORPO).not.toContain("setErro(");
    expect(CORPO).toContain("setAvisoDoOrcamento(");
    expect(PAINEL).toContain("{avisoDoOrcamento[p.id]}");
  });

  it("sem telemóvel deixou de ser um beco — a mensagem prepara-se na mesma", () => {
    /*
     * O que vale nesta acção é a MENSAGEM: os valores certos, o imposto dito.
     * O WhatsApp é só o transporte. Sem número — ou com o separador recusado
     * —, a mensagem vai para a área de transferência, e o cartão di-lo.
     */
    expect(CORPO).toContain("navigator.clipboard.writeText(texto)");
    expect(CORPO).toContain("Este cliente não tem um telemóvel que abra no WhatsApp");
    expect(CORPO).toContain("O browser bloqueou o separador do WhatsApp");
  });
});
