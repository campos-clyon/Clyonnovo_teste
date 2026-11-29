import { pedir } from "./api";
import { CHAVES, leituras } from "./leituras";

/**
 * A CONTA DO CLIENTE E A CARTEIRA — d153 (29-11-2026).
 *
 * As mesmas rotas de sempre (`GET /api/users/me` e `/api/cliente/carteira`),
 * agora pela camada das leituras (`leituras.ts`): o Perfil abre com as da
 * última vez e actualiza-se por trás, e depois de gravar relê-se a conta e
 * todos os ecrãs que a mostram (o Perfil, o nome e o telefone do novo pedido)
 * mudam no mesmo instante.
 */

export type Conta = {
  name: string | null;
  phone: string | null;
  addressLine: string | null;
  nif: string | null;
  billingName?: string | null;
  billingNif?: string | null;
  billingAddress?: string | null;
  billingPostalCode?: string | null;
  billingCity?: string | null;
  notifOrderStatus?: number | boolean;
  notifWeeklyDigest?: number | boolean;
};

export type Carteira = { linhas?: Array<{ rotulo: string; texto: string }>; rotuloDoTotal?: string; total?: string } | null;

const SEM_DADOS: Conta = { name: null, phone: null, addressLine: null, nif: null };

export async function lerContaDoSite(): Promise<Conta> {
  const r = await pedir<{ user?: Conta }>("/api/users/me");
  return r.user ?? SEM_DADOS;
}

/** A carteira (S22): só conta quando a rota responde com alguma coisa. */
export async function lerCarteiraDoSite(): Promise<Carteira> {
  const c = await pedir<Carteira>("/api/cliente/carteira");
  return c && (c.linhas?.length || c.total) ? c : null;
}

export const lerConta = () => leituras.ler(CHAVES.conta, lerContaDoSite);
export const lerCarteira = () => leituras.ler(CHAVES.carteira, lerCarteiraDoSite);

/** Ao abrir a app com sessão, ainda com o logotipo no ecrã: a conta e a carteira começam a vir. */
export function lerAContaAoArrancar(): void {
  void lerConta().catch(() => {});
  void lerCarteira().catch(() => {});
}

/** Os campos do formulário do Perfil, a partir da conta. */
export function camposDaConta(u: Conta | null): Record<string, string> {
  if (!u) return {};
  return {
    name: u.name ?? "",
    phone: u.phone ?? "",
    addressLine: u.addressLine ?? "",
    billingName: u.billingName ?? "",
    billingNif: u.billingNif ?? u.nif ?? "",
    billingAddress: u.billingAddress ?? "",
    billingPostalCode: u.billingPostalCode ?? "",
    billingCity: u.billingCity ?? "",
  };
}
