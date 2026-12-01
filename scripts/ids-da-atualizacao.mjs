#!/usr/bin/env node
/**
 * OS IDS DE UM EAS UPDATE — d185, 01-12-2026.
 *
 *   eas update … --json | node scripts/ids-da-atualizacao.mjs
 *
 * Lê a resposta do `eas update --json` (uma lista de atualizações, uma por
 * plataforma; o eas-cli pode escrever outras linhas antes dela) e escreve os
 * ids, separados por espaços, para irem para «updates» da nota em
 * src/lib/notas-das-apps.json. Sai 1 sem nenhum id. Sem dependências: a Action
 * da app de cliente corre-o tal como o scripts/nota-da-app.mjs.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Os ids de atualização na saída do `eas update --json` (lista vazia se não os houver). */
export function idsDaAtualizacao(saida) {
  const texto = typeof saida === "string" ? saida : "";
  const inicio = texto.indexOf("[");
  if (inicio < 0) return [];
  let lista;
  try {
    lista = JSON.parse(texto.slice(inicio));
  } catch {
    return [];
  }
  if (!Array.isArray(lista)) return [];
  return lista.map((u) => (u && typeof u.id === "string" ? u.id.toLowerCase() : "")).filter((id) => UUID.test(id));
}

if (/ids-da-atualizacao\.mjs$/.test(process.argv[1] ?? "")) {
  let s = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (d) => (s += d));
  process.stdin.on("end", () => {
    const ids = idsDaAtualizacao(s);
    if (!ids.length) process.exit(1);
    process.stdout.write(ids.join(" ") + "\n");
  });
}
