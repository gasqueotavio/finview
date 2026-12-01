// Gera src/shared/db/database.ts a partir do banco (Supabase CLI) sem risco de apagá-lo.
// O antigo `supabase gen types ... > database.ts` zerava o arquivo antes de o comando rodar:
// se o CLI falhasse (ex.: 403), o projeto ficava sem tipos. Aqui o resultado fica na memória,
// é conferido e só então substitui o arquivo, de uma vez.
import { spawnSync } from "node:child_process";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const PROJETO = "cbxaidbknldmlzsyfkok";
const DESTINO = fileURLToPath(new URL("../src/shared/db/database.ts", import.meta.url));

const resultado = spawnSync("npx", ["supabase", "gen", "types", "typescript", "--project-id", PROJETO, "--schema", "public"], {
  encoding: "utf8",
  shell: process.platform === "win32",
  maxBuffer: 20 * 1024 * 1024,
});

const saida = resultado.stdout ?? "";
if (resultado.status !== 0 || !saida.includes("export type Database")) {
  console.error(resultado.stderr || resultado.error?.message || "O Supabase CLI não devolveu os tipos.");
  console.error(`\n${DESTINO} não foi alterado.`);
  process.exit(1);
}

const atual = (() => {
  try {
    return readFileSync(DESTINO, "utf8");
  } catch {
    return "";
  }
})();
if (atual.replace(/\r\n/g, "\n") === saida.replace(/\r\n/g, "\n")) {
  console.log("Tipos já estavam atualizados.");
  process.exit(0);
}

// Grava ao lado e renomeia: quem estiver lendo nunca vê o arquivo pela metade.
const temporario = `${DESTINO}.novo`;
writeFileSync(temporario, saida);
renameSync(temporario, DESTINO);
console.log(`Tipos atualizados em ${DESTINO}.`);
