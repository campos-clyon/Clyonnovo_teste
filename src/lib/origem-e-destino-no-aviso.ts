/**
 * DE ONDE PARA ONDE — d190 (02-12-2026). PURO, sem imports: a app Pro e os
 * avisos do servidor leem-no igual.
 *
 * O parceiro do #717 perguntou pelo WhatsApp para onde ia a mudança: o pedido
 * tinha o destino gravado (a localidade e os km do percurso), os ecrãs
 * mostravam-no, e as MENSAGENS que o convidam — WhatsApp, push, email e as
 * perguntas da Vitória — levavam só a localidade de origem. Uma mudança tem
 * duas pontas, e sem a segunda ele não sabe se lhe serve.
 *
 * Numa mudança com destino:  «Alfragide → Almada · 14 km de percurso · a 7 km de si»
 * Noutros serviços (ou sem destino), como sempre:  «Sintra · a 7 km de si»
 *
 * ANTES DA CONTRATAÇÃO, SÓ A LOCALIDADE. Nunca a morada de destino, nunca o
 * código postal completo (a mesma regra de `vistaDoProfissional`): quem chama
 * passa a localidade, e mesmo assim tira-se aqui um código postal colado.
 */

/** «2800-123 Almada» → «Almada». Vazia, null. */
export function localidadeSemCodigoPostal(l: string | null | undefined): string | null {
  const limpa = String(l ?? "")
    .replace(/\b\d{4}-\d{3}\b/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,·-]+|[\s,·-]+$/g, "")
    .trim();
  return limpa || null;
}

/** «a 7 km de si» — ou nada sem medida. */
export function kmDeSi(km: number | null | undefined): string | null {
  if (typeof km !== "number" || !Number.isFinite(km) || km < 0) return null;
  return `a ${Math.round(km)} km de si`;
}

/** «14 km de percurso» — o caminho da origem ao destino, arredondado. Nada sem medida. */
export function kmDePercurso(km: number | string | null | undefined): string | null {
  const n = typeof km === "string" ? Number(km.replace(",", ".")) : km;
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return null;
  return `${Math.max(1, Math.round(n))} km de percurso`;
}

/** É uma mudança? (o identificador da base, «mudanca», ou o nome, «Mudança»). */
export function eMudancaNoAviso(servico: string | null | undefined): boolean {
  return /^mudan/i.test(String(servico ?? "").trim());
}

/** «Alfragide → Almada» numa mudança com destino; só a origem noutro caso. Nada sem nenhuma. */
export function origemEDestinoEmPalavras(p: {
  servico: string | null | undefined;
  localidade: string | null | undefined;
  localidadeDestino?: string | null;
}): string | null {
  const origem = localidadeSemCodigoPostal(p.localidade);
  const destino = eMudancaNoAviso(p.servico) ? localidadeSemCodigoPostal(p.localidadeDestino) : null;
  if (origem && destino) return `${origem} → ${destino}`;
  if (destino) return `→ ${destino}`;
  return origem;
}

/**
 * A LINHA «ONDE» DE TODOS OS CONVITES AO PARCEIRO (sem o 📍, que é do WhatsApp):
 * origem (→ destino · N km de percurso, numa mudança) · a X km de si.
 */
export function origemEDestinoParaOAviso(p: {
  servico: string | null | undefined;
  localidade: string | null | undefined;
  localidadeDestino?: string | null;
  percursoKm?: number | string | null;
  distanciaKm?: number | null;
}): string | null {
  const mudanca = eMudancaNoAviso(p.servico);
  return (
    [origemEDestinoEmPalavras(p), mudanca ? kmDePercurso(p.percursoKm) : null, kmDeSi(p.distanciaKm)]
      .filter(Boolean)
      .join(" · ") || null
  );
}

/**
 * O DESTINO GUARDADO NO PEDIDO (`rawOrderJson`): a localidade e os km do
 * percurso — e mais nada. A morada de destino (`formattedAddress`) e o código
 * postal NÃO saem daqui: esta é a porta por onde o destino entra nos avisos.
 */
export function destinoDoPedidoParaOAviso(
  serviceType: string | null | undefined,
  rawOrderJson: string | Record<string, unknown> | null | undefined,
): { localidadeDestino: string | null; percursoKm: number | null } {
  const nada = { localidadeDestino: null, percursoKm: null };
  if (!eMudancaNoAviso(serviceType) || rawOrderJson == null) return nada;
  let cru: Record<string, unknown> | null = null;
  if (typeof rawOrderJson === "string") {
    try {
      const v = JSON.parse(rawOrderJson);
      cru = v && typeof v === "object" ? (v as Record<string, unknown>) : null;
    } catch {
      cru = null;
    }
  } else cru = rawOrderJson;
  if (!cru) return nada;
  const d = cru.destinationAddress as { city?: unknown } | undefined;
  const m = cru.movingDistance as { distanceKm?: unknown } | undefined;
  const cidade = typeof d?.city === "string" && d.city !== "null" ? localidadeSemCodigoPostal(d.city) : null;
  const km = m?.distanceKm == null ? NaN : Number(m.distanceKm);
  return {
    localidadeDestino: cidade,
    percursoKm: Number.isFinite(km) && km > 0 ? Math.round(km * 10) / 10 : null,
  };
}
