import { describe, it, expect, afterEach } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { emitidoAntesDoCorte } from "./corte-das-sessoes";
import { duracaoARenovar, DURACAO_MAXIMA_DA_SESSAO_SEGUNDOS } from "./emitir-sessao-do-painel";
import { mbwayEncurtado } from "./mbway";
import { segredoDasOrigens } from "./origens-dos-clientes-na-base";
import { fotografiasDaResposta } from "./conversa-com-a-clyon";
import { recusaDoEnvioSemSessao } from "./tipo-ficheiro";

/**
 * d184 — AS CORRECÇÕES DA AUDITORIA DE SEGURANÇA DE 01-12-2026.
 *
 * Cada bloco guarda uma das correcções: as provas do trabalho só do nosso
 * armazenamento, nomes de ficheiros que não se adivinham, sessões que se
 * cortam, o administrador onde faltava, e os baixos.
 */

const ler = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
// Só os comentários de bloco ancorados no início da linha e os de linha inteira
// (memória «testes que leem o código»): o código fica, os comentários saem.
const semNotas = (s: string) =>
  s.replace(/^[ \t]*\{?\/\*[\s\S]*?\*\/\}?/gm, "").replace(/^\s*\/\/.*$/gm, "");
const codigo = (p: string) => semNotas(ler(p));

function funcao(fonte: string, nome: string): string {
  const i = fonte.search(new RegExp(`export (async )?function ${nome}\\b`));
  expect(i, nome).toBeGreaterThan(-1);
  const fim = fonte.slice(i + 10).search(/\r?\nexport /);
  return fim === -1 ? fonte.slice(i) : fonte.slice(i, i + 10 + fim);
}

const NOSSO = "abc123.public.blob.vercel-storage.com";

describe("1. provas, ajustes, conversa e simulador: só o NOSSO store", () => {
  const antes = process.env.CLYON_BLOB_HOST;
  afterEach(() => {
    if (antes === undefined) delete process.env.CLYON_BLOB_HOST;
    else process.env.CLYON_BLOB_HOST = antes;
  });

  it("a resposta do cliente recusa um Vercel Blob de outra pessoa", () => {
    process.env.CLYON_BLOB_HOST = NOSSO;
    expect(fotografiasDaResposta([`https://${NOSSO}/simulador/a.jpg`])).toEqual([`https://${NOSSO}/simulador/a.jpg`]);
    expect(fotografiasDaResposta(["https://outrapessoa.public.blob.vercel-storage.com/a.jpg"])).toBeNull();
  });

  it("os quatro sítios passam por urlDoNossoBlob, e nenhum pelo sufixo sozinho", () => {
    const TRABALHO = codigo("src/app/api/profissionais/trabalho/route.ts");
    expect(TRABALHO).toContain(".map((u) => urlDoNossoBlob(u))");
    expect(TRABALHO).not.toMatch(/blob\\\.vercel-storage\\\.com/);
    expect(codigo("src/app/api/profissionais/trabalho/ajuste/route.ts")).toContain("corpo.fotos.map((u) => urlDoNossoBlob(u))");
    expect(codigo("src/lib/conversa-com-a-clyon.ts")).not.toContain("urlDeAnexoPermitido(");
    const PEDIDO = codigo("src/app/api/simulador/pedido/route.ts");
    expect(PEDIDO).toContain("urlDoNossoBlob(f)");
    expect(PEDIDO).toContain("urlDoNossoBlob(rec.url ?? rec.path)");
    expect(PEDIDO).not.toContain("urlDeAnexoPermitido(");
  });
});

describe("2. nomes de ficheiros que não se adivinham", () => {
  it("o simulador e a viatura com randomUUID, sem a hora nem Math.random", () => {
    const UP = codigo("src/app/api/simulador/upload-fotos/route.ts");
    expect(UP).toContain("const key = `simulador/${randomUUID()}-${safeName}`;");
    expect(UP).not.toContain("Math.random()");
    const VIATURA = codigo("src/app/api/profissionais/foto-viatura/route.ts");
    expect(VIATURA).toContain("`viaturas/${sessao.providerId}-${randomUUID()}.");
    expect(VIATURA).not.toMatch(/viaturas\/\$\{sessao\.providerId\}-\$\{Date\.now\(\)\}/);
  });

  it("sem sessão, o envio pequeno tem os tectos do directo: o PDF não passa", () => {
    expect(recusaDoEnvioSemSessao("application/pdf", 1000)).not.toBeNull();
    expect(recusaDoEnvioSemSessao("image/jpeg", 1000)).toBeNull();
    expect(recusaDoEnvioSemSessao("image/jpeg", 30 * 1024 * 1024)).not.toBeNull();
    const UP = codigo("src/app/api/simulador/upload-fotos/route.ts");
    expect(UP).toContain("const comSessao = daEquipa ? true : await envioComSessao(request);");
    expect(UP).toMatch(/if \(!comSessao\) \{\s*const recusa = recusaDoEnvioSemSessao\(tipo, file\.size\);/);
  });
});

describe("3. sessões que se cortam", () => {
  it("o site compara a entrada com o corte; um cookie sem entrada perde depois de um corte", () => {
    const corte = new Date("2026-12-01T10:00:00Z");
    const s = Math.floor(corte.getTime() / 1000);
    expect(emitidoAntesDoCorte(s - 60, corte)).toBe(true);
    expect(emitidoAntesDoCorte(s, corte)).toBe(false);
    expect(emitidoAntesDoCorte(null, corte)).toBe(true);
    expect(emitidoAntesDoCorte(null, null)).toBe(false);
    const AUTH = codigo("src/lib/cliente-auth.ts");
    expect(funcao(AUTH, "clienteDaSessao")).toContain("sessaoDoSiteAindaVale(email,");
    expect(funcao(AUTH, "sessaoDoSiteAindaVale")).toContain("emitidoAntesDoCorte(quando, conta.sessoesClienteDesde)");
    expect(codigo("src/auth.ts")).toContain("if (user) token.entrouEm = Math.floor(Date.now() / 1000);");
    expect(codigo("src/lib/sessao-do-cliente-no-site.ts")).toContain("entrouEm: Math.floor(Date.now() / 1000)");
    expect(codigo("src/app/conta/page.tsx")).toContain("sessaoDoSiteAindaVale(");
  });

  it("trocar ou repor a palavra-passe corta as sessões e dá uma nova a este aparelho", () => {
    const TROCA = codigo("src/app/api/conta/palavra-passe/route.ts");
    const gravar = TROCA.indexOf("await gravarPalavraPasseDoCliente(");
    const cortar = TROCA.indexOf("await cortarSessoesDoCliente(email)");
    const nova = TROCA.indexOf("await porSessaoDoClienteNoSite(resposta,");
    expect(gravar).toBeGreaterThan(-1);
    expect(cortar).toBeGreaterThan(gravar);
    expect(nova).toBeGreaterThan(cortar);
    expect(TROCA).toContain('assinarSessaoDoCliente(email, "palavra-passe")');
    const REPOR = codigo("src/app/api/entrada/repor/route.ts");
    const corteRepor = REPOR.indexOf("await cortarSessoesDoCliente(r.link.email)");
    expect(corteRepor).toBeGreaterThan(REPOR.indexOf("await gravarPalavraPasseDoCliente("));
    expect(REPOR.indexOf("await porSessaoDoClienteNoSite(")).toBeGreaterThan(corteRepor);
  });

  it("«Sair» do backoffice anula o token no servidor, e o browser manda o token que sai", () => {
    expect(codigo("src/app/api/admin/sessao/sair/route.ts")).toContain("await anularOTokenAoSair(");
    const ANULAR = codigo("src/lib/sair-do-backoffice.ts");
    expect(ANULAR).toContain("await verifyColaboradorToken(token)");
    expect(ANULAR).toContain("await terminarAoSair(");
    const LIMPAR = funcao(codigo("src/lib/colaborador-storage.ts"), "clearColaboradorStorage");
    expect(LIMPAR.indexOf('const token = getColaboradorItem("token")')).toBeLessThan(LIMPAR.indexOf("removeItem"));
    expect(LIMPAR).toContain("Authorization: `Bearer ${token}`");
    const BASE = funcao(codigo("src/lib/sessoes-do-backoffice-na-base.ts"), "terminarAoSair");
    expect(BASE).toContain("INSERT IGNORE INTO sessoesTerminadas");
    expect(BASE).toContain("terminarSessaoDoNavegador(");
  });

  it("a sessão do backoffice dura 8 h ou 12 h (já não 30 dias) e renova-se enquanto há uso", () => {
    const LOGIN = codigo("src/app/api/colaboradores/login/route.ts");
    expect(LOGIN).not.toContain('"30d"');
    expect(LOGIN).toContain("DURACAO_COM_MANTER_SESSAO_SEGUNDOS = 12 * 60 * 60");
    expect(LOGIN).toContain(".setExpirationTime(`${duracaoSegundos}s`)");
    expect(LOGIN).toContain("maxAge: duracaoSegundos,");
    expect(DURACAO_MAXIMA_DA_SESSAO_SEGUNDOS).toBe(12 * 3600);
    const agora = 1_800_000_000;
    // Ainda não passou uma hora: não renova.
    expect(duracaoARenovar(agora - 600, agora - 600 + 8 * 3600, agora)).toBeNull();
    // Passou: renova com a mesma duração.
    expect(duracaoARenovar(agora - 2 * 3600, agora + 6 * 3600, agora)).toBe(8 * 3600);
    // Um token antigo de 30 dias renova-se para 12 h, nunca mais.
    expect(duracaoARenovar(agora - 2 * 3600, agora + 30 * 86400, agora)).toBe(12 * 3600);
    // Caducado não se renova.
    expect(duracaoARenovar(agora - 9 * 3600, agora - 3600, agora)).toBeNull();
    const BATIMENTO = codigo("src/app/api/admin/sessao/batimento/route.ts");
    expect(BATIMENTO).toContain("const duracao = duracaoARenovar(iat, exp);");
    expect(BATIMENTO).toContain("porCookieDaSessao(resposta, novo, duracao);");
    expect(codigo("src/components/admin/BatimentoDoBackoffice.tsx")).toContain("trocarTokenGuardado(d.token)");
    expect(codigo("src/hooks/useAdminAuth.ts")).toContain("aoRenovarOToken(");
    expect(codigo("src/components/admin/LegacyAdminClient.tsx")).toContain("aoRenovarOToken(");
  });
});

describe("4. o administrador onde faltava, e o MB WAY encurtado", () => {
  it("apagar pedidos e o arquivo pedem requireAdminGeral na própria rota", () => {
    for (const r of [
      "src/app/api/admin/negociacoes/apagar/route.ts",
      "src/app/api/admin/arquivo/route.ts",
      "src/app/api/admin/arquivo/[id]/route.ts",
    ]) {
      const c = codigo(r);
      expect(c, r).toContain("await requireAdminGeral(req)");
      expect(c, r).not.toMatch(/\brequireAdmin\(/);
    }
  });

  it("o MB WAY sai inteiro só ao administrador", () => {
    expect(mbwayEncurtado("912345678")).toBe("9·· ··· 678");
    expect(mbwayEncurtado(null)).toBe("");
    expect(mbwayEncurtado("")).toBe("");
    const LISTA = codigo("src/app/api/admin/profissionais/route.ts");
    expect(LISTA).toContain('const eAdministrador = colab?.papel === "admin";');
    expect(LISTA).toContain("mbway: eAdministrador ? p.mbway ?? null : mbwayEncurtado(p.mbway) || null,");
  });
});

describe("5. os baixos", () => {
  it("push/unsubscribe só apaga a subscrição do próprio", () => {
    const R = codigo("src/app/api/push/unsubscribe/route.ts");
    expect(R).toContain("const meus = await getPushSubscriptionsByEmail(email);");
    expect(R).toContain("if (meus.some((s) => s.endpoint === endpoint)) await deletePushSubscription(endpoint);");
  });

  it("o link de orçamento guarda-se em hash, tem prazo, e os antigos passam a hash com prazo de hoje", () => {
    const DB = codigo("src/lib/db.ts");
    const gerar = funcao(DB, "setOrcamentoToken");
    expect(gerar).toContain("[hashDoTokenDeOrcamento(token), prazoDoLinkDeOrcamento(), orderId]");
    expect(gerar).not.toContain("existing");
    const ler = funcao(DB, "getOrderByToken");
    expect(ler).toContain("migrarTokensDeOrcamentoAntigos(pool)");
    expect(ler).toContain("orcamentoTokenExpiraEm > ?");
    expect(funcao(DB, "migrarTokensDeOrcamentoAntigos")).toContain(
      "SET orcamentoToken = SHA2(orcamentoToken, 256), orcamentoTokenExpiraEm = ?",
    );
    expect(DB).toContain("ADD COLUMN orcamentoTokenExpiraEm DATETIME NULL DEFAULT NULL");
  });

  it("menos dados ao cliente: o telefone do parceiro só em curso, sem o assistente, sem SELECT *", () => {
    const ORDERS = codigo("src/app/api/users/me/orders/route.ts");
    expect(ORDERS).toContain("NULL AS assignedToName");
    expect(ORDERS).toMatch(/CASE WHEN o\.status IS NULL OR o\.status NOT IN \$\{ESTADOS_DE_PEDIDO_FECHADO_SQL\}\s+THEN p\.phone ELSE NULL END AS providerPhone/);
    expect(ORDERS).not.toContain("p.phone AS providerPhone");
    expect(codigo("src/app/api/users/me/route.ts")).not.toContain("SELECT * FROM users");
  });

  it("as entradas: hash a fingir sem conta, e o travão apertado por conta+IP", () => {
    const EQUIPA = codigo("src/app/api/colaboradores/login/route.ts");
    const semConta = EQUIPA.slice(EQUIPA.indexOf("if (!colaborador) {"));
    expect(semConta.slice(0, 200)).toContain("await compararAFingir(senhaNormalizada);");
    expect(EQUIPA).toContain("`${nomeNormalizado}|${getClientIp(req)}`");
    const PRO = codigo("src/app/api/profissionais/entrar/route.ts");
    expect(PRO).toContain("await compararAFingir(palavraPasse);");
    expect(PRO).toContain('limitarPorConta("profissional-entrar-email", `${email}|${getClientIp(req)}`, 5, 900)');
    expect(codigo("src/app/api/admin/seguranca/alterar-senha/route.ts")).toContain('limitarPorConta("admin-alterar-senha"');
  });

  it("reply e rate têm limites, e o comentário tem tamanho máximo", () => {
    const REPLY = codigo("src/app/api/users/me/orders/[id]/reply/route.ts");
    expect(REPLY).toContain('limitarPorConta("cliente-resposta-conta", email, 10, 3600)');
    expect(REPLY).toContain('limitarPorConta("cliente-resposta-pedido", `pedido:${orderId}`, 20, 86400)');
    const RATE = codigo("src/app/api/users/me/orders/[id]/rate/route.ts");
    expect(RATE).toContain('limitarPorConta("cliente-avaliar-conta"');
    expect(RATE).toContain("comment.length > MAXIMO_DO_COMENTARIO");
  });

  it("o convite reserva-se antes de a conta nascer", () => {
    const R = codigo("src/app/api/profissionais/inscricao/route.ts");
    const reserva = R.indexOf("await reservarConvite(convite.id)");
    expect(reserva).toBeGreaterThan(-1);
    expect(reserva).toBeLessThan(R.indexOf("await criarProfissional("));
    expect(funcao(codigo("src/lib/db.ts"), "reservarConvite")).toContain("WHERE id = ? AND usadoEm IS NULL AND revogadoEm IS NULL");
  });

  it("as origens: segredo próprio (com recurso ao JWT_SECRET) e o ecrã não grava", () => {
    expect(segredoDasOrigens({ ORIGENS_HMAC_SEGREDO: "proprio", JWT_SECRET: "jwt" })).toBe("proprio");
    expect(segredoDasOrigens({ ORIGENS_HMAC_SEGREDO: "  ", JWT_SECRET: "jwt" })).toBe("jwt");
    expect(segredoDasOrigens({ JWT_SECRET: "jwt" })).toBe("jwt");
    const BASE = codigo("src/lib/origens-dos-clientes-na-base.ts");
    expect(BASE).toContain("if (opcoes.gravar === true && segredo && guardadas) {");
    expect(BASE).not.toContain("process.env.JWT_SECRET");
    expect(codigo("src/app/api/admin/origens-dos-clientes/route.ts")).not.toContain("gravar");
    expect(codigo("src/app/api/cron/libertar-por-prazo/route.ts")).toContain("await guardarAsOrigens()");
  });

  it("erros sem pormenores internos, e registos sem o nome de entrada", () => {
    const PRESIGN = codigo("src/app/api/blob/presign/route.ts");
    expect(PRESIGN).not.toContain("detalhe:");
    const UP = codigo("src/app/api/simulador/upload-fotos/route.ts");
    expect(UP).not.toContain("motivoTecnico");
    expect(UP).toContain("motivo: `erro ao guardar: ${limparSegredos(err)}`,");
    expect(codigo("src/app/api/admin/setup/route.ts")).not.toContain("String(err)");
    for (const r of ["src/app/api/admin/profissionais/[id]/route.ts", "src/app/api/admin/profissionais/[id]/ficha-google/route.ts"]) {
      const linhas = ler(r).split(/\r?\n/).filter((l) => /console\.(info|warn)\(/.test(l));
      for (const l of linhas) expect(l, r).not.toContain("colab.nome");
    }
  });

  it("a CSP mede o 'unsafe-eval' em Report-Only antes de o tirar", () => {
    const CFG = ler("next.config.ts");
    expect(CFG).toContain('key: "Content-Security-Policy-Report-Only"');
    expect(CFG).toContain(`politica.replace(" 'unsafe-eval'", "")`);
  });

  it("as Actions fixadas por SHA, e o cross-spawn acima de 7.1", () => {
    const pasta = join(process.cwd(), ".github/workflows");
    for (const f of readdirSync(pasta).filter((n) => n.endsWith(".yml"))) {
      const yml = readFileSync(join(pasta, f), "utf8");
      for (const m of yml.matchAll(/uses:\s*(\S+)/g)) {
        expect(m[1], `${f}: ${m[1]}`).toMatch(/@[0-9a-f]{40}$/);
      }
    }
    expect(ler("package.json")).toContain('"cross-spawn@>=7.0.0 <7.1.0": "^7.1.0"');
  });
});
