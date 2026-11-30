// relógio: datas explícitas — cada chamada leva a data (AGORA), nunca a do relógio.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  aViaturaAplicaSe,
  fraseDaViatura,
  legendaDaViatura,
  oQueEUmaCargaComAsViaturas,
  urlDaImagemDaViatura,
  VIATURAS,
  viaturaDaChave,
  viaturaDaProposta,
  viaturaPorOmissao,
} from "./viaturas";
import { linkDaPropostaClyon, mensagemDaPropostaClyon, precoDaPropostaClyon, viaturaDoTrabalho } from "./proposta-clyon-ao-cliente";
import { O_QUE_E_A_CARGA, respostaFrequente } from "./perguntas-frequentes-da-vitoria";
import { O_QUE_E_UMA_CARGA } from "./base-do-preco";
import { paraTeclado } from "./whatsapp-cloud";

/**
 * d164 (CEO e dono, 30-11-2026): a proposta por carga mostra ao cliente a
 * viatura — a frase «1 carga = …» a seguir ao valor e, pelo WhatsApp da CLYON,
 * a imagem dela logo a seguir ao texto. Uma fonte única (`viaturas.ts`) para a
 * proposta, o backoffice, a ponte e a Vitória.
 */

const AGORA = new Date("2026-11-30T15:00:00Z");
const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("d164 — as viaturas, numa fonte só", () => {
  it("as três, com os números aprovados", () => {
    expect(VIATURAS.map((v) => [v.nome, v.m3, v.pesoAte, v.valorPorCargaSemIva])).toEqual([
      ["Carrinha média", "10 m³", "2 300 kg", 280],
      ["Carrinha grande", "16 m³", "3 500 kg", 350],
      ["Camião de caixa", "19–22 m³", "3 500 kg", 360],
    ]);
  });

  it("por omissão, a do valor por carga (280 → 10, 350 → 16, 360 → 19–22) — e a mais próxima nos outros", () => {
    expect(viaturaPorOmissao(280).chave).toBe("carrinha_10m3");
    expect(viaturaPorOmissao(350).chave).toBe("carrinha_16m3");
    expect(viaturaPorOmissao(360).chave).toBe("camiao_19_22m3");
    expect(viaturaPorOmissao(200).chave).toBe("carrinha_10m3");
    expect(viaturaPorOmissao(500).chave).toBe("camiao_19_22m3");
    expect(viaturaPorOmissao(null).chave).toBe("carrinha_16m3");
  });

  it("a escolhida pela equipa manda; uma chave estranha não", () => {
    expect(viaturaDaProposta("camiao_19_22m3", 280).chave).toBe("camiao_19_22m3");
    expect(viaturaDaProposta("camiao_gigante", 280).chave).toBe("carrinha_10m3");
    expect(viaturaDaChave("")).toBeNull();
  });

  it("a frase, letra a letra", () => {
    expect(fraseDaViatura(VIATURAS[1])).toBe(
      "1 carga = a carrinha cheia de 16 m³ (até 3 500 kg), com 2 pessoas garantidas (podem ser mais), para recolher, transportar e entregar num centro de resíduos autorizado.",
    );
    expect(fraseDaViatura(VIATURAS[0])).toContain("1 carga = a carrinha cheia de 10 m³ (até 2 300 kg)");
    expect(fraseDaViatura(VIATURAS[2])).toContain("1 carga = o camião cheio de 19 a 22 m³ (até 3 500 kg)");
  });

  it("no WhatsApp a frase não muda (o teclado troca o traço por « - »; a frase não o tem)", () => {
    for (const v of VIATURAS) expect(paraTeclado(fraseDaViatura(v))).toBe(fraseDaViatura(v));
  });

  it("as imagens estão em public/viaturas e o URL é do site, em https", () => {
    for (const v of VIATURAS) {
      const f = join(process.cwd(), "public", v.imagem);
      expect(existsSync(f)).toBe(true);
      expect(statSync(f).size).toBeLessThan(1_000_000);
      expect(urlDaImagemDaViatura(v)).toBe(`https://clyon.pt${v.imagem}`);
    }
    expect(existsSync(join(process.cwd(), "public/viaturas/as-tres-viaturas.png"))).toBe(true);
    expect(legendaDaViatura(VIATURAS[2])).toBe("Camião de caixa, 19 a 22 m³");
  });

  it("só por carga, e só em recolhas e esvaziamentos", () => {
    expect(aViaturaAplicaSe("carga", "esvaziamento_casa")).toBe(true);
    expect(aViaturaAplicaSe("carga", "recolha_monos")).toBe(true);
    expect(aViaturaAplicaSe("total", "esvaziamento_casa")).toBe(false);
    expect(aViaturaAplicaSe("carga", "mudanca")).toBe(false);
    expect(aViaturaAplicaSe("carga", "manutencao_casa")).toBe(false);
  });
});

describe("d164 — a proposta por carga leva a frase da viatura", () => {
  const t = { valorFixo: 360, taxa: 0.15, precoAoCliente: null };
  const preco = precoDaPropostaClyon(t)!;

  it("logo a seguir ao valor, e antes das cargas confirmadas no local", () => {
    const viatura = viaturaDoTrabalho({ ...t, base: "carga", servico: "esvaziamento_casa" });
    expect(viatura?.chave).toBe("camiao_19_22m3");
    const texto = mensagemDaPropostaClyon(
      { cliente: "Cliente Exemplo", servico: "esvaziamento_casa", localidade: null, quando: null, preco, base: "carga", viatura },
      AGORA,
    );
    const linhas = texto.split("\n");
    expect(linhas[0]).toMatch(/360 € \+ IVA = 442,80 € por carga\.$/);
    expect(linhas[1]).toBe(fraseDaViatura(viatura!));
    expect(linhas[2]).toContain("O número de cargas é confirmado consigo no local");
  });

  it("sem viatura, ou no valor total, a mensagem fica como era", () => {
    const sem = mensagemDaPropostaClyon(
      { cliente: null, servico: "esvaziamento_casa", localidade: null, quando: null, preco, base: "carga" },
      AGORA,
    );
    expect(sem).not.toContain("centro de resíduos");
    const total = mensagemDaPropostaClyon(
      { cliente: null, servico: "esvaziamento_casa", localidade: null, quando: null, preco, base: "total", viatura: VIATURAS[0] },
      AGORA,
    );
    expect(total).not.toContain("centro de resíduos");
    expect(viaturaDoTrabalho({ ...t, base: "total", servico: "esvaziamento_casa" })).toBeNull();
  });

  it("a escolha gravada vale mais do que o valor", () => {
    expect(viaturaDoTrabalho({ ...t, base: "carga", servico: "recolha_monos", viaturaDaCarga: "carrinha_10m3" })?.chave).toBe(
      "carrinha_10m3",
    );
  });
});

describe("d164 — a Vitória explica a carga com as mesmas viaturas", () => {
  it("as três, da fonte única, com a mesma parte final da frase", () => {
    expect(O_QUE_E_A_CARGA.startsWith(oQueEUmaCargaComAsViaturas())).toBe(true);
    for (const v of VIATURAS) expect(O_QUE_E_A_CARGA).toContain(`${v.m3NaFrase} (até ${v.pesoAte})`);
    expect(O_QUE_E_A_CARGA).toContain("com 2 pessoas garantidas (podem ser mais)");
    expect(O_QUE_E_A_CARGA.toLowerCase()).toContain(O_QUE_E_UMA_CARGA);
    expect(respostaFrequente("O que é a carga?", AGORA)).toContain(O_QUE_E_A_CARGA);
  });
});

describe("d164 — as ligações: backoffice, fila, ponte", () => {
  it("o «Enviar pela CLYON» manda o texto e depois a imagem, e grava a viatura", () => {
    const rota = ler("src/app/api/admin/trabalhos-clyon/route.ts");
    const i = rota.indexOf('if (accao === "proposta") {');
    const bloco = rota.slice(i, rota.indexOf('if (accao === "valores_para_pagamento")'));
    const texto = bloco.indexOf("enviarTextoManualWhatsApp(telefone, texto");
    const imagem = bloco.indexOf("enviarImagemManualWhatsApp(telefone, urlDaImagemDaViatura(viatura)");
    expect(texto).toBeGreaterThan(-1);
    expect(imagem).toBeGreaterThan(texto);
    expect(bloco).toContain("gravarViaturaDaCarga(pedidoId, viatura.chave)");
    // A imagem nunca bloqueia: o resultado só muda a nota do histórico.
    expect(bloco).toContain("não saiu; o texto seguiu");
  });

  it("a imagem nunca atira, e entra na fila com o mesmo atraso do texto", () => {
    const cloud = ler("src/lib/whatsapp-cloud.ts");
    const f = cloud.slice(cloud.indexOf("export async function enviarImagemManualWhatsApp("), cloud.indexOf("export function assinaturaValida("));
    expect(f).toContain("catch (e)");
    expect(f).toContain("atrasoDeRespostaDoAssistente()");
    expect(f).toContain("guardarImagemNaFilaWhatsApp(");
    expect(f).toContain('type: "image"');
  });

  it("a fila: a coluna da imagem, o envio à mão sem imagens, e a ponte antiga sem elas", () => {
    const db = ler("src/lib/db.ts");
    expect(db).toContain("ALTER TABLE whatsappFila ADD COLUMN imagemUrl VARCHAR(500) NULL DEFAULT NULL");
    expect(db).toContain("ALTER TABLE simulatorOrders ADD COLUMN viaturaDaCarga VARCHAR(20) NULL DEFAULT NULL");
    expect(db).toContain("AND atrasadaEm IS NULL AND imagemUrl IS NULL");
    expect(db).toContain('${comImagens ? "" : "AND imagemUrl IS NULL"}');
    const ponte = ler("src/app/api/whatsapp/ponte/route.ts");
    expect(ponte).toContain('req.headers.get("x-ponte-imagens") === "1"');
    expect(ponte).toContain('descartarDaFilaWhatsApp(id, "ponte"');
  });

  it("a ponte envia a imagem por URL com as mesmas guardas, e a falha não prende a conversa", () => {
    const ponte = ler("ponte-whatsapp/index.js");
    expect(ponte).toContain("const { Client, LocalAuth, MessageMedia } = pkg;");
    expect(ponte).toContain('"X-Ponte-Imagens": "1"');
    expect(ponte).toContain("new MessageMedia(mime,");
    expect(ponte).toContain("if (m.imagem) await enviarImagem(m.telefone, m.imagem, m.texto);");
    const imagem = ponte.slice(ponte.indexOf("async function enviarImagem("), ponte.indexOf("/** Envia o que o site mandou"));
    // A marca ANTES do envio, como no texto.
    expect(imagem.indexOf("marcarAEnviar(chave)")).toBeLessThan(imagem.indexOf("client.sendMessage("));
    expect(imagem).toContain("enviadasPorMim.add(");
    expect(ponte).toContain("imagemFalhou: { id: m.id, porque: e.message }");
    expect(ponte).toContain("if (falhouPara.has(m.telefone)) continue;");
  });

  it("o cartão do Trabalho CLYON escolhe a viatura e grava-a; a proposta aberta grava a que levou", () => {
    const cartao = ler("src/components/admin/TrabalhoClyon.tsx");
    expect(cartao).toContain("VIATURAS.map((v) =>");
    expect(cartao).toContain('mexer({ accao: "viatura", viatura: chave }');
    // d164b (dono, 30-11-2026): o botão volta só para a proposta por carga, com a imagem.
    expect(cartao).toContain("Enviar pela CLYON, com a imagem");
    expect(cartao).toContain('accao: "proposta", viatura: viaturaDaProposta.chave, outraVez');
    // O «Enviar proposta ao cliente» (o WhatsApp da equipa) fica como estava.
    expect(cartao).toContain("Enviar proposta ao cliente · {euros(proposta.total)}");
    const rota = ler("src/app/api/admin/trabalhos-clyon/route.ts");
    const i = rota.indexOf('if (accao === "proposta_aberta") {');
    const aberta = rota.slice(i, rota.indexOf("await marcarPropostaEnviada(pedidoId);", i));
    expect(aberta).toContain("gravarViaturaDaCarga(pedidoId, v.chave)");
    expect(rota).toContain('if (accao === "viatura") {');
  });

  it("o link da proposta tira a viatura do próprio trabalho (a gravada, ou a do valor)", () => {
    const preco = { valorFixo: 350, taxa: 0.15, precoAoCliente: null };
    const base = { cliente: null, telefone: "910000000", servico: "recolha_monos", localidade: null, quando: null, base: "carga" };
    expect(linkDaPropostaClyon({ ...preco, ...base }, AGORA)?.texto).toContain(fraseDaViatura(VIATURAS[1]));
    expect(linkDaPropostaClyon({ ...preco, ...base, viaturaDaCarga: "carrinha_10m3" }, AGORA)?.texto).toContain(
      fraseDaViatura(VIATURAS[0]),
    );
  });
});
