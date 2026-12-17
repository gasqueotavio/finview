import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Fronteiras do monolito modular (ver "Arquitetura" no README).
// De fora de um módulo só se importa a API pública dele:
//   @/modules/<m>         tipos e funções puras (seguro no navegador)
//   @/modules/<m>/server  consultas ao banco (server-only)
//   @/modules/<m>/acoes   server actions
//   @/modules/<m>/ui/<c>  componentes
// Dentro do módulo, imports relativos.
const internoDeOutroModulo = {
  regex: "^@/modules/[^/]+/(?!(server|acoes)$|ui/[^/]+$)",
  message: "Importe pela API pública do módulo (@/modules/<m>, /server, /acoes ou /ui/<componente>).",
};
const rotas = { regex: "^@/app/", message: "Módulos e shared não dependem de rotas (src/app)." };
const modulos = { regex: "^@/modules/", message: "src/shared não pode depender de módulos de negócio." };
const saiDoModulo = (regex) => ({ regex, message: "Não saia do módulo com import relativo: use @/modules/<m>." });

const restringir = (...patterns) => ({ "no-restricted-imports": ["error", { patterns }] });

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  { files: ["src/**/*.{ts,tsx}"], rules: restringir(internoDeOutroModulo) },
  { files: ["src/modules/*/*.{ts,tsx}"], rules: restringir(internoDeOutroModulo, rotas, saiDoModulo("^\\.\\./")) },
  { files: ["src/modules/*/ui/*.{ts,tsx}"], rules: restringir(internoDeOutroModulo, rotas, saiDoModulo("^\\.\\./\\.\\./")) },
  { files: ["src/shared/**/*.{ts,tsx}"], rules: restringir(rotas, modulos) },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Skills de terceiros (qa-skills); não são código do app.
    ".claude/**",
    // Painel de administração: app separado, com as próprias dependências e checagens.
    "admin/**",
  ]),
]);

export default eslintConfig;
