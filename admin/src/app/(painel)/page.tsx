import Link from "next/link";
import { consultar } from "@/lib/consultar";
import { formatarDia, numero } from "@/lib/formato";
import type { CadastrosDoDia, Resumo } from "@/lib/tipos";

function Cartao({ nome, valor, detalhe, alerta }: { nome: string; valor: number; detalhe?: string; alerta?: boolean }) {
  return (
    <div className={alerta ? "cartao alerta" : "cartao"}>
      <span className="nome">{nome}</span>
      <span className="valor">{numero(valor)}</span>
      {detalhe && <span className="detalhe">{detalhe}</span>}
    </div>
  );
}

const pct = (parte: number, todo: number) => (todo ? `${Math.round((parte / todo) * 100)}% das contas` : "");

export default async function VisaoGeral() {
  const [resumo, dias] = await Promise.all([
    consultar<Resumo>("admin_resumo"),
    consultar<CadastrosDoDia[]>("admin_cadastros_por_dia", { p_dias: 30 }),
  ]);
  const maior = Math.max(1, ...dias.map((d) => d.cadastros));

  return (
    <section>
      <h1>Visão geral</h1>

      <div className="cartoes">
        <Cartao nome="Contas" valor={resumo.contas} detalhe={`+${numero(resumo.novas_7_dias)} em 7 dias · +${numero(resumo.novas_30_dias)} em 30`} />
        <Cartao nome="Ativas em 7 dias" valor={resumo.ativas_7_dias} detalhe={`${numero(resumo.ativas_30_dias)} em 30 dias`} />
        <Cartao nome="Com duas etapas" valor={resumo.com_duas_etapas} detalhe={pct(resumo.com_duas_etapas, resumo.contas)} />
        <Cartao nome="Boas-vindas concluídas" valor={resumo.boas_vindas_feitas} detalhe={pct(resumo.boas_vindas_feitas, resumo.contas)} />
        <Cartao nome="Leituras com IA hoje" valor={resumo.leituras_ia_hoje} detalhe={`${numero(resumo.leituras_ia_30_dias)} em 30 dias`} />
        <Cartao nome="Bloqueadas" valor={resumo.bloqueadas} alerta={resumo.bloqueadas > 0} />
        <Cartao nome="Erros do servidor (24 h)" valor={resumo.erros_24h} alerta={resumo.erros_24h > 0} detalhe="ver em Saúde" />
        <Cartao
          nome="Logins e códigos recusados (24 h)"
          valor={resumo.logins_falhos_24h}
          alerta={resumo.logins_falhos_24h >= 20}
          detalhe="ver em Segurança"
        />
      </div>

      <h2>Cadastros por dia (30 dias)</h2>
      <figure className="grafico" aria-label="Cadastros por dia nos últimos 30 dias">
        <div className="barras">
          {dias.map((d) => (
            <div key={d.dia} className="barra" title={`${formatarDia(d.dia)}: ${d.cadastros}`}>
              <span style={{ height: `${(d.cadastros / maior) * 100}%` }} />
            </div>
          ))}
        </div>
        <figcaption>
          <span>{dias[0] && formatarDia(dias[0].dia)}</span>
          <span>máximo: {numero(maior === 1 && dias.every((d) => d.cadastros === 0) ? 0 : maior)} por dia</span>
          <span>{dias.at(-1) && formatarDia(dias.at(-1)!.dia)}</span>
        </figcaption>
      </figure>

      <p className="apoio">
        O painel mostra só dados operacionais. Valores, descrições, categorias e comprovantes das pessoas não aparecem aqui.{" "}
        <Link href="/contas">Ver contas</Link>
      </p>
    </section>
  );
}
