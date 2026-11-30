import { Cabecalho } from "@/shared/componentes/cabecalho";
import { FormCategoria } from "@/modules/categorias/ui/form-categoria";

export const metadata = { title: "Nova categoria · FinView" };

export default function NovaCategoriaPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Cabecalho
        voltarPara="/categorias"
        titulo="Nova categoria"
        subtitulo="Para separar os gastos do jeito que faz sentido para você."
      />
      <FormCategoria />
    </div>
  );
}
