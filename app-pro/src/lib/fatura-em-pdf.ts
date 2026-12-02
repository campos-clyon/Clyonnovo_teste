/**
 * A FATURA EM PDF — d43 (02-12-2026). A rota `POST /api/profissionais/trabalho/fatura`
 * já aceita PDF (`tipoDaFaturaAceite`, até 6 MB); a app só mandava fotografias.
 * Agora também deixa escolher o PDF que o programa de faturação gerou.
 *
 * O servidor corre no Vercel, que não aceita pedidos acima dos 4,5 MB: a app
 * recusa já um PDF maior que 4 MB, em vez de o deixar falhar no envio.
 *
 * Puro (sem módulos nativos): corre nos testes do site.
 */

export const MAXIMO_DO_PDF_EM_BYTES = 4 * 1024 * 1024;

export const PDF_DEMASIADO_GRANDE = "Esse PDF tem mais de 4 MB. Envie um mais pequeno, ou fotografe a fatura.";
export const NAO_E_PDF = "Escolha um ficheiro PDF.";

export type PdfEscolhido = { uri: string; name?: string | null; mimeType?: string | null; size?: number | null };

export function ficheiroDoPdf(a: PdfEscolhido): { ficheiro: { uri: string; nome: string; tipo: string } } | { erro: string } {
  const nome = (a.name ?? "").trim();
  const tipo = (a.mimeType ?? "").toLowerCase();
  const ePdf = tipo === "application/pdf" || (tipo === "" && /\.pdf$/i.test(nome));
  if (!ePdf) return { erro: NAO_E_PDF };
  if (typeof a.size === "number" && a.size > MAXIMO_DO_PDF_EM_BYTES) return { erro: PDF_DEMASIADO_GRANDE };
  const seguro = nome.replace(/[^\w.\- ]+/g, "_") || `fatura-${Date.now()}.pdf`;
  return { ficheiro: { uri: a.uri, nome: /\.pdf$/i.test(seguro) ? seguro : `${seguro}.pdf`, tipo: "application/pdf" } };
}
