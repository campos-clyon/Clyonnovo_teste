/**
 * d211 (04-12-2026) — o «segundo contacto» opcional do pedido: só nome e
 * telefone, visto por quem vê o telefone do cliente, nunca com mensagens
 * automáticas, e anonimizado com os dados do cliente.
 *
 * Dados inventados (os mesmos que os testes de privacidade aceitam).
 */
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  COLUNAS_DO_SEGUNDO_CONTACTO,
  MENSAGENS_DO_SEGUNDO_CONTACTO,
  lerSegundoContacto,
  segundoContactoEmTexto,
} from "./segundo-contacto";
import {
  CAMPOS_VISIVEIS_AO_PROFISSIONAL,
  CAMPOS_VISIVEIS_DEPOIS_DE_CONTRATADO,
  vistaParaOEstado,
} from "./pedido-valores";
import { COMO_SE_ANONIMIZA_O_PEDIDO } from "./regras-novas-da-retencao";
import { DO_PEDIDO_FICA, DO_PEDIDO_SAI } from "./arquivo-anonimo";
import { CAMPOS_DO_CONTACTO_DO_CLIENTE } from "./contacto-so-enquanto-ha-trabalho";

const RAIZ = path.resolve(__dirname, "..", "..");
const ler = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), "utf8").replace(/\r\n/g, "\n");

describe("as regras do formulário", () => {
  it("os dois em branco: não há segundo contacto", () => {
    expect(lerSegundoContacto("", "  ", "publica")).toEqual({
      ok: true,
      segundoContactoNome: null,
      segundoContactoTelefone: null,
    });
    expect(lerSegundoContacto(undefined, undefined, "backoffice")).toMatchObject({ ok: true, segundoContactoNome: null });
  });

  it("só um preenchido não grava: pede o outro", () => {
    expect(lerSegundoContacto("Vizinho de exemplo", "", "publica")).toEqual({
      ok: false,
      erro: MENSAGENS_DO_SEGUNDO_CONTACTO.faltaTelefone,
      campo: "segundoContactoTelefone",
    });
    expect(lerSegundoContacto("", "912 345 678", "backoffice")).toEqual({
      ok: false,
      erro: MENSAGENS_DO_SEGUNDO_CONTACTO.faltaNome,
      campo: "segundoContactoNome",
    });
  });

  it("no simulador, o telefone segue a regra do principal", () => {
    expect(lerSegundoContacto("Vizinho de exemplo", "123", "publica")).toMatchObject({
      ok: false,
      campo: "segundoContactoTelefone",
    });
    expect(lerSegundoContacto(" Vizinho de exemplo ", "+351 912 345 678", "publica")).toEqual({
      ok: true,
      segundoContactoNome: "Vizinho de exemplo",
      segundoContactoTelefone: "+351 912 345 678",
    });
  });

  it("em texto: nome · telefone, ou nada", () => {
    expect(segundoContactoEmTexto("Vizinho de exemplo", "912 345 678")).toBe("Vizinho de exemplo · 912 345 678");
    expect(segundoContactoEmTexto(null, null)).toBeNull();
  });
});

describe("quem o vê — as regras do telefone do cliente", () => {
  it("o parceiro só depois de contratado", () => {
    for (const c of COLUNAS_DO_SEGUNDO_CONTACTO) {
      expect(CAMPOS_VISIVEIS_DEPOIS_DE_CONTRATADO as readonly string[]).toContain(c);
      expect(CAMPOS_VISIVEIS_AO_PROFISSIONAL as readonly string[]).not.toContain(c);
    }
    const pedido = {
      id: 1,
      contactPhone: "+351 912 345 678",
      segundoContactoNome: "Vizinho de exemplo",
      segundoContactoTelefone: "+351 912 345 678",
    };
    const antes = vistaParaOEstado(pedido, "aberta") as Record<string, unknown>;
    expect(antes.segundoContactoNome).toBeUndefined();
    expect(antes.segundoContactoTelefone).toBeUndefined();
    const depois = vistaParaOEstado(pedido, "acordada") as Record<string, unknown>;
    expect(depois.segundoContactoTelefone).toBe("+351 912 345 678");
  });

  it("e sai com o contacto do cliente quando o trabalho acaba", () => {
    expect(CAMPOS_DO_CONTACTO_DO_CLIENTE as readonly string[]).toEqual(
      expect.arrayContaining(["segundoContactoNome", "segundoContactoTelefone"]),
    );
  });

  it("a consulta do parceiro e a Mesa trazem-no", () => {
    const db = ler("src/lib/db.ts");
    expect(db).toContain("o.segundoContactoNome, o.segundoContactoTelefone\n       FROM negociacoes n");
    expect(db).toContain("segundoContactoTelefone: (p.segundoContactoTelefone as string) ?? null");
    expect(ler("src/app/api/profissionais/meus-pedidos/route.ts")).toContain(
      "segundoContactoTelefone: (vista.segundoContactoTelefone as string | undefined) ?? null",
    );
  });
});

describe("a anonimização (d93/d94, arquivo, purga, conta apagada)", () => {
  it("sai inteiro, como o telefone do cliente", () => {
    for (const c of COLUNAS_DO_SEGUNDO_CONTACTO) {
      expect(COMO_SE_ANONIMIZA_O_PEDIDO[c]).toBe("nulo");
      expect(DO_PEDIDO_SAI as readonly string[]).toContain(c);
      expect(DO_PEDIDO_FICA as readonly string[]).not.toContain(c);
    }
  });

  it("a conta apagada também o limpa", () => {
    const db = ler("src/lib/db.ts");
    const i = db.indexOf("SET contactName = NULL, contactPhone = NULL, contactEmail = NULL,");
    expect(i).toBeGreaterThan(0);
    expect(db.slice(i, i + 200)).toContain("segundoContactoNome = NULL, segundoContactoTelefone = NULL");
  });

  it("as colunas nascem por migração, só a acrescentar", () => {
    const db = ler("src/lib/db.ts");
    expect(db).toContain("`ALTER TABLE simulatorOrders ADD COLUMN segundoContactoNome VARCHAR(120) NULL DEFAULT NULL`");
    expect(db).toContain("`ALTER TABLE simulatorOrders ADD COLUMN segundoContactoTelefone VARCHAR(40) NULL DEFAULT NULL`");
  });

  it("no simulador, não fica no rawOrderJson", () => {
    const rota = ler("src/app/api/simulador/pedido/route.ts");
    const apaga = rota.indexOf("delete order.segundoContacto;");
    expect(apaga).toBeGreaterThan(0);
    expect(rota.indexOf("rawOrderJson: JSON.stringify(order)")).toBeGreaterThan(apaga);
  });
});

describe("nunca recebe mensagens automáticas (Vitória, emails, lembretes, d186)", () => {
  /*
   * Só estes ficheiros podem ler as colunas: gravam-nas, mostram-nas a
   * pessoas, ou apagam-nas. Um ficheiro novo que as leia (um envio, um
   * lembrete, a Vitória) tem de passar por aqui — e não pode ser um envio.
   */
  const PODEM_LER = new Set([
    "src/lib/segundo-contacto.ts",
    "src/lib/db.ts",
    "src/lib/pedido-valores.ts",
    "src/lib/contacto-so-enquanto-ha-trabalho.ts",
    "src/lib/regras-novas-da-retencao.ts",
    "src/lib/arquivo-anonimo.ts",
    "src/app/api/admin/pedidos/criar/route.ts",
    "src/app/api/admin/pedidos/[id]/editar/route.ts",
    "src/app/api/admin/trabalhos-clyon/route.ts",
    "src/app/api/profissionais/meus-pedidos/route.ts",
    "src/app/api/simulador/pedido/route.ts",
    "src/app/admin/pedidos/[id]/AdminPedidoDetalheClient.tsx",
    "src/app/profissionais/painel/Trabalhos.tsx",
    "src/app/profissionais/painel/tipos.ts",
    "src/app/simulador/SimulatorThreePhaseForm.tsx",
    "src/app/simulador/types.ts",
    "src/components/admin/PedidoDetailModal.tsx",
    "src/components/admin/RegistarPedido.tsx",
    "src/components/admin/TrabalhoClyon.tsx",
  ]);

  function ficheiros(dir: string): string[] {
    const fora: string[] = [];
    for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
      const rel = `${dir}/${e.name}`;
      if (e.isDirectory()) fora.push(...ficheiros(rel));
      else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) fora.push(rel);
    }
    return fora;
  }

  it("só os ficheiros que gravam, mostram ou apagam o leem", () => {
    const leem = ficheiros("src").filter((f) => ler(f).includes("segundoContacto"));
    expect(leem.filter((f) => !PODEM_LER.has(f))).toEqual([]);
  });

  it("e nenhum desses envia mensagens com ele", () => {
    // Os envios: WhatsApp, emails e lembretes passam por estas funções.
    const ENVIOS = /enviarWhatsApp|sendWhatsApp|enviarEmail|sendEmail|enviarMensagem|mandarMensagem/;
    for (const f of PODEM_LER) {
      if (f === "src/lib/db.ts") continue; // só SQL: grava, lê e apaga
      const linhas = ler(f).split("\n").filter((l) => l.includes("segundoContacto"));
      expect(linhas.filter((l) => ENVIOS.test(l)), f).toEqual([]);
    }
  });
});
