import { NaoEncontrado } from "@/shared/componentes/nao-encontrado";

// notFound() dentro do app (ex.: compromisso que não existe): mantém a navegação.
export default function NaoEncontradoNoApp() {
  return <NaoEncontrado compacta />;
}
