import { NextRequest, NextResponse, after } from "next/server";
import type { ExecuteValues } from "mysql2";
import { z } from "zod";
import { sessaoDoCliente } from "@/lib/cliente-auth";
import { limitarPorConta, limitarRotaPublica } from "@/lib/limite-rota-publica";
import {
  withConnection,
  ensureUsersSchema,
  apagarContaDeCliente,
  apagarFotosDoBlob,
  guardarEventoPorApagar,
  ContaComPendencias,
} from "@/lib/db";

// Cache de módulo para evitar chamar ensureUsersSchema múltiplas vezes (é lento na Neon DB)
let _schemaReady = false;
async function getSchemaReady() {
  if (_schemaReady) return;
  await ensureUsersSchema();
  _schemaReady = true;
}

/** O que sai para a conta (d184): as colunas de `UserRow`, e nenhuma outra. */
const COLUNAS_DA_CONTA = [
  "id", "name", "email", "phone", "addressLine", "addressNumber", "postalCode", "addressCity",
  "nif", "billingName", "billingNif", "billingAddress", "billingPostalCode", "billingCity",
  "avatarUrl", "notifOrderStatus", "notifWeeklyDigest", "notifWhatsapp", "createdAt",
] as const;

// Row returned from DB
interface UserRow {
  id: number;
  name: string | null;
  email: string;
  phone: string | null;
  addressLine: string | null;
  addressNumber: string | null;
  postalCode: string | null;
  addressCity: string | null;
  nif: string | null;
  billingName: string | null;
  billingNif: string | null;
  billingAddress: string | null;
  billingPostalCode: string | null;
  billingCity: string | null;
  avatarUrl: string | null;
  notifOrderStatus: number;
  notifWeeklyDigest: number;
  notifWhatsapp: number;
  createdAt: string;
}

/**
 * Obtém ou cria o utilizador pelo email (normalizado para lowercase).
 * Usa INSERT ... ON DUPLICATE KEY UPDATE para ser uma única query atómica
 * que nunca falha por falta de registo nem cria duplicados.
 * Requer índice UNIQUE em `email`, que `ensureUsersSchema` garante.
 */
async function getOrCreateUser(email: string, name: string | null): Promise<UserRow> {
  const normalizedEmail = email.trim().toLowerCase();
  const displayName = name ?? normalizedEmail.split("@")[0];

  return withConnection(async (conn) => {
    // Upsert: cria se não existe, actualiza lastSignedIn se já existe
    // openId = NULL explícito para schemas antigos onde era NOT NULL sem default
    await conn.execute(
      `INSERT INTO users (email, name, openId, loginMethod, role, lastSignedIn, createdAt, updatedAt)
       VALUES (?, ?, NULL, 'google', 'user', NOW(), NOW(), NOW())
       ON DUPLICATE KEY UPDATE
         name = IF(name IS NULL OR name = '', VALUES(name), name),
         lastSignedIn = NOW(),
         updatedAt = NOW()`,
      [normalizedEmail, displayName],
    );

    /*
     * AS COLUNAS À MÃO — d184, 01-12-2026. Era `SELECT *`: tudo o que a tabela
     * tivesse (hashes de palavra-passe, cortes de sessão, o que viesse a nascer
     * nela) saía para o browser e para a app. Só o que o ecrã da conta usa.
     */
    const [rows] = await conn.execute(
      `SELECT ${COLUNAS_DA_CONTA.join(", ")} FROM users WHERE email = ? AND deletedAt IS NULL LIMIT 1`,
      [normalizedEmail],
    ) as [UserRow[], unknown];

    if (!rows[0]) throw new Error(`Utilizador não encontrado após upsert: ${normalizedEmail}`);
    return rows[0];
  });
}

/**
 * OS DADOS QUE A CONTA AINDA NÃO TEM — dono, 30-10-2026. Quem já pediu pelo
 * site tem o telemóvel e a morada nos pedidos, e a conta só com o nome. O que
 * falta na conta vem do último pedido com este email; só se grava quando ele
 * carregar em «Guardar».
 */
async function completarComOUltimoPedido(user: UserRow, emailNorm: string): Promise<UserRow> {
  if (user.phone && user.addressLine) return user;
  try {
    return await withConnection(async (conn) => {
      const [rows] = (await conn.execute(
        `SELECT contactPhone, address, postalCode, city FROM simulatorOrders
         WHERE LOWER(TRIM(contactEmail)) = ? ORDER BY createdAt DESC LIMIT 1`,
        [emailNorm],
      )) as [Array<{ contactPhone: string | null; address: string | null; postalCode: string | null; city: string | null }>, unknown];
      const p = rows[0];
      if (!p) return user;
      const morada = [p.address, [p.postalCode, p.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
      return { ...user, phone: user.phone || p.contactPhone || null, addressLine: user.addressLine || morada || null };
    });
  } catch {
    return user;
  }
}

/*
 * O TRAVÃO — 28-10-2026 (d8). A conta passa a ser lida também pela app de
 * cliente, com o Bearer; um limite largo para quem a usa, apertado para quem
 * a martela.
 */
const LIMITE_DA_CONTA = 120;
const JANELA_DA_CONTA = 300;

// GET /api/users/me
export async function GET(req: NextRequest) {
  const limite = await limitarRotaPublica(req, "conta-cliente", LIMITE_DA_CONTA, JANELA_DA_CONTA);
  if (limite.erro) return limite.erro;
  const session = await sessaoDoCliente(req);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  await getSchemaReady();

  const emailNorm = session.user.email.trim().toLowerCase();

  try {
    const user = await completarComOUltimoPedido(await getOrCreateUser(emailNorm, session.user.name ?? null), emailNorm);
    return NextResponse.json({ user }, {
      headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
    });
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.error("[api/users/me] GET erro:", err);
    }
    return NextResponse.json({ error: "Erro ao carregar dados." }, { status: 500 });
  }
}

const PatchSchema = z.object({
  name:              z.string().min(1).max(160).optional(),
  phone:             z.string().max(30).optional().nullable(),
  addressLine:       z.string().max(255).optional().nullable(),
  addressNumber:     z.string().max(20).optional().nullable(),
  postalCode:        z.string().max(20).optional().nullable(),
  addressCity:       z.string().max(120).optional().nullable(),
  nif:               z.string().max(20).optional().nullable(),
  billingName:       z.string().max(160).optional().nullable(),
  billingNif:        z.string().max(20).optional().nullable(),
  billingAddress:    z.string().max(255).optional().nullable(),
  billingPostalCode: z.string().max(20).optional().nullable(),
  billingCity:       z.string().max(120).optional().nullable(),
  avatarUrl:         z.string().max(1024).optional().nullable(),
  notifOrderStatus:  z.boolean().optional(),
  notifWeeklyDigest: z.boolean().optional(),
  notifWhatsapp:     z.boolean().optional(),
});

// PATCH /api/users/me
export async function PATCH(request: NextRequest) {
  const limite = await limitarRotaPublica(request, "conta-cliente", LIMITE_DA_CONTA, JANELA_DA_CONTA);
  if (limite.erro) return limite.erro;
  const session = await sessaoDoCliente(request);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const porConta = await limitarPorConta("conta-cliente-gravar", session.user.email, 30, 300);
  if (porConta.erro) return porConta.erro;

  await getSchemaReady();

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Body inválido." }, { status: 400 });
  }

  const parsed = PatchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Dados inválidos.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const userEmail = session.user.email.trim().toLowerCase();
  const displayName = session.user?.name ?? userEmail.split("@")[0];

  // Campos string que podem ser NULL
  const strFields = [
    "name", "phone", "addressLine", "addressNumber", "postalCode", "addressCity",
    "nif", "billingName", "billingNif", "billingAddress", "billingPostalCode",
    "billingCity", "avatarUrl",
  ] as const;

  // Campos boolean (TINYINT na DB)
  const boolFields = ["notifOrderStatus", "notifWeeklyDigest", "notifWhatsapp"] as const;

  // Construir SET clauses para o ON DUPLICATE KEY UPDATE
  const updateClauses: string[] = ["updatedAt = NOW()"];
  const updateValues: ExecuteValues[] = [];

  for (const f of strFields) {
    if (f in data) {
      updateClauses.push(`${f} = ?`);
      updateValues.push(data[f] ?? null);
    }
  }
  for (const f of boolFields) {
    if (f in data) {
      updateClauses.push(`${f} = ?`);
      updateValues.push(data[f] ? 1 : 0);
    }
  }

  if (updateClauses.length === 1) {
    // Só updatedAt — nada para guardar
    return NextResponse.json({ success: true });
  }

  try {
    return await withConnection(async (conn) => {
      // Verificar unicidade do telefone antes de gravar
      if (data.phone) {
        const [phoneRows] = await conn.execute(
          "SELECT id FROM users WHERE phone = ? AND email <> ? AND deletedAt IS NULL LIMIT 1",
          [data.phone, userEmail],
        ) as [Array<{ id: number }>, unknown];
        if (phoneRows.length > 0) {
          return NextResponse.json(
            { error: "Este número de telefone já está associado a outra conta.", field: "phone" },
            { status: 409 },
          );
        }
      }

      // INSERT ... ON DUPLICATE KEY UPDATE — atómica, nunca falha por falta de registo
      // Se o utilizador não existe: cria. Se existe: actualiza os campos enviados.
      // O índice UNIQUE em email garante que ON DUPLICATE KEY dispara correctamente.
      // Excluir 'name' de strFields porque já está incluído explicitamente
      const extraStrFields = strFields.filter(f => f !== "name" && f in data);
      const extraBoolFields = boolFields.filter(f => f in data);
      
      const insertCols = ["email", "name", "openId", "loginMethod", "role", "createdAt", "updatedAt",
        ...extraStrFields,
        ...extraBoolFields,
      ];
      const insertVals: ExecuteValues[] = [
        userEmail, displayName, null, "google", "user", new Date(), new Date(),
        ...extraStrFields.map(f => data[f] ?? null),
        ...extraBoolFields.map(f => data[f] ? 1 : 0),
      ];

      console.log("[v0] PATCH: INSERT cols:", insertCols.join(", "));
      console.log("[v0] PATCH: UPDATE clauses:", updateClauses.join(", "));
      console.log("[v0] PATCH: total params:", insertVals.length + updateValues.length);

      const [result] = await conn.execute(
        `INSERT INTO users (${insertCols.join(", ")}) VALUES (${insertCols.map(() => "?").join(", ")})
         ON DUPLICATE KEY UPDATE ${updateClauses.join(", ")}`,
        [...insertVals, ...updateValues],
      ) as [{ affectedRows: number; changedRows: number }, unknown];

      // affectedRows = 1 → INSERT novo; 2 → UPDATE feito; 0 → UPDATE sem alteração (dados iguais)
      // Era `email=${userEmail}` — o email do cliente escrito nos registos a
      // cada gravação de perfil, no caminho normal, sem ninguém precisar dele.
      // Registos guardam-se, exportam-se e vêem-se por mais gente do que a
      // base de dados. O que interessa para diagnóstico é o resultado.
      console.log(`[users/me] PATCH ok — affectedRows=${result.affectedRows} changedRows=${result.changedRows}`);

      return NextResponse.json({ success: true, affectedRows: result.affectedRows });
    });
  } catch (err: unknown) {
    // ER_DUP_ENTRY no telefone pode acontecer em race condition
    if (
      err instanceof Error &&
      "code" in err &&
      (err as NodeJS.ErrnoException).code === "ER_DUP_ENTRY" &&
      err.message.includes("phone")
    ) {
      console.error("[v0] PATCH: ER_DUP_ENTRY no telefone:", err.message);
      return NextResponse.json(
        { error: "Este número de telefone já está associado a outra conta.", field: "phone" },
        { status: 409 },
      );
    }
    console.error("[v0] PATCH erro completo:", {
      name: err instanceof Error ? err.name : "unknown",
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? err.stack : undefined,
    });
    return NextResponse.json({
      error: `Erro ao guardar dados: ${err instanceof Error ? err.message : String(err)}`,
      timestamp: new Date().toISOString(),
    }, { status: 500 });
  }
}

// DELETE /api/users/me — anonimiza dados, não apaga pedidos
/**
 * Apagar a conta, a pedido do titular.
 *
 * O QUE ISTO FAZIA ANTES
 *
 * Limpava a linha em `users` e mais nada. O ecrã prometia "Os pedidos
 * existentes ficam anonimizados" e os pedidos ficavam intactos — nome,
 * telefone, email, morada completa e fotografias da casa, tudo onde estava.
 * A promessa era do ecrã; o código não a cumpria.
 *
 * E não havia guarda nenhum: dava para apagar a conta a meio de um trabalho
 * contratado, deixando o profissional a trabalhar para ninguém.
 *
 * O trabalho todo vive agora em `apagarContaDeCliente`, numa transacção.
 */
export async function DELETE(req: NextRequest) {
  const limite = await limitarRotaPublica(req, "conta-cliente-apagar", 10, 600);
  if (limite.erro) return limite.erro;
  const session = await sessaoDoCliente(req);
  if (!session?.user?.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }
  const porConta = await limitarPorConta("conta-cliente-apagar-conta", session.user.email, 10, 600);
  if (porConta.erro) return porConta.erro;

  // A palavra escrita à mão, como no botão. Sem ela, qualquer página que a
  // pessoa visite com a sessão aberta podia apagar-lhe a conta com um `fetch`.
  let corpo: Record<string, unknown> = {};
  try {
    corpo = (await req.json()) as Record<string, unknown>;
  } catch {
    /* corpo vazio — cai na verificação seguinte */
  }
  if (corpo.confirmacao !== "ELIMINAR") {
    return NextResponse.json(
      { error: "Falta a confirmação. Escreva ELIMINAR para continuar." },
      { status: 400 },
    );
  }

  const userEmail = session.user.email.trim().toLowerCase();
  try {
    const r = await apagarContaDeCliente(userEmail, session.user.name ?? userEmail);

    /*
     * As fotografias saem do Blob DEPOIS da resposta.
     *
     * São uma chamada de rede por ficheiro. Pô-las à frente de quem está a
     * fechar a conta fazia-o esperar por elas — e a conta já está apagada
     * quando esta linha corre: o que falta é arrumação, não é o pedido dele.
     */
    if (r.fotos.length > 0) {
      after(async () => {
        const apagadas = await apagarFotosDoBlob(r.fotos);
        if (apagadas < r.fotos.length) {
          console.error(
            `[api/users/me DELETE] ${r.fotos.length - apagadas} de ${r.fotos.length} fotografias não saíram do Blob`,
          );
        }
      });
    }

    /*
     * E OS EVENTOS NA AGENDA DO GOOGLE, pela mesma razão e no mesmo sítio.
     *
     * Era o buraco maior dos três, e logo no caminho do RGPD: a pessoa escreve
     * ELIMINAR, a linha do pedido é anonimizada, as fotografias saem — e o
     * evento, com o nome, o telefone, a morada, o andar e a descrição que ela
     * própria escreveu, ficava na agenda partilhada da CLYON. Nem a purga lá
     * chegava: um pedido agendado quase sempre tem negociação com valor, e a
     * guarda do dinheiro protege-o para sempre.
     *
     * O que fica por apagar fica escrito com o id — é por aí que se lá chega à
     * mão. Nunca atira: a conta já está apagada quando isto corre.
     */
    if (r.eventos.length > 0) {
      after(async () => {
        const { apagarEventoDoCalendario } = await import("@/lib/apagar-evento-do-calendario");
        for (const ev of r.eventos) {
          const fim = await apagarEventoDoCalendario(ev.eventId, ev.calendarId);
          if (!fim.apagado && !fim.naoExistia) {
            // Vai para a lista de arrumação: o cron da purga tenta outra vez
            // todas as noites até sair. Sem isto, uma avaria da Google na hora
            // exacta em que a pessoa pede o apagamento deixava os dados dela
            // na agenda para sempre.
            await guardarEventoPorApagar(
              ev.eventId,
              ev.calendarId,
              null,
              fim.erro ?? "404 — evento ou agenda",
            );
            console.error(
              `[api/users/me DELETE] o evento ${ev.eventId} ficou na agenda:`,
              fim.erro ?? "404 — evento ou agenda",
            );
          }
        }
      });
    }

    return NextResponse.json({ success: true, pedidos: r.pedidos });
  } catch (err) {
    if (err instanceof ContaComPendencias) {
      return NextResponse.json({ error: err.message, motivos: err.motivos }, { status: 409 });
    }
    console.error("[api/users/me] DELETE:", err);
    return NextResponse.json({ error: "Erro ao eliminar conta." }, { status: 500 });
  }
}
