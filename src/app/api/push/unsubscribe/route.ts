import { NextRequest, NextResponse } from "next/server";
import { sessaoDoCliente } from "@/lib/cliente-auth";
import { verificarSessaoDoProfissional, tokenDoProfissional } from "@/lib/profissional-auth";
import { perfilDoProfissional } from "@/lib/db";

/**
 * DE QUEM É ESTE BROWSER — do cliente ou do profissional?
 *
 * As duas rotas de push só conheciam a sessão do NextAuth, que é a do cliente.
 * O profissional tem sessão própria, por cookie, e por isso não conseguia
 * activar avisos nenhuns — o que deixava de fora exactamente a pessoa a quem os
 * avisos mais valem: numa plataforma onde cinco respondem ao mesmo pedido, quem
 * é avisado primeiro ganha o trabalho.
 *
 * A tabela `pushSubscriptions` guarda por email, e o profissional também tem
 * email. Não foi preciso tabela nova — foi preciso deixá-lo entrar.
 */
async function emailDeQuemPede(req: NextRequest): Promise<string | null> {
  const doCliente = await sessaoDoCliente(req);
  if (doCliente?.user?.email) return doCliente.user.email;

  /*
   * Aqui basta a assinatura, e é a única rota do profissional onde basta.
   * Cancelar avisos só apaga: uma conta entretanto suspensa tem de continuar
   * a poder dizer «não me mandem mais nada» a partir do telemóvel dela.
   */
  const sessaoDoPro = await verificarSessaoDoProfissional(tokenDoProfissional(req));
  if (!sessaoDoPro) return null;
  const perfil = await perfilDoProfissional(sessaoDoPro.providerId);
  return typeof perfil?.email === "string" && perfil.email ? perfil.email : null;
}
import { deletePushSubscription, getPushSubscriptionsByEmail } from "@/lib/db";

export const runtime = "nodejs";

// POST /api/push/unsubscribe — remove a subscrição Web Push (por endpoint).
export async function POST(req: NextRequest) {
  const email = await emailDeQuemPede(req);
  if (!email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const endpoint = body?.endpoint;
  if (!endpoint) return NextResponse.json({ error: "Endpoint em falta." }, { status: 400 });

  try {
    /*
     * SÓ A DO PRÓPRIO — d184, 01-12-2026. Apagava-se pelo endpoint, viesse de
     * quem viesse: qualquer sessão desligava os avisos de outra pessoa. Como
     * em `cliente/dispositivo`, só se apaga se o endpoint for desta conta (a
     * resposta é a mesma nos dois casos).
     */
    const meus = await getPushSubscriptionsByEmail(email);
    if (meus.some((s) => s.endpoint === endpoint)) await deletePushSubscription(endpoint);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/push/unsubscribe]", err);
    return NextResponse.json({ error: "Erro ao remover subscrição." }, { status: 500 });
  }
}
