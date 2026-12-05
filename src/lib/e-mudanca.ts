/**
 * É UMA MUDANÇA? — puro, para os ecrãs do backoffice (d228, 05-12-2026).
 *
 * Vivia em `calendar-helpers.ts`, que chama o modelo de IA no servidor
 * (`modelo-da-ia.ts`). Os componentes de cliente só precisam disto: importá-lo
 * de lá arrastava o modelo (e o resto do servidor) para o navegador e partia
 * a compilação. `calendar-helpers.ts` continua a exportá-lo.
 */
export function isMudancaType(serviceType?: string | null): boolean {
  if (!serviceType) return false;
  const v = serviceType.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  return v === "mudanca" || v === "moving";
}
