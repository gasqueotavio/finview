"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/acesso";
import type { Conta } from "@/lib/tipos";

export type EstadoAcao = { mensagem?: string };

// Cada ação é uma função do banco que confere o administrador e grava a auditoria.
const FUNCOES = {
  desligar_duas_etapas: "admin_desligar_duas_etapas",
  encerrar_sessoes: "admin_encerrar_sessoes",
  bloquear: "admin_bloquear",
  desbloquear: "admin_desbloquear",
  excluir_conta: "admin_excluir_conta",
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const texto = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

export async function executarAcao(_anterior: EstadoAcao, formData: FormData): Promise<EstadoAcao> {
  const { supabase } = await exigirAdmin();
  const acao = texto(formData.get("acao")) as keyof typeof FUNCOES;
  const id = texto(formData.get("id"));
  const motivo = texto(formData.get("motivo"));
  if (!(acao in FUNCOES) || !UUID.test(id)) return { mensagem: "Pedido inválido. Recarregue a página." };
  if (motivo.length < 3) return { mensagem: "Diga o motivo (fica na auditoria)." };
  if (motivo.length > 300) return { mensagem: "Motivo longo demais (até 300 caracteres)." };

  if (acao === "excluir_conta") {
    const { data } = await supabase.rpc("admin_usuarios", { p_busca: id, p_limite: 1 });
    const conta = (data as Conta[] | null)?.[0];
    if (!conta || texto(formData.get("confirmacao")).toLowerCase() !== (conta.email ?? conta.id).toLowerCase()) {
      return { mensagem: "Digite o e-mail da conta para confirmar a exclusão." };
    }
  }

  const { error } = await supabase.rpc(FUNCOES[acao], { p_user: id, p_motivo: motivo });
  if (error) {
    // As recusas do banco já vêm em português (motivo, própria conta, administrador).
    const conhecida = /motivo|outra conta|administrador|não encontrada/i.test(error.message);
    return { mensagem: conhecida ? error.message : "O banco recusou a ação. Tente de novo." };
  }

  revalidatePath("/contas");
  revalidatePath("/auditoria");
  if (acao === "excluir_conta") redirect("/contas?excluida=1");
  // O resultado aparece no topo da página: o formulário da ação pode sumir (ex.: sem sessões).
  revalidatePath(`/contas/${id}`);
  redirect(`/contas/${id}?feito=${acao}`);
}
