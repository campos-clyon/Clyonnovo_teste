import { NextRequest, NextResponse } from "next/server";
import { tokenDoProfissional } from "@/lib/profissional-auth";
import { sessaoActivaDoProfissional } from "@/lib/sessao-activa-do-profissional";
import { gmailDoTesteDe } from "@/lib/app-pro-no-telemovel";
import { limitarPorConta } from "@/lib/limite-rota-publica";
import { enviarEmailDoSeguimento } from "@/lib/seguimento-da-app-envio";
import { ASSUNTO_DO_EMAIL_DOS_PASSOS, textoDoEmailDosPassos } from "@/lib/passos-da-app-pro";

export const runtime = "nodejs";

/**
 * «ENVIAR ESTES PASSOS PARA O MEU EMAIL» — d156 (29-11-2026).
 *
 * Na /app-pro/passo-a-passo, o parceiro carrega e recebe os mesmos passos no
 * email da SUA conta: o endereço vem da sessão, nunca do corpo — senão a rota
 * servia para mandar emails da CLYON a quem se quisesse. Três por hora, por
 * conta, chegam para quem não encontra o primeiro.
 */
export async function POST(req: NextRequest) {
  const sessao = await sessaoActivaDoProfissional(tokenDoProfissional(req));
  if (!sessao) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });

  const limite = await limitarPorConta("passos-da-app-pro", String(sessao.providerId), 3, 60 * 60);
  if (limite.erro) return limite.erro;

  try {
    const conta = await gmailDoTesteDe(sessao.providerId);
    const para = conta?.emailDaConta ?? null;
    if (!para) return NextResponse.json({ error: "A sua conta não tem email. Peça-nos ajuda pelo WhatsApp." }, { status: 409 });
    const ok = await enviarEmailDoSeguimento({ para, assunto: ASSUNTO_DO_EMAIL_DOS_PASSOS, texto: textoDoEmailDosPassos() });
    if (!ok) return NextResponse.json({ error: "Não conseguimos enviar agora. Tente daqui a pouco." }, { status: 502 });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[profissionais/passos-da-app]", err);
    return NextResponse.json({ error: "Não conseguimos enviar agora. Tente daqui a pouco." }, { status: 500 });
  }
}
