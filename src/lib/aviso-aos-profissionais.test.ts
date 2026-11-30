import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CAMPANHAS_ANTERIORES,
  CAMPANHA_EM_VIGOR,
  CHAVE_DO_AVISO,
  blocosDoTexto,
  comONome,
  contarDestinatarios,
  corpoEmHtml,
  dentroDaJanelaDoWhatsApp,
  eDestinatarioDoAviso,
  intervaloAoAcaso,
  ligaAoSaberMais,
  rascunhoDoAviso,
  telemovelDoAviso,
  validarConteudo,
  type Canal,
  type ProfissionalParaOAviso,
} from "./aviso-aos-profissionais";
import {
  avancarOAviso,
  type ContactoNoMomento,
  type PortasDoAviso,
  type RepositorioDoAviso,
} from "./aviso-aos-profissionais-motor";

/*
 * O AVISO A TODOS OS PROFISSIONAIS — d11 (15-11-2026): quem recebe, a janela
 * das 9h às 20h de Lisboa, o intervalo de 20–45 s, uma vez por canal, e «Parar».
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8").replace(/\r\n/g, "\n");

const pro = (o: Partial<ProfissionalParaOAviso> & { id: number }): ProfissionalParaOAviso => ({
  nome: "Ana Silva",
  email: "ana@exemplo.pt",
  telefone: "912345678",
  estado: "aprovado",
  isActive: 1,
  isClyon: 0,
  contaDeTeste: 0,
  ...o,
});

describe("quem recebe o aviso", () => {
  it("só aprovados e activos, sem contas de teste nem a conta da casa", () => {
    expect(eDestinatarioDoAviso(pro({ id: 1 }))).toBe(true);
    expect(eDestinatarioDoAviso(pro({ id: 2, estado: "pendente" }))).toBe(false);
    expect(eDestinatarioDoAviso(pro({ id: 3, estado: "suspenso" }))).toBe(false);
    expect(eDestinatarioDoAviso(pro({ id: 4, isActive: 0 }))).toBe(false);
    expect(eDestinatarioDoAviso(pro({ id: 5, contaDeTeste: 1 }))).toBe(false);
    expect(eDestinatarioDoAviso(pro({ id: 6, nome: "Fred Teste" }))).toBe(false);
    expect(eDestinatarioDoAviso(pro({ id: 7, isClyon: 1 }))).toBe(false);
  });

  it("conta por canal: email válido e telemóvel português (nunca um fixo)", () => {
    const c = contarDestinatarios([
      pro({ id: 10 }),
      pro({ id: 11, email: null }),
      pro({ id: 12, telefone: "213456789" }),
      pro({ id: 13, email: "sem-arroba", telefone: null }),
      pro({ id: 14, nome: "Conta de teste" }),
    ]);
    expect(c).toEqual({ total: 4, comEmail: 2, comWhatsApp: 2, semContacto: 1, ids: [10, 11, 12, 13] });
    expect(telemovelDoAviso("+351 912 345 678")).toBe("351912345678");
    expect(telemovelDoAviso("00351912345678")).toBe("351912345678");
    expect(telemovelDoAviso("213456789")).toBeNull();
  });
});

describe("a janela do WhatsApp: das 9h às 20h de Lisboa", () => {
  it("no Inverno (Lisboa = UTC)", () => {
    expect(dentroDaJanelaDoWhatsApp(new Date("2026-11-15T08:59:00Z"))).toBe(false);
    expect(dentroDaJanelaDoWhatsApp(new Date("2026-11-15T09:00:00Z"))).toBe(true);
    expect(dentroDaJanelaDoWhatsApp(new Date("2026-11-15T19:59:00Z"))).toBe(true);
    expect(dentroDaJanelaDoWhatsApp(new Date("2026-11-15T20:00:00Z"))).toBe(false);
  });
  it("no Verão (Lisboa = UTC+1), seja qual for o fuso desta máquina", () => {
    expect(dentroDaJanelaDoWhatsApp(new Date("2026-07-01T07:59:00Z"))).toBe(false);
    expect(dentroDaJanelaDoWhatsApp(new Date("2026-07-01T08:00:00Z"))).toBe(true);
    expect(dentroDaJanelaDoWhatsApp(new Date("2026-07-01T18:59:00Z"))).toBe(true);
    expect(dentroDaJanelaDoWhatsApp(new Date("2026-07-01T19:00:00Z"))).toBe(false);
  });
});

describe("o intervalo entre WhatsApp: 20 a 45 s ao acaso", () => {
  it("fica sempre dentro dos limites", () => {
    expect(intervaloAoAcaso(0)).toBe(20);
    expect(intervaloAoAcaso(0.999999)).toBe(45);
    expect(intervaloAoAcaso(1)).toBe(45);
    expect(intervaloAoAcaso(-3)).toBe(20);
    for (let i = 0; i < 200; i++) {
      const s = intervaloAoAcaso();
      expect(s).toBeGreaterThanOrEqual(20);
      expect(s).toBeLessThanOrEqual(45);
    }
  });
});

describe("os textos", () => {
  it("o HTML do email escapa tudo o que vem do texto", () => {
    const h = corpoEmHtml('Olá <script>alert(1)</script> **negrito** https://clyon.pt/x"y');
    expect(h).not.toContain("<script>");
    expect(h).toContain("&lt;script&gt;");
    expect(h).toContain("<strong");
    expect(h).toContain('href="https://clyon.pt/x"');
  });
  it("listas, subtítulos e parágrafos", () => {
    const b = blocosDoTexto("### Título\n\n1. um\n2. dois\n\n- a\n- b\n\nfim");
    expect(b.map((x) => x.tipo)).toEqual(["subtitulo", "lista", "lista", "paragrafo"]);
  });
  it("{nome} é o primeiro nome, e sem nome sai limpo", () => {
    expect(comONome("Olá {nome}!", "Ana Maria Silva")).toBe("Olá Ana!");
    expect(comONome("Olá {nome}!", null)).toBe("Olá!");
  });
  it("d165 (30-11-2026): o texto por omissão é o aprovado da faturação de 15/12, e o validarConteudo aceita-o", () => {
    const r = rascunhoDoAviso();
    const v = validarConteudo(r);
    expect(typeof v).toBe("object");
    expect(v).toEqual(r);
    expect(r.titulo).toBe("CLYON — a faturação muda a 15 de dezembro");
    // O WhatsApp aprovado, à letra (só os Termos «vão estar … antes de 15/12»).
    expect(r.textoWhatsApp).toBe(
      [
        "CLYON · Muda a faturação a partir de 15/12",
        "Nos trabalhos contratados a partir de 15 de dezembro de 2026:",
        "1. Passa ao cliente uma só fatura, pelo valor total da proposta, com IVA ou isenta, conforme o seu regime.\n2. A CLYON passa-lhe a si a fatura da taxa da plataforma, sem IVA (a CLYON está isenta, art. 53.º do CIVA).\n3. Passa à CLYON só a taxa da plataforma, sem IVA, pela referência de sempre.",
        "O que fica para si em cada trabalho não muda. Os trabalhos contratados antes de 15/12 seguem como estão.",
        "Atenção: como passa a faturar o valor total, o que fatura por ano sobe. Se está isento de IVA, confirme com o seu contabilista o limite de 15 000 € por ano.",
        "Os Termos e Condições novos vão estar no painel e na app antes de 15/12. Dúvidas? Responda a esta mensagem.",
      ].join("\n\n"),
    );
    expect(r.textoEmail.startsWith("Olá,\n\nA partir de 15 de dezembro de 2026, nos trabalhos contratados a partir desse dia,")).toBe(true);
    expect(r.textoEmail).toContain("- Passa à CLYON só a taxa da plataforma, sem IVA, pela referência Multibanco que já recebe.");
    expect(r.textoEmail).toContain("Os Termos e Condições novos vão estar no painel e na app CLYON Pro antes de 15/12.");
    expect(r.textoEmail.endsWith("Obrigado,\nEquipa CLYON")).toBe(true);
    // No email, os três pontos são uma lista.
    expect(blocosDoTexto(r.textoEmail).filter((b) => b.tipo === "lista")).toHaveLength(1);
    // Os Termos novos ainda não estão publicados: nunca «ficam» nem «estão» no painel.
    for (const t of [r.textoEmail, r.textoWhatsApp]) expect(t).not.toMatch(/Termos e Condições novos (ficam|estão)/);
    // Sem a página «Saber mais» de 15-11 (o envio recusa-a) e sem nada do aviso antigo.
    expect(ligaAoSaberMais(r)).toBe(false);
    for (const t of [r.titulo, r.textoEmail, r.textoWhatsApp]) expect(t).not.toMatch(/15\/11|22\/11|novembro|IBAN|caução/);
    const fonte = ler("src/lib/aviso-aos-profissionais.ts");
    expect(fonte).not.toMatch(/FAIXA_DO_PAINEL|MODELO_ANTIGO_NO_AVISO|o que muda a partir de 15 de novembro/);
  });
});

describe("d165 (30-11-2026): uma chave por campanha", () => {
  it("a campanha em vigor é a faturação de 15/12; a de 15/11 fica como anterior", () => {
    expect(CAMPANHA_EM_VIGOR.chave).toBe("faturacao-15-12");
    expect(CHAVE_DO_AVISO).toBe("faturacao-15-12");
    expect(CAMPANHAS_ANTERIORES.map((c) => c.chave)).toEqual(["novo-modelo-15-11"]);
    // Cabe nas colunas VARCHAR(40) das três tabelas.
    expect(CHAVE_DO_AVISO.length).toBeLessThanOrEqual(40);
  });

  it("quem recebeu o aviso de 15/11 recebe o de 15/12; e ninguém recebe duas vezes o de 15/12", async () => {
    const b = baseEmMemoria([1, 2, 3]);
    // As linhas de 15-11, já enviadas, para os profissionais 1 e 2.
    b.comecar("novo-modelo-15-11");
    for (const l of b.linhas) l.estado = "enviado";
    b.linhas.splice(0, b.linhas.length, ...b.linhas.filter((l) => l.providerId !== 3));
    expect(b.linhas).toHaveLength(4);

    b.comecar(CHAVE_DO_AVISO);
    b.comecar(CHAVE_DO_AVISO);
    expect(b.linhas.filter((l) => l.chave === CHAVE_DO_AVISO)).toHaveLength(6);
    for (let i = 0; i < 20; i++) {
      await avancarOAviso(b.repo, b.portas, DE_DIA, { maxEmails: 10 });
      b.avancarRelogio(60);
    }
    // Os três recebem o de 15/12 nos dois canais, uma só vez — o 1 e o 2 também.
    expect(b.saidas).toHaveLength(6);
    expect(new Set(b.saidas.map((s) => `${s.canal}:${s.para}`)).size).toBe(6);
    expect(b.saidas.some((s) => s.para === "p1@exemplo.pt")).toBe(true);
    // Carregar outra vez em «Enviar» na mesma campanha não volta a enviar a ninguém.
    b.envio.activo = true;
    b.comecar(CHAVE_DO_AVISO);
    for (let i = 0; i < 5; i++) {
      await avancarOAviso(b.repo, b.portas, DE_DIA, { maxEmails: 10 });
      b.avancarRelogio(60);
    }
    expect(b.saidas).toHaveLength(6);
    // As linhas de 15-11 ficam como estavam.
    expect(b.linhas.filter((l) => l.chave === "novo-modelo-15-11").every((l) => l.estado === "enviado")).toBe(true);
  });

  it("na base, todas as consultas usam a chave da campanha em vigor, e o estado diz qual é", () => {
    const base = ler("src/lib/aviso-aos-profissionais-na-base.ts");
    expect(base).not.toMatch(/novo-modelo-15-11|faturacao-15-12/);
    // A chave única e o «um envio de cada vez» são por chave (por campanha).
    expect(base).toContain("UNIQUE KEY uq_uma_vez (chave, providerId, canal)");
    expect(base).toMatch(/INSERT IGNORE INTO avisoProfissionaisDestinatarios \(chave, providerId, canal, envioId, estado\)[\s\S]{0,80}\[CHAVE_DO_AVISO, p\.id, canal, envioId\]/);
    expect(base).toMatch(/FROM avisoProfissionaisDestinatarios\s+WHERE chave = \? ORDER BY providerId ASC, canal ASC`,\s+\[CHAVE_DO_AVISO\]/);
    expect(base).toContain("campanha: { chave: CAMPANHA_EM_VIGOR.chave, nome: CAMPANHA_EM_VIGOR.nome }");
    // O Resend também deixa de achar repetido o email de uma campanha nova.
    expect(base).toContain("`aviso-${CHAVE_DO_AVISO}-${providerId}`");
  });

  it("d172 (30-11-2026): o ecrã saiu do backoffice; a rota, a base e o histórico das campanhas ficam", () => {
    expect(existsSync(join(process.cwd(), "src/components/admin/AvisoATodosOsProfissionais.tsx"))).toBe(false);
    expect(ler("src/components/admin/AdminProfissionaisSeccao.tsx")).not.toMatch(/AvisoATodosOsProfissionais|rotulo: "Aviso a todos/);
    expect(existsSync(join(process.cwd(), "src/app/api/admin/aviso-aos-profissionais/route.ts"))).toBe(true);
    expect(ler("src/lib/aviso-aos-profissionais-na-base.ts")).toContain("avisoProfissionaisDestinatarios");
  });
});

/* ── O motor, com uma base em memória ───────────────────────────────────── */

type Linha = { id: number; chave: string; providerId: number; canal: Canal; envioId: number; estado: string; motivo: string | null };

function baseEmMemoria(provs: number[], canais: Canal[] = ["email", "whatsapp"]) {
  const linhas: Linha[] = [];
  const envio = { id: 1, activo: true, proximoEm: 0 };
  let relogio = 0;
  let n = 0;
  // A chave única (chave, providerId, canal): o mesmo «começar» duas vezes não duplica.
  const comecar = (chave: string = CHAVE_DO_AVISO) => {
    for (const canal of canais)
      for (const p of provs) {
        if (!linhas.some((l) => l.chave === chave && l.providerId === p && l.canal === canal)) {
          linhas.push({ id: ++n, chave, providerId: p, canal, envioId: chave === CHAVE_DO_AVISO ? envio.id : 0, estado: "pendente", motivo: null });
        }
      }
  };
  const repo: RepositorioDoAviso = {
    envioActivo: async () =>
      envio.activo ? { id: envio.id, canais, conteudo: { titulo: "T", textoEmail: "E {nome}", textoWhatsApp: "W {nome}" } } : null,
    proximoPendente: async (id, canal) => {
      const l = linhas.find((x) => x.envioId === id && x.canal === canal && x.estado === "pendente");
      return l ? { id: l.id, providerId: l.providerId, canal } : null;
    },
    reservar: async (id) => {
      const l = linhas.find((x) => x.id === id);
      if (!l || l.estado !== "pendente") return false;
      l.estado = "a_enviar";
      return true;
    },
    devolver: async (id) => {
      const l = linhas.find((x) => x.id === id);
      if (l && l.estado === "a_enviar") l.estado = "pendente";
    },
    marcar: async (d, estado, motivo) => {
      const l = linhas.find((x) => x.id === d.id)!;
      l.estado = estado;
      l.motivo = motivo;
    },
    ganharAVezDoWhatsApp: async (_id, s) => {
      if (!envio.activo || envio.proximoEm > relogio) return false;
      envio.proximoEm = relogio + s;
      return true;
    },
    pendentes: async (id) => linhas.filter((l) => l.envioId === id && l.estado === "pendente").length,
    terminar: async () => {
      envio.activo = false;
    },
    contacto: async (id): Promise<ContactoNoMomento> => ({
      nome: `Pro ${id}`,
      email: `p${id}@exemplo.pt`,
      telemovel: `35191000000${id}`,
      elegivel: true,
    }),
  };
  const saidas: Array<{ canal: Canal; para: string }> = [];
  const portas: PortasDoAviso = {
    enviarEmail: async (para) => {
      saidas.push({ canal: "email", para });
      return "enviado";
    },
    enviarWhatsApp: async (para) => {
      saidas.push({ canal: "whatsapp", para });
      return true;
    },
    whatsappPronto: async () => true,
    esperar: async () => {},
    aleatorio: () => 0.5,
  };
  const parar = () => {
    envio.activo = false;
    for (const l of linhas) if (l.estado === "pendente") l.estado = "parado";
  };
  return { linhas, envio, comecar, repo, portas, saidas, parar, avancarRelogio: (s: number) => (relogio += s) };
}

const DE_DIA = new Date("2026-11-16T10:00:00Z");
const DE_NOITE = new Date("2026-11-16T22:30:00Z");

describe("o motor do envio", () => {
  it("cada profissional recebe uma só vez por canal, mesmo carregando duas vezes", async () => {
    const b = baseEmMemoria([1, 2, 3]);
    b.comecar();
    b.comecar();
    expect(b.linhas).toHaveLength(6);
    for (let i = 0; i < 20; i++) {
      await avancarOAviso(b.repo, b.portas, DE_DIA, { maxEmails: 10 });
      b.avancarRelogio(60);
    }
    expect(b.saidas.filter((s) => s.canal === "email")).toHaveLength(3);
    expect(b.saidas.filter((s) => s.canal === "whatsapp")).toHaveLength(3);
    expect(new Set(b.saidas.map((s) => `${s.canal}:${s.para}`)).size).toBe(6);
    expect(b.envio.activo).toBe(false);
  });

  it("o WhatsApp sai um de cada vez e espera o intervalo entre mensagens", async () => {
    const b = baseEmMemoria([1, 2, 3], ["whatsapp"]);
    b.comecar();
    await avancarOAviso(b.repo, b.portas, DE_DIA);
    await avancarOAviso(b.repo, b.portas, DE_DIA);
    expect(b.saidas).toHaveLength(1);
    b.avancarRelogio(19);
    await avancarOAviso(b.repo, b.portas, DE_DIA);
    expect(b.saidas).toHaveLength(1);
    b.avancarRelogio(30);
    await avancarOAviso(b.repo, b.portas, DE_DIA);
    expect(b.saidas).toHaveLength(2);
  });

  it("duas passagens ao mesmo tempo não enviam o mesmo duas vezes", async () => {
    const b = baseEmMemoria([1, 2], ["whatsapp"]);
    b.comecar();
    await Promise.all([avancarOAviso(b.repo, b.portas, DE_DIA), avancarOAviso(b.repo, b.portas, DE_DIA)]);
    expect(b.saidas).toHaveLength(1);
  });

  it("fora das 9h–20h de Lisboa o WhatsApp fica na fila (o email não espera)", async () => {
    const b = baseEmMemoria([1, 2]);
    b.comecar();
    const r = await avancarOAviso(b.repo, b.portas, DE_NOITE, { maxEmails: 10 });
    expect(r.foraDaJanela).toBe(true);
    expect(b.saidas.filter((s) => s.canal === "whatsapp")).toHaveLength(0);
    expect(b.saidas.filter((s) => s.canal === "email")).toHaveLength(2);
    expect(b.linhas.filter((l) => l.canal === "whatsapp").every((l) => l.estado === "pendente")).toBe(true);
    expect(b.envio.activo).toBe(true);
  });

  it("«Parar» pára: nada mais sai", async () => {
    const b = baseEmMemoria([1, 2, 3], ["whatsapp"]);
    b.comecar();
    await avancarOAviso(b.repo, b.portas, DE_DIA);
    b.parar();
    b.avancarRelogio(100);
    await avancarOAviso(b.repo, b.portas, DE_DIA);
    expect(b.saidas).toHaveLength(1);
    expect(b.linhas.filter((l) => l.estado === "parado")).toHaveLength(2);
  });

  it("o Resend a pedir para esperar devolve o destinatário à fila", async () => {
    const b = baseEmMemoria([1], ["email"]);
    b.comecar();
    b.portas.enviarEmail = async () => "esperar";
    await avancarOAviso(b.repo, b.portas, DE_DIA);
    expect(b.linhas[0].estado).toBe("pendente");
  });

  it("quem deixou de ser destinatário falha com o motivo, e não recebe", async () => {
    const b = baseEmMemoria([1], ["email"]);
    b.comecar();
    b.repo.contacto = async () => ({ nome: null, email: "x@exemplo.pt", telemovel: null, elegivel: false });
    await avancarOAviso(b.repo, b.portas, DE_DIA);
    expect(b.saidas).toHaveLength(0);
    expect(b.linhas[0].estado).toBe("falhou");
    expect(b.linhas[0].motivo).toMatch(/destinatário/);
  });
});

describe("as guardas na base e nas rotas", () => {
  const base = ler("src/lib/aviso-aos-profissionais-na-base.ts");
  it("uma linha por profissional e canal, para sempre (chave única + INSERT IGNORE)", () => {
    expect(base).toContain("UNIQUE KEY uq_uma_vez (chave, providerId, canal)");
    expect(base).toContain("INSERT IGNORE INTO avisoProfissionaisDestinatarios");
    // Só os parados e os que falharam voltam à fila: os enviados nunca.
    expect(base).toMatch(/estado IN \('parado', 'falhou'\)/);
    expect(base).toContain("UNIQUE KEY uq_activo (activoChave)");
  });
  it("não guarda emails nem telefones nas tabelas do aviso", () => {
    const tabelas = base.match(/CREATE TABLE IF NOT EXISTS avisoProfissionais\w+ \([\s\S]*?\) ENGINE/g) ?? [];
    expect(tabelas).toHaveLength(3);
    for (const t of tabelas) expect(t).not.toMatch(/\b(email|telefone|phone)\b/);
  });
  it("a ponte põe o motor a andar depois de responder, sem partir a ronda", () => {
    const ponte = ler("src/app/api/whatsapp/ponte/route.ts");
    expect(ponte).toMatch(/after\(async \(\) => \{\s*try \{[\s\S]*?passagemDoAviso\("ponte"\)/);
  });
  it("só o administrador, e enviar pede ENVIAR", () => {
    const rota = ler("src/app/api/admin/aviso-aos-profissionais/route.ts");
    expect(rota.match(/requireAdminGeral\(req\)/g)).toHaveLength(2);
    expect(rota).toContain('!== "ENVIAR"');
  });
  it("d162 (30-11-2026): a faixa saiu do painel e o «Saber mais» leva ao painel, sempre", () => {
    const pagina = ler("src/app/profissionais/novo-modelo/page.tsx");
    expect(pagina).toContain('redirect("/profissionais/painel")');
    expect(pagina).not.toMatch(/conteudoEmVigor|interruptorDoAviso/);
    expect(existsSync(join(process.cwd(), "src/app/api/profissionais/aviso-do-novo-modelo/route.ts"))).toBe(false);
    expect(existsSync(join(process.cwd(), "src/app/profissionais/painel/AvisoDoNovoModelo.tsx"))).toBe(false);
    expect(ler("src/app/profissionais/painel/PainelDoProfissional.tsx")).not.toContain("AvisoDoNovoModelo");
    expect(ler("src/components/admin/LegacyAdminClient.tsx")).not.toContain("InterruptorDoAvisoDoNovoModelo");
    // Um texto do aviso que ainda ligue à página antiga não sai.
    expect(base).toMatch(/if \(ligaAoSaberMais\(versao\)\) \{\s*throw new AvisoRecusado/);
  });
});
