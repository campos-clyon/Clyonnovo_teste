// Guardas rápidas antes de enviar: «pnpm teste:guardas» (corepack pnpm teste:guardas).
// 1) as duas guardas de testes (relógio e dados de clientes no código);
// 2) tsc --noEmit, que apanha ecrãs do admin partidos (tipos, imports, props).
import { spawnSync } from "node:child_process";

const passos = [
  ["vitest", ["run", "src/lib/relogio-dos-testes.test.ts", "src/lib/sem-dados-de-clientes-no-codigo.test.ts"]],
  ["tsc", ["--noEmit"]],
];
for (const [bin, args] of passos) {
  const r = spawnSync("corepack", ["pnpm", "exec", bin, ...args], { stdio: "inherit", shell: true });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
