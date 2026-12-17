import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { consultar } from "@/lib/consultar";
import { formatarDia, numero } from "@/lib/formato";
import type { CadastrosDoDia, Resumo } from "@/lib/tipos";
import { Secao, Titulo, cn } from "@/lib/ui";

function Indicador({ nome, valor, detalhe, alerta, href }: { nome: string; valor: number; detalhe?: string; alerta?: boolean; href?: string }) {
  const corpo = (
    <>
      <span className="text-[13px] text-muted-foreground">{nome}</span>
      <span className={cn("dinheiro text-2xl font-medium", alerta && "text-critico")}>{numero(valor)}</span>
      {detalhe && (
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          {detalhe}
          {href && <ArrowRight className="size-3" />}
        </span>
      )}
    </>
  );
  const classe = cn("flex flex-col gap-1 rounded-lg border bg-card p-4", alerta && "border-critico/30 bg-critico-suave");
  return href ? (
    <Link href={href} className={cn(classe, "transition-colors hover:border-foreground/30")}>
      {corpo}
    </Link>
  ) : (
    <div className={classe}>{corpo}</div>
  );
}

const pct = (parte: number, todo: number) => (todo ? `${Math.round((parte / todo) * 100)}% das contas` : "");

export default async function VisaoGeral() {
  const [resumo, dias] = await Promise.all([
    consultar<Resumo>("admin_resumo"),
    consultar<CadastrosDoDia[]>("admin_cadastros_por_dia", { p_dias: 30 }),
  ]);
  const maior = Math.max(...dias.map((d) => d.cadastros), 0);

  return (
    <>
      <Titulo subtitulo="Só dados operacionais: valores, descrições, categorias e comprovantes das pessoas não aparecem aqui.">
        Visão geral
      </Titulo>

      <Secao titulo="Contas">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Indicador nome="Contas" valor={resumo.contas} detalhe={`+${numero(resumo.novas_7_dias)} em 7 dias · +${numero(resumo.novas_30_dias)} em 30`} href="/contas" />
          <Indicador nome="Ativas em 7 dias" valor={resumo.ativas_7_dias} detalhe={`${numero(resumo.ativas_30_dias)} em 30 dias`} />
          <Indicador nome="Com duas etapas" valor={resumo.com_duas_etapas} detalhe={pct(resumo.com_duas_etapas, resumo.contas)} />
          <Indicador nome="Boas-vindas concluídas" valor={resumo.boas_vindas_feitas} detalhe={pct(resumo.boas_vindas_feitas, resumo.contas)} />
        </div>
      </Secao>

      <Secao titulo="Operação">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Indicador nome="Leituras com IA hoje" valor={resumo.leituras_ia_hoje} detalhe={`${numero(resumo.leituras_ia_30_dias)} em 30 dias`} />
          <Indicador nome="Bloqueadas" valor={resumo.bloqueadas} alerta={resumo.bloqueadas > 0} />
          <Indicador nome="Erros do servidor (24 h)" valor={resumo.erros_24h} alerta={resumo.erros_24h > 0} detalhe="Ver em Saúde" href="/saude" />
          <Indicador
            nome="Logins e códigos recusados (24 h)"
            valor={resumo.logins_falhos_24h}
            alerta={resumo.logins_falhos_24h >= 20}
            detalhe="Ver em Segurança"
            href="/seguranca"
          />
        </div>
      </Secao>

      <Secao titulo="Cadastros por dia" detalhe={`30 dias · máximo de ${numero(maior)} por dia`}>
        <figure className="rounded-lg border bg-card p-4" aria-label="Cadastros por dia nos últimos 30 dias">
          <div className="flex h-36 items-end gap-[3px]">
            {dias.map((d) => (
              <div key={d.dia} className="flex h-full flex-1 items-end rounded-[3px] bg-chart-track" title={`${formatarDia(d.dia)}: ${d.cadastros}`}>
                <span className="block w-full rounded-[3px] bg-chart-1" style={{ height: maior ? `${(d.cadastros / maior) * 100}%` : 0 }} />
              </div>
            ))}
          </div>
          <figcaption className="dinheiro mt-2 flex justify-between text-[11px] text-muted-foreground">
            <span>{dias[0] && formatarDia(dias[0].dia)}</span>
            <span>{dias.at(-1) && formatarDia(dias.at(-1)!.dia)}</span>
          </figcaption>
        </figure>
      </Secao>
    </>
  );
}
