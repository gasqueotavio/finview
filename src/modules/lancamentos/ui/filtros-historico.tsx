"use client";

import Link from "next/link";
import { Search } from "lucide-react";
import { Campo, Selecao, estiloInput } from "@/shared/componentes/campos";
import { CampoData } from "@/shared/componentes/campo-data";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { SITUACOES_FILTRO, type FiltrosHistorico } from "../historico";
import type { CategoriaResumida } from "./lista-contas";

/** Formulário GET: os filtros ficam na URL (dá para voltar, recarregar e guardar o link). */
export function FiltrosHistoricoForm({
  filtros,
  categorias,
  filtrando,
}: {
  filtros: FiltrosHistorico;
  categorias: Record<string, CategoriaResumida>;
  /** Algum filtro diferente do padrão: mostra "Limpar". */
  filtrando: boolean;
}) {
  // Arquivadas entram no filtro: o histórico pode ter contas antigas com elas.
  const opcoes = Object.entries(categorias).sort(([, a], [, b]) => a.nome.localeCompare(b.nome, "pt-BR"));

  return (
    <form method="get" action="/lancamentos" className="flex flex-col gap-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          name="q"
          aria-label="Buscar na descrição ou na observação"
          placeholder="Buscar: mercado, aluguel, farmácia…"
          defaultValue={filtros.texto}
          maxLength={100}
          className={`${estiloInput} pl-9`}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Campo rotulo="De" htmlFor="filtro-de">
          <CampoData id="filtro-de" name="de" defaultValue={filtros.de} />
        </Campo>
        <Campo rotulo="Até" htmlFor="filtro-ate">
          <CampoData id="filtro-ate" name="ate" defaultValue={filtros.ate} />
        </Campo>
        <Campo rotulo="Categoria" htmlFor="filtro-categoria">
          <Selecao id="filtro-categoria" name="categoria" defaultValue={filtros.categoria ?? ""}>
            <option value="">Todas</option>
            {opcoes.map(([id, c]) => (
              <option key={id} value={id}>
                {c.nome}
                {c.arquivada ? " (arquivada)" : ""}
              </option>
            ))}
            <option value="sem">Sem categoria</option>
          </Selecao>
        </Campo>
        <Campo rotulo="Situação" htmlFor="filtro-situacao">
          <Selecao id="filtro-situacao" name="situacao" defaultValue={filtros.situacao ?? ""}>
            <option value="">Todas</option>
            {Object.entries(SITUACOES_FILTRO).map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </Selecao>
        </Campo>
      </div>

      <div className="flex items-center gap-2">
        <Button className="h-9 rounded-md px-4">Filtrar</Button>
        {filtrando && (
          <Link
            href="/lancamentos"
            className="flex h-9 items-center rounded-md px-3 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Limpar filtros
          </Link>
        )}
      </div>
    </form>
  );
}
