/**
 * AS CANDIDATURAS REPETIDAS — d206 (03-12-2026).
 *
 * A mesma empresa candidatou-se duas vezes, com emails diferentes. O site só
 * junta as candidaturas pelo email (`guardarCandidatura`), e as duas ficaram
 * na lista, iguais à vista. Aqui assinala-se, no cartão de cada uma, a outra
 * que tem o mesmo telefone ou o mesmo nome de empresa — «Possível duplicado
 * de …». Não junta nem apaga nada: quem decide é a equipa, com «Excluir».
 *
 * Puro (sem base) — corre no ecrã do backoffice.
 */

export type CandidaturaParaComparar = { id: number; nome: string; telefone: string | null };

export type PossivelDuplicado = { id: number; nome: string; porque: "telefone" | "nome" };

/** Os últimos 9 algarismos (o número português sem o +351); null se forem menos. */
export function chaveDoTelefone(telefone: string | null | undefined): string | null {
  const digitos = String(telefone ?? "").replace(/\D/g, "");
  return digitos.length >= 9 ? digitos.slice(-9) : null;
}

const FORMAS_DA_EMPRESA = new Set(["lda", "unipessoal", "sa", "s", "a", "limitada", "sociedade", "e", "de", "da", "do"]);

/** O nome sem acentos, maiúsculas, pontuação nem «Lda»/«Unipessoal»; null se ficar curto demais. */
export function chaveDoNome(nome: string | null | undefined): string | null {
  const palavras = String(nome ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .filter((p) => p && !FORMAS_DA_EMPRESA.has(p));
  const chave = palavras.join(" ");
  return chave.length >= 4 ? chave : null;
}

/** Para cada candidatura, as outras da lista com o mesmo telefone ou o mesmo nome. */
export function possiveisDuplicados(
  lista: ReadonlyArray<CandidaturaParaComparar>,
): Map<number, PossivelDuplicado[]> {
  const mapa = new Map<number, PossivelDuplicado[]>();
  for (const a of lista) {
    const telA = chaveDoTelefone(a.telefone);
    const nomeA = chaveDoNome(a.nome);
    const iguais: PossivelDuplicado[] = [];
    for (const b of lista) {
      if (b.id === a.id) continue;
      if (telA && telA === chaveDoTelefone(b.telefone)) iguais.push({ id: b.id, nome: b.nome, porque: "telefone" });
      else if (nomeA && nomeA === chaveDoNome(b.nome)) iguais.push({ id: b.id, nome: b.nome, porque: "nome" });
    }
    if (iguais.length > 0) mapa.set(a.id, iguais);
  }
  return mapa;
}

/** A frase do aviso no cartão. */
export function fraseDoDuplicado(d: PossivelDuplicado): string {
  return `Possível duplicado de ${d.nome} (n.º ${d.id}) — ${d.porque === "telefone" ? "o mesmo telefone" : "o mesmo nome"}`;
}
