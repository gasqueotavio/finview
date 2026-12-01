import { connection } from "next/server";
import { deveAvisarPolitica } from "../aviso";
import { MUDANCA_POLITICA, VERSAO_POLITICA } from "../politica";
import { FaixaAvisoPolitica } from "./faixa-aviso-politica";

const dataPorExtenso = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Aviso da mudança na Política, uma vez por conta (para quem já tinha conta antes dela). Use dentro de <Suspense>. */
export async function AvisoPolitica() {
  await connection();
  if (!(await deveAvisarPolitica())) return null;
  return (
    <FaixaAvisoPolitica
      data={dataPorExtenso.format(new Date(`${VERSAO_POLITICA}T00:00:00Z`))}
      mudanca={MUDANCA_POLITICA}
    />
  );
}
