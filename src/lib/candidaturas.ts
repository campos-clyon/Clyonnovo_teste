import { getPool } from "./db";
import { origemGuardada, type OrigemDaCandidatura } from "./origem-da-candidatura";
import { fotografiasGuardadas, MAXIMO_DE_FOTOGRAFIAS_DA_CARRINHA } from "./fotografias-da-carrinha";

/**
 * QUEM SE OFERECE PARA TRABALHAR CONNOSCO.
 *
 * O botão "Tornar-me parceiro" da página inicial mandava para o WhatsApp. Quem
 * carregava saía do site, caía numa conversa por escrever, e do outro lado
 * ficava uma mensagem entre dezenas — sem nome, sem zona, sem serviços, e sem
 * ficar registada em lado nenhum. Quem não escrevesse nessa hora, perdia-se.
 *
 * Agora preenche um formulário curto e a candidatura fica AQUI, à espera de
 * aprovação no backoffice. Não cria profissional nenhum: cria um pedido para
 * ser convidado.
 *
 * PORQUE É QUE NÃO É UMA INSCRIÇÃO DIRECTA. A entrada continua a ser por
 * convite, e é isso que permite dizer ao cliente que quem lhe aparece foi
 * verificado. A candidatura é o passo antes: alguém levanta a mão, e é uma
 * pessoa da CLYON que decide se lhe abre a porta. Aprovar cria o convite de
 * sempre, com o mesmo email e o mesmo link de 14 dias.
 */

/**
 * `convidada` é o estado antigo, de quando aprovar mandava um convite para um
 * segundo formulário. Desde 11-09-2026 aprovar CRIA A CONTA e manda o link da
 * palavra-passe — o estado passou a `aprovada`. O antigo fica porque há linhas
 * gravadas com ele e têm de continuar a ler-se.
 */
export type EstadoDaCandidatura = "nova" | "aprovada" | "convidada" | "recusada";

export type Candidatura = {
  id: number;
  nome: string;
  email: string;
  telefone: string | null;
  cidade: string | null;
  tipoVeiculo: string | null;
  /**
   * As viaturas da lista única (d36, 02-12-2026), em texto (`textoDasViaturas`).
   * Null nas de antes — essas leem-se pelo `tipoVeiculo` (`viaturasDeclaradas`).
   */
  viaturas: string | null;
  /** Os serviços que diz fazer, pelos ids de SERVICE_CATEGORIES. */
  servicos: string[];
  mensagem: string | null;
  estado: EstadoDaCandidatura;
  notaInterna: string | null;
  /** O convite que se criou — só nas linhas anteriores a 11-09-2026. */
  conviteId: number | null;
  /** O profissional em que esta candidatura se tornou, quando foi aprovada. */
  providerId: number | null;
  /** De onde veio quem a enviou (31-10-2026) — ver origem-da-candidatura.ts. Null nas de antes. */
  origem: OrigemDaCandidatura | null;
  /**
   * As fotografias da carrinha (04-11-2026, d17), de 1 a 4. Vazia nas de antes.
   * Só para a equipa: sai na rota do backoffice e em mais lado nenhum.
   */
  fotografiasDoVeiculo: string[];
  criadoEm: string;
  tratadoEm: string | null;
  tratadoPor: string | null;
};

let pronta = false;

export async function ensureCandidaturasTable(): Promise<void> {
  if (pronta) return;
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  await pool.execute(`
    CREATE TABLE IF NOT EXISTS candidaturasProfissionais (
      id          INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      nome        VARCHAR(120) NOT NULL,
      email       VARCHAR(200) NOT NULL,
      telefone    VARCHAR(30) NULL,
      cidade      VARCHAR(120) NULL,
      tipoVeiculo VARCHAR(60) NULL,
      viaturas    VARCHAR(80) NULL DEFAULT NULL,
      servicosJson TEXT NULL,
      mensagem    VARCHAR(1000) NULL,
      estado      VARCHAR(20) NOT NULL DEFAULT 'nova',
      notaInterna VARCHAR(500) NULL,
      conviteId   INT UNSIGNED NULL DEFAULT NULL,
      providerId  INT UNSIGNED NULL DEFAULT NULL,
      origemJson  VARCHAR(1500) NULL DEFAULT NULL,
      fotografiasDoVeiculoJson TEXT NULL DEFAULT NULL,
      criadoEm    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      tratadoEm   DATETIME NULL DEFAULT NULL,
      tratadoPor  VARCHAR(120) NULL,
      KEY candidaturas_estado (estado),
      KEY candidaturas_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  /*
   * A tabela já existia sem esta coluna. O CREATE TABLE acima só corre em bases
   * novas — quem já tem candidaturas gravadas precisa do ALTER, e o erro de
   * «coluna duplicada» é o caso normal a partir da segunda vez.
   */
  try {
    await pool.execute(
      "ALTER TABLE candidaturasProfissionais ADD COLUMN providerId INT UNSIGNED NULL DEFAULT NULL",
    );
  } catch {
    /* já existe */
  }
  /*
   * DE ONDE VEIO QUEM SE CANDIDATA — 31-10-2026 (d6 de 28-10). O mesmo
   * cuidado: está no CREATE para as bases novas, e aqui para a que já existe.
   */
  try {
    await pool.execute(
      "ALTER TABLE candidaturasProfissionais ADD COLUMN origemJson VARCHAR(1500) NULL DEFAULT NULL",
    );
  } catch {
    /* já existe */
  }
  /*
   * AS FOTOGRAFIAS DA CARRINHA — 04-11-2026 (d17). O mesmo cuidado: no CREATE
   * para as bases novas, e aqui para a que já existe. As candidaturas de antes
   * ficam com a coluna vazia — não se lhes toca.
   */
  try {
    await pool.execute(
      "ALTER TABLE candidaturasProfissionais ADD COLUMN fotografiasDoVeiculoJson TEXT NULL DEFAULT NULL",
    );
  } catch {
    /* já existe */
  }

  /*
   * AS VIATURAS DA LISTA ÚNICA — 02-12-2026 (d36). O mesmo cuidado: no CREATE
   * para as bases novas, e aqui para a que já existe. As de antes ficam com a
   * coluna vazia e leem-se pelo tipo antigo.
   */
  try {
    await pool.execute(
      "ALTER TABLE candidaturasProfissionais ADD COLUMN viaturas VARCHAR(80) NULL DEFAULT NULL",
    );
  } catch {
    /* já existe */
  }

  pronta = true;
}

function daLinha(l: Record<string, unknown>): Candidatura {
  let servicos: string[] = [];
  try {
    const lidos = JSON.parse(String(l.servicosJson ?? "[]"));
    if (Array.isArray(lidos)) servicos = lidos.filter((x): x is string => typeof x === "string");
  } catch {
    /* JSON estragado não pode esconder a candidatura toda */
  }
  return {
    id: Number(l.id),
    nome: String(l.nome ?? ""),
    email: String(l.email ?? ""),
    telefone: l.telefone ? String(l.telefone) : null,
    cidade: l.cidade ? String(l.cidade) : null,
    tipoVeiculo: l.tipoVeiculo ? String(l.tipoVeiculo) : null,
    viaturas: l.viaturas ? String(l.viaturas) : null,
    servicos,
    mensagem: l.mensagem ? String(l.mensagem) : null,
    estado: (String(l.estado ?? "nova") as EstadoDaCandidatura),
    notaInterna: l.notaInterna ? String(l.notaInterna) : null,
    conviteId: l.conviteId != null ? Number(l.conviteId) : null,
    providerId: l.providerId != null ? Number(l.providerId) : null,
    origem: origemGuardada(l.origemJson),
    fotografiasDoVeiculo: fotografiasGuardadas(l.fotografiasDoVeiculoJson),
    criadoEm: String(l.criadoEm ?? ""),
    tratadoEm: l.tratadoEm ? String(l.tratadoEm) : null,
    tratadoPor: l.tratadoPor ? String(l.tratadoPor) : null,
  };
}

/**
 * Guarda uma candidatura nova.
 *
 * Se já houver uma DO MESMO EMAIL por tratar, actualiza-a em vez de criar
 * outra: quem carrega duas vezes no botão não deve encher a fila de quem tem
 * de a ler. Devolve o id, e se era repetida.
 */
export async function guardarCandidatura(dados: {
  nome: string;
  email: string;
  telefone: string | null;
  cidade: string | null;
  tipoVeiculo: string | null;
  /** As viaturas da lista única (d36), já em texto. */
  viaturas?: string | null;
  servicos: string[];
  mensagem: string | null;
  /** De onde veio (31-10-2026). Já limpa — ver `limparOrigemDaCandidatura`. */
  origem?: OrigemDaCandidatura | null;
  /** As fotografias da carrinha (04-11-2026, d17), já conferidas por `lerFotografiasDaCandidatura`. */
  fotografiasDoVeiculo: string[];
}): Promise<{ id: number; repetida: boolean; orfas: string[] }> {
  await ensureCandidaturasTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");

  const [existentes] = (await pool.execute(
    "SELECT id, fotografiasDoVeiculoJson FROM candidaturasProfissionais WHERE email = ? AND estado = 'nova' LIMIT 1",
    [dados.email],
  )) as [Array<{ id: number; fotografiasDoVeiculoJson: string | null }>, unknown];

  const servicosJson = JSON.stringify(dados.servicos.slice(0, 12));
  const origemJson = dados.origem ? JSON.stringify(dados.origem).slice(0, 1500) : null;
  const fotografias = dados.fotografiasDoVeiculo.slice(0, MAXIMO_DE_FOTOGRAFIAS_DA_CARRINHA);
  const fotografiasJson = JSON.stringify(fotografias);

  if (existentes[0]) {
    const id = Number(existentes[0].id);
    /*
     * AS FOTOGRAFIAS DA VEZ ANTERIOR que já não vêm nesta saem do Blob depois
     * (quem chama apaga as `orfas`): a matrícula está à vista, e um ficheiro
     * sem ponteiro na base é público sem ninguém saber que existe.
     */
    const antes = fotografiasGuardadas(existentes[0].fotografiasDoVeiculoJson);
    // A origem da primeira vez fica: é por ela que se mede o canal.
    await pool.execute(
      `UPDATE candidaturasProfissionais
          SET nome = ?, telefone = ?, cidade = ?, tipoVeiculo = ?, viaturas = ?,
              servicosJson = ?, mensagem = ?, origemJson = COALESCE(origemJson, ?),
              fotografiasDoVeiculoJson = ?,
              criadoEm = CURRENT_TIMESTAMP
        WHERE id = ?`,
      [
        dados.nome,
        dados.telefone,
        dados.cidade,
        dados.tipoVeiculo,
        dados.viaturas ?? null,
        servicosJson,
        dados.mensagem,
        origemJson,
        fotografiasJson,
        id,
      ],
    );
    return { id, repetida: true, orfas: antes.filter((u) => !fotografias.includes(u)) };
  }

  const [res] = (await pool.execute(
    `INSERT INTO candidaturasProfissionais
       (nome, email, telefone, cidade, tipoVeiculo, viaturas, servicosJson, mensagem, origemJson, fotografiasDoVeiculoJson)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      dados.nome,
      dados.email,
      dados.telefone,
      dados.cidade,
      dados.tipoVeiculo,
      dados.viaturas ?? null,
      servicosJson,
      dados.mensagem,
      origemJson,
      fotografiasJson,
    ],
  )) as [{ insertId: number }, unknown];

  return { id: Number(res.insertId), repetida: false, orfas: [] };
}

/**
 * CORRIGIR UMA CANDIDATURA ANTES DE A APROVAR.
 *
 * "Eu tenho que ter o poder de editar antes de aprovar." — 19-09-2026.
 *
 * Aprovar CRIA A CONTA com exactamente o que o candidato escreveu — o nome
 * vai para o perfil público, o email é por onde ele entra, o telefone é por
 * onde o cliente lhe liga. E o que chega por um formulário aberto chega como
 * as pessoas escrevem: «estofos kid lda» em minúsculas, um telefone com
 * espaços a mais, uma cidade mal apanhada, um serviço que ele marcou por
 * engano. Até aqui a única saída era aprovar e ir corrigir à ficha do
 * profissional depois — com o email já enviado e o nome errado já no Google.
 *
 * SÓ ENQUANTO NÃO ESTIVER TRATADA. Depois de aprovada existe uma conta, e
 * essa é a que manda: editar aqui mudava um registo histórico e não mudava
 * nada do que interessa — dois sítios a discordar sobre a mesma pessoa. A
 * ficha do profissional é onde se corrige a partir daí.
 *
 * O EMAIL TAMBÉM SE CORRIGE, e é o campo onde um engano custa mais: é para lá
 * que vai o link da palavra-passe. Um `@gmail.con` aprovado é uma conta que
 * ninguém abre e um candidato que nunca mais aparece.
 *
 * E O TEXTO LIVRE, que é onde os enganos se vêem primeiro — «também temos
 * equipas para remodeklação em geral». É o que uma pessoa da CLYON lê quando
 * decide, e fica no registo do que ele disse que faz.
 */
export async function actualizarCandidatura(
  id: number,
  dados: {
    nome: string;
    email: string;
    telefone: string | null;
    cidade: string | null;
    tipoVeiculo: string | null;
    /** Só quando a equipa as mudou (d36); `undefined` deixa-as como estão. */
    viaturas?: string | null;
    servicos: string[];
    mensagem: string | null;
  },
): Promise<boolean> {
  await ensureCandidaturasTable();
  const pool = await getPool();
  if (!pool) return false;
  const [res] = (await pool.execute(
    `UPDATE candidaturasProfissionais
        SET nome = ?, email = ?, telefone = ?, cidade = ?, tipoVeiculo = ?,
            viaturas = IF(?, ?, viaturas),
            servicosJson = ?, mensagem = ?
      WHERE id = ? AND estado IN ('nova', 'convidada')`,
    [
      dados.nome.slice(0, 120),
      dados.email.slice(0, 200),
      dados.telefone?.slice(0, 30) ?? null,
      dados.cidade?.slice(0, 120) ?? null,
      dados.tipoVeiculo?.slice(0, 60) ?? null,
      dados.viaturas !== undefined ? 1 : 0,
      dados.viaturas?.slice(0, 80) ?? null,
      JSON.stringify(dados.servicos.slice(0, 12)),
      dados.mensagem?.slice(0, 1000) ?? null,
      id,
    ],
  )) as [{ affectedRows?: number }, unknown];
  return (res?.affectedRows ?? 0) > 0;
}

/** As candidaturas para o painel — as por tratar primeiro, e as mais novas à frente. */
export async function listarCandidaturas(limite = 60): Promise<Candidatura[]> {
  await ensureCandidaturasTable();
  const pool = await getPool();
  if (!pool) return [];
  const n = Math.max(1, Math.min(200, Math.floor(limite)));
  const [linhas] = (await pool.execute(
    `SELECT * FROM candidaturasProfissionais
      ORDER BY (estado = 'nova') DESC, criadoEm DESC
      LIMIT ${n}`,
  )) as [Array<Record<string, unknown>>, unknown];
  return linhas.map(daLinha);
}

export async function candidaturaPorId(id: number): Promise<Candidatura | null> {
  await ensureCandidaturasTable();
  const pool = await getPool();
  if (!pool) return null;
  const [linhas] = (await pool.execute(
    "SELECT * FROM candidaturasProfissionais WHERE id = ? LIMIT 1",
    [id],
  )) as [Array<Record<string, unknown>>, unknown];
  return linhas[0] ? daLinha(linhas[0]) : null;
}

/**
 * Marca o que se decidiu, e por quem.
 *
 * `providerId` é o profissional em que esta candidatura se tornou — desde
 * 11-09-2026, aprovar cria a conta directamente. O `conviteId` fica para as
 * linhas anteriores, de quando aprovar mandava um convite; guardar um id de
 * profissional numa coluna chamada «convite» era poupar uma coluna e pagar com
 * a confusão de quem a fosse ler daqui a um ano.
 */
export async function marcarCandidatura(
  id: number,
  estado: EstadoDaCandidatura,
  por: string | null,
  providerId?: number | null,
  nota?: string | null,
): Promise<void> {
  await ensureCandidaturasTable();
  const pool = await getPool();
  if (!pool) return;
  await pool.execute(
    `UPDATE candidaturasProfissionais
        SET estado = ?, tratadoEm = CURRENT_TIMESTAMP, tratadoPor = ?,
            providerId = COALESCE(?, providerId),
            notaInterna = COALESCE(?, notaInterna)
      WHERE id = ?`,
    [estado, por, providerId ?? null, nota ?? null, id],
  );
}

/** Quantas estão por ler — para o distintivo do menu. */
export async function candidaturasPorTratar(): Promise<number> {
  await ensureCandidaturasTable();
  const pool = await getPool();
  if (!pool) return 0;
  const [linhas] = (await pool.execute(
    "SELECT COUNT(*) AS n FROM candidaturasProfissionais WHERE estado = 'nova'",
  )) as [Array<{ n: number }>, unknown];
  return Number(linhas[0]?.n ?? 0);
}

/**
 * EXCLUIR UMA CANDIDATURA — d206 (03-12-2026).
 *
 * «Arrumar» só a marcava como recusada, e a linha ficava na base com tudo o
 * que a pessoa escreveu. O dono quer que uma candidatura repetida ou sem
 * interesse saia de vez: apaga-se a linha e, quem chama, as fotografias da
 * carrinha no Blob (devolvidas aqui, para sair depois do commit).
 *
 * SÓ AS QUE NUNCA FORAM CONTA. Uma candidatura aprovada é o registo de onde
 * nasceu um profissional — essa não se apaga daqui (`tem_conta`).
 *
 * No registo permanente fica quem excluiu, quando e o número da candidatura —
 * nunca o nome, o email ou o telefone que se apagaram.
 */
export type ResultadoDaExclusao =
  | { ok: true; fotografias: string[] }
  | { ok: false; motivo: "nao_existe" | "tem_conta" };

export const ACONTECIMENTO_DA_EXCLUSAO = "candidatura_excluida" as const;

export async function excluirCandidatura(id: number, porQuem: string): Promise<ResultadoDaExclusao> {
  await ensureCandidaturasTable();
  const { ensureRegistoTable, registarNaTransaccao } = await import("./db");
  await ensureRegistoTable();
  const pool = await getPool();
  if (!pool) throw new Error("DB not available");
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [linhas] = (await conn.execute(
      "SELECT id, estado, providerId, fotografiasDoVeiculoJson FROM candidaturasProfissionais WHERE id = ? FOR UPDATE",
      [id],
    )) as [Array<{ id: number; estado: string; providerId: number | null; fotografiasDoVeiculoJson: string | null }>, unknown];
    const linha = linhas[0];
    if (!linha) {
      await conn.rollback();
      return { ok: false, motivo: "nao_existe" };
    }
    if (linha.providerId != null || linha.estado === "aprovada") {
      await conn.rollback();
      return { ok: false, motivo: "tem_conta" };
    }
    const fotografias = fotografiasGuardadas(linha.fotografiasDoVeiculoJson);
    await conn.execute("DELETE FROM candidaturasProfissionais WHERE id = ?", [id]);
    await registarNaTransaccao(conn, {
      acontecimento: ACONTECIMENTO_DA_EXCLUSAO,
      autorTipo: "clyon",
      autorNome: porQuem,
      estadoAntes: String(linha.estado),
      estadoDepois: "excluida",
      resumo: `Candidatura n.º ${id} excluída por ${porQuem} (d206). Os dados de quem se candidatou foram apagados.`,
      detalhe: { candidaturaId: id, fotografiasApagadas: fotografias.length },
    });
    await conn.commit();
    return { ok: true, fotografias };
  } catch (e) {
    await conn.rollback().catch(() => {});
    throw e;
  } finally {
    conn.release();
  }
}
