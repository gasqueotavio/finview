import Link from "next/link";
import { ArrowRight, CircleAlert, CircleCheck, TriangleAlert, Wallet, type LucideIcon } from "lucide-react";
import { Valor } from "@/shared/componentes/dinheiro";
import { cn } from "@/shared/utils";
import { descreverMes, type MesDoBalanco, type Situacao } from "../balanco";

// Cores de estado (sucesso / alerta / crítico) sempre com ícone e texto: nunca só a cor.
const ESTILO: Record<Situacao, { Icone: LucideIcon; tom: string; borda: string }> = {
  folga: { Icone: CircleCheck, tom: "text-sucesso", borda: "border-sucesso" },
  apertado: { Icone: TriangleAlert, tom: "text-alerta", borda: "border-alerta" },
  negativo: { Icone: CircleAlert, tom: "text-critico", borda: "border-critico" },
  sem_renda: { Icone: Wallet, tom: "text-muted-foreground", borda: "border-border" },
};

/** O destaque do mês: como ele fechou (ou deve fechar), com entra, sai e sobra. */
export function BalancoDoMes({ mes, temRenda = false }: { mes: MesDoBalanco; temRenda?: boolean }) {
  const { titulo, frase } = descreverMes(mes, temRenda);
  const { Icone, tom, borda } = ESTILO[mes.situacao];
  // Renda variável ainda não confirmada conta pelo previsto, inclusive em mês já passado.
  const aproximado = mes.estimado;

  return (
    <section aria-label="Como está o mês" className={cn("flex flex-col gap-4 border-l-2 pl-4", borda)}>
      <div>
        <p className={cn("flex items-center gap-2 text-xl font-semibold tracking-[-0.02em] md:text-2xl", tom)}>
          <Icone className="size-5 shrink-0" />
          {titulo}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">{frase}</p>
      </div>

      {mes.situacao !== "sem_renda" && (
        <dl className="grid max-w-md grid-cols-3 gap-4">
          <Numero rotulo={mes.tempo === "passado" ? "Entrou" : "Entra"} valor={mes.entrou} aproximado={aproximado} />
          <Numero rotulo={mes.tempo === "passado" ? "Saiu" : "Sai"} valor={mes.saiu} />
          <Numero
            rotulo={mes.sobra < 0 ? "Faltou" : mes.tempo === "passado" ? "Sobrou" : "Sobra"}
            valor={Math.abs(mes.sobra)}
            aproximado={aproximado}
            className={tom}
          />
        </dl>
      )}

      <Dica mes={mes} temRenda={temRenda} />
    </section>
  );
}

function Numero({ rotulo, valor, aproximado, className }: { rotulo: string; valor: number; aproximado?: boolean; className?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={cn("mt-0.5 truncate text-[15px] font-medium md:text-base", className)}>
        {aproximado && "≈ "}
        <Valor valor={valor} />
      </dd>
    </div>
  );
}

/** Um próximo passo concreto, de acordo com a situação. */
function Dica({ mes, temRenda }: { mes: MesDoBalanco; temRenda: boolean }) {
  const link = "inline-flex w-fit items-center gap-1 text-[13px] font-medium underline-offset-4 hover:underline";

  if (mes.situacao === "sem_renda") {
    return (
      <Link href={temRenda ? "/renda" : "/renda/nova"} className={link}>
        {temRenda ? "Ver minha renda" : "Cadastrar o que entra no mês"}
        <ArrowRight className="size-3.5" />
      </Link>
    );
  }
  if (mes.situacao === "folga") {
    return mes.tempo === "passado" ? null : (
      <p className="text-[13px] text-muted-foreground">Boa hora para separar parte da sobra antes que ela se espalhe pelo mês.</p>
    );
  }
  return (
    <a href="#por-categoria" className={link}>
      {mes.situacao === "negativo" ? "Ver para onde o dinheiro foi" : "Ver onde dá para cortar"}
      <ArrowRight className="size-3.5" />
    </a>
  );
}
