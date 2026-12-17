import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

// Postgres em memória com todas as migrations do projeto, para testar regras do banco
// (RLS, funções, limites) sem tocar no Supabase de verdade.

const PASTA = fileURLToPath(new URL("../supabase/migrations/", import.meta.url));

export const USUARIO_1 = "11111111-1111-1111-1111-111111111111";
export const USUARIO_2 = "22222222-2222-2222-2222-222222222222";

/**
 * `antesDe`: para antes da migration cujo nome começa assim (ex.: "20261217000024"), para
 * montar dados "de antes" e depois chamar `aplicarRestantes()`.
 */
export async function criarBanco({ antesDe }: { antesDe?: string } = {}) {
  const db = new PGlite();
  // O mínimo do ambiente do Supabase que as migrations usam: papéis, auth.users, auth.sessions,
  // auth.mfa_factors, auth.uid() e auth.jwt().
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (
      id uuid primary key,
      email text,
      created_at timestamptz not null default now(),
      last_sign_in_at timestamptz,
      email_confirmed_at timestamptz,
      banned_until timestamptz,
      raw_app_meta_data jsonb not null default '{}'
    );
    create table auth.sessions (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users (id) on delete cascade,
      not_after timestamptz
    );
    create table auth.mfa_factors (
      id uuid primary key default gen_random_uuid(),
      user_id uuid not null references auth.users (id) on delete cascade,
      status text not null
    );
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable
      as $$ select nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    grant usage on schema public, auth to authenticated, anon, service_role;
    grant execute on function auth.uid(), auth.jwt() to authenticated, anon, service_role;
    alter default privileges in schema public grant all on tables to authenticated, anon, service_role;
    insert into auth.users (id, email) values ('${USUARIO_1}', 'um@exemplo.com'), ('${USUARIO_2}', 'dois@exemplo.com');
  `);
  // pg_cron e o schema storage do Supabase não existem no PGlite.
  const arquivos = readdirSync(PASTA)
    .filter((f) => f.endsWith(".sql") && !f.includes("cron") && !f.includes("storage"))
    .sort();
  const corte = antesDe ? arquivos.findIndex((f) => f.startsWith(antesDe)) : -1;
  const agora = corte === -1 ? arquivos : arquivos.slice(0, corte);
  const depois = corte === -1 ? [] : arquivos.slice(corte);
  for (const arquivo of agora) await db.exec(readFileSync(PASTA + arquivo, "utf8"));

  /** Aplica as migrations que ficaram para depois de `antesDe`. */
  async function aplicarRestantes() {
    for (const arquivo of depois.splice(0)) await db.exec(readFileSync(PASTA + arquivo, "utf8"));
  }

  /**
   * Executa como um papel do Supabase (authenticated, anon, service_role) e, opcionalmente, um
   * usuário logado. `amr`: como e quando ele entrou (padrão: com senha, agora mesmo).
   * `aal`: "aal2" se também digitou o código da verificação em duas etapas.
   */
  async function como<T = Record<string, unknown>>(
    papel: string,
    userId: string | null,
    sql: string,
    params: unknown[] = [],
    { amr = [{ method: "password", timestamp: Math.floor(Date.now() / 1000) }], aal = "aal1" }: { amr?: unknown; aal?: "aal1" | "aal2" } = {},
  ) {
    await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claims', $2, false)", [
      userId ?? "",
      userId ? JSON.stringify({ sub: userId, amr, aal }) : "",
    ]);
    await db.exec(`set role ${papel};`);
    try {
      return (await db.query<T>(sql, params)).rows;
    } finally {
      await db.exec("reset role;");
    }
  }

  return { db, como, aplicarRestantes };
}
