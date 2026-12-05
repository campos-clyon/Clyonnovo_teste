import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as ponte from "../../ponte-whatsapp/numero-sem-lid.js";

/**
 * d225 (CEO e dono, 05-12-2026) — A PONTE E O LID QUE FALTA.
 *
 * As propostas do #731 e os lembretes do #724 e do #719 ficaram na fila: a
 * ponte escrevia «não saiu para … — No LID for user» de 5 em 5 s durante 2 h.
 * Agora pergunta o LID ao WhatsApp e tenta outra vez; se o número não existir,
 * diz ao site (que risca as mensagens e o mostra na Mesa).
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

describe("3. a ponte: «No LID for user» — pergunta o LID e tenta outra vez", () => {
  const falhaDoLid = () => {
    throw new Error("No LID for user");
  };

  it("com o LID devolvido, o envio sai à segunda", async () => {
    let tentativas = 0;
    const r = await ponte.enviarComOLid(
      {},
      "351900000000@c.us",
      async () => {
        tentativas += 1;
        if (tentativas === 1) falhaDoLid();
        return "ok";
      },
      async () => ({ lid: true, telefone: true }),
    );
    expect(r).toBe("ok");
    expect(tentativas).toBe(2);
  });

  it("o WhatsApp diz que o número não existe: NumeroSemWhatsApp (não se tenta 2 h)", async () => {
    await expect(
      ponte.enviarComOLid({}, "351900000000@c.us", async () => falhaDoLid(), async () => ({ lid: false, telefone: false })),
    ).rejects.toBeInstanceOf(ponte.NumeroSemWhatsApp);
  });

  it("outro erro sobe tal como veio (fica na fila, a ronda seguinte tenta)", async () => {
    await expect(
      ponte.enviarComOLid(
        {},
        "x@c.us",
        async () => {
          throw new Error("WhatsApp não está ligado");
        },
        async () => ({ lid: true, telefone: true }),
      ),
    ).rejects.toThrow("WhatsApp não está ligado");
  });

  it("está ligada: o envio de texto e de imagem, o PATCH ao site e o Dockerfile", () => {
    const index = ler("ponte-whatsapp/index.js");
    expect(index.match(/enviarComOLid\(client, chatIdDe\(telefone\)/g)?.length).toBe(2);
    expect(index).toContain('site("PATCH", { semWhatsApp: { id: m.id, porque: e.message } })');
    expect(ler("ponte-whatsapp/Dockerfile")).toContain("COPY numero-sem-lid.js ./");
    expect(ler("src/app/api/whatsapp/ponte/route.ts")).toContain("numeroSemWhatsAppNaFila(id, porque)");
  });
});

