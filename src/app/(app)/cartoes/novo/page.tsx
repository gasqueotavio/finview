import { Cabecalho } from "@/shared/componentes/cabecalho";
import { FormCartao } from "@/modules/cartoes/ui/form-cartao";

export const metadata = { title: "Novo cartão · FinView" };

export default function NovoCartaoPage() {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <Cabecalho
        voltarPara="/cartoes"
        titulo="Novo cartão"
        subtitulo="Os gastos no cartão entram na fatura do mês certo, e a fatura aparece no início como uma conta só."
      />
      <FormCartao />
    </div>
  );
}
