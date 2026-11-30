import type { Metadata } from "next";
import { redirect } from "next/navigation";

/**
 * A ANTIGA PÁGINA «SABER MAIS» DO AVISO DE 15-11 — d162 (CEO e dono, 30-11-2026).
 *
 * O modelo de 15-11 já não é novidade: a faixa do painel saiu e esta página
 * deixou de mostrar o aviso. Quem ainda chega por uma ligação antiga (email ou
 * WhatsApp do aviso) vai para o painel.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function NovoModeloPage() {
  redirect("/profissionais/painel");
}
