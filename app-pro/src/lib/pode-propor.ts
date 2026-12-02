/**
 * O PEDIDO QUE ESTE PARCEIRO AINDA NÃO PODE ACEITAR NEM PROPOR — d41 (02-12-2026).
 *
 * O servidor (`GET /api/profissionais/meus-pedidos`) põe em cada trabalho o
 * campo `podePropor` (`PodeProporDoTrabalho`, src/lib/pronto-para-receber.ts).
 * Com `pode: false`, o ecrã do pedido diz o motivo no topo, desliga «Aceitar»
 * e «Enviar proposta» e mostra o botão-atalho, ANTES de o parceiro escrever o
 * preço. A regra é só do servidor (que também recusa a acção com 403): aqui
 * não se decide nada, só se lê. Sem o campo (um site antigo), não se impede nada.
 *
 * Puro: corre nos testes do site.
 */
import type { PodeProporDoTrabalho } from "../../../src/lib/pronto-para-receber";

export type BloqueioDoPedido = {
  motivo: string;
  atalho: { rotulo: string; destino: "/conta/faturacao" | "/conta/banco" } | null;
};

const MOTIVO_SEM_FRASE = "Faltam dados para poder aceitar pedidos e enviar propostas. Complete-os no perfil.";

export function bloqueioDoPedido(t: { podePropor?: PodeProporDoTrabalho | null }): BloqueioDoPedido | null {
  const p = t.podePropor;
  if (!p || p.pode !== false) return null;
  const a = p.atalho;
  return {
    motivo: p.motivo && p.motivo.trim() ? p.motivo : MOTIVO_SEM_FRASE,
    atalho: a && a.app ? { rotulo: a.rotulo, destino: a.app } : null,
  };
}
