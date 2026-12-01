import { NextRequest, NextResponse } from "next/server";
import { upsertWandersonAdmin, ensureColaboradoresSchema, ensureSimulatorSettingsTable, resetSimulatorTableEnsuredFlag, ensureGalleryMediaTable, ensureSimulatorOrdersTable } from "@/lib/db";

export const runtime = "nodejs";

/**
 * POST /api/admin/setup
 *
 * Rota protegida por ADMIN_SETUP_SECRET.
 * Executa migração completa de schema da BD:
 * - Garante colunas na tabela colaboradores
 * - Configura assistentes, motoristas, admins com valores corretos
 * - Garante WANDERSON com isAdmin=1
 *
 * Uso:
 *   curl -X POST https://<dominio>/api/admin/setup \
 *     -H "x-admin-setup-secret: <ADMIN_SETUP_SECRET>"
 */
export async function POST(req: NextRequest) {
  const secret = process.env.ADMIN_SETUP_SECRET;

  // Se a variável não estiver definida, a rota está desactivada
  if (!secret || secret.trim() === "") {
    return NextResponse.json(
      { error: "Setup não configurado. Defina ADMIN_SETUP_SECRET nas variáveis de ambiente." },
      { status: 503 }
    );
  }

  // Comparação em tempo constante: `!==` sai no primeiro carácter diferente,
  // e o tempo de resposta passa a dizer quantos caracteres estavam certos.
  // Pela rede o sinal é fraco, mas esta rota corre migrações de schema e não
  // custa nada fechá-la bem.
  const provided = req.headers.get("x-admin-setup-secret") ?? "";
  const { timingSafeEqual } = await import("crypto");
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {

    // 1. Garantir schema de colaboradores (adiciona colunas em falta)
    await ensureColaboradoresSchema();

    // 2. Garantir tabelas auxiliares (incluindo colunas novas de simulatorOrders)
    await ensureSimulatorOrdersTable();

    // Forçar re-seed dos defaults mesmo que a tabela já exista, para propagar
    // alterações de valor (ex: custo_km 0.33→0.50, overhead 15.30→17.00)
    resetSimulatorTableEnsuredFlag();
    await ensureSimulatorSettingsTable();

    await ensureGalleryMediaTable();

    // 3. Garantir que WANDERSON existe e tem isAdmin=1
    //
    // Aqui havia três UPDATEs a afinar paymentModel, horas e recepção de
    // pedidos por função — assistente, motorista/ajudante, admin. As funções
    // acabaram; só o administrador entra.
    const admin = await upsertWandersonAdmin();

    return NextResponse.json({
      ok: true,
      message: "Setup de admin concluído com sucesso.",
      timestamp: new Date().toISOString(),
      migrations: [
        "Schema colaboradores",
        "Tabela simulatorOrders (postalCode, city, parkingDistance, priority, ...)",
        "Tabela simulatorSettings (defaults atualizados: custo_km=0.50, overhead=17.00)",
        "Tabela galleryMedia",
        "Admin WANDERSON",
      ],
      admin: {
        nome: admin.nome,
        isAdmin: admin.isAdmin === 1,
      },
    });
  } catch (err) {
    console.error("[setup] Erro:", err);
    return NextResponse.json(
      // d184: o pormenor do erro fica no registo, nunca na resposta.
      { error: "Erro interno ao executar setup." },
      { status: 500 }
    );
  }
}

// Bloquear todos os outros métodos
export async function GET() {
  return NextResponse.json({ error: "Método não permitido. Use POST." }, { status: 405 });
}
