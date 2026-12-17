"use client";

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <section>
      <h1>Não foi possível carregar</h1>
      <p className="apoio">O banco recusou ou não respondeu. Se a sessão acabou, entre de novo.</p>
      <div className="linha">
        <button onClick={reset}>Tentar de novo</button>
        <a href="/entrar?motivo=expirou">Entrar de novo</a>
      </div>
    </section>
  );
}
