// npm test: roda o Vitest. No Windows, um terminal aberto em "c:\..." (minúsculo, como o do
// VS Code) faz o Vitest carregar duas cópias de si mesmo ("c:" e "C:") e nenhum teste roda.
// Abrir o Vitest já com a letra maiúscula resolve. Argumentos passam direto: npm test -- renda
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url)).replace(/^[a-z]:/, (letra) => letra.toUpperCase());
const vitest = join(raiz, "node_modules", "vitest", "vitest.mjs");
const { status } = spawnSync(process.execPath, [vitest, "run", ...process.argv.slice(2)], { cwd: raiz, stdio: "inherit" });
process.exit(status ?? 1);
