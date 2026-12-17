import "server-only";
import { exigirAdmin } from "./acesso";

/** Chama uma função admin_* do banco; falha vira erro da página (error.tsx). */
export async function consultar<T>(funcao: string, parametros: Record<string, unknown> = {}): Promise<T> {
  const { supabase } = await exigirAdmin();
  const { data, error } = await supabase.rpc(funcao, parametros);
  if (error) {
    console.error(`${funcao} falhou`, error.message);
    throw new Error(`${funcao} falhou`);
  }
  return data as T;
}
