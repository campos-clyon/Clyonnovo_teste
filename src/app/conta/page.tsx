import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/auth";
import ContaCliente from "./ContaCliente";
import SessaoTerminou from "./SessaoTerminou";
import { loadContaData } from "@/lib/conta-server";
import { sessaoDoSiteAindaVale } from "@/lib/cliente-auth";

export const metadata: Metadata = {
  title: "A minha conta",
  description: "Os seus pedidos e o histórico de serviços CLYON.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ContaPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email) redirect("/entrar");

  /*
   * UMA SESSÃO CORTADA NÃO ABRE A CONTA — d184, 01-12-2026. Depois de «Sair
   * de todos» ou da troca da palavra-passe, um cookie de antes do corte já não
   * vale (`sessaoDoSiteAindaVale`). Se a base falhar aqui, segue: as rotas da
   * conta voltam a verificar e recusam.
   */
  let cortada = false;
  try {
    cortada = !(await sessaoDoSiteAindaVale(
      session.user.email.trim().toLowerCase(),
      (session as { entrouEm?: unknown }).entrouEm,
    ));
  } catch {
    cortada = false;
  }
  if (cortada) return <SessaoTerminou />;

  // Pre-carregar em SSR — evita o estado vazio de ~7s no cliente
  let initial: Awaited<ReturnType<typeof loadContaData>> | null = null;
  try {
    initial = await loadContaData(session.user.email);
  } catch {
    initial = null; // se falhar, o cliente faz fetch como fallback
  }

  /*
   * UMA CONTA APAGADA NÃO RENASCE — 28-10-2026 (d10). O cookie do site
   * sobrevive à conta; /conta já não a cria de novo (`loadContaData` só lê) e
   * diz que a sessão terminou. Sem redireccionar para /entrar: com o cookie lá,
   * /entrar mandava de volta para aqui.
   */
  if (initial?.contaApagada) return <SessaoTerminou />;

  return (
    <ContaCliente
      nome={session.user.name ?? ""}
      email={session.user.email ?? ""}
      avatar={session.user.image ?? null}
      initialUser={(initial?.user as any) ?? null}
      initialOrders={(initial?.orders as any) ?? []}
      initialSummary={(initial?.summary as any) ?? null}
    />
  );
}
