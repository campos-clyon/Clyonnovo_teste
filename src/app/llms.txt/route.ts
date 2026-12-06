import { precoPublicoDasMudancas } from "@/lib/ler-preco-publico-das-mudancas";
import { textoDoLlmsTxt } from "@/lib/llms-txt";

/*
 * O /llms.txt — d243 (06-12-2026). O texto está em `src/lib/llms-txt.ts`;
 * aqui só se serve, com o preço das mudanças da lista de hoje (cache de 1 h,
 * como as páginas das mudanças).
 */
export const revalidate = 3600;

export async function GET() {
  const texto = textoDoLlmsTxt(await precoPublicoDasMudancas(), new Date());
  return new Response(texto, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
