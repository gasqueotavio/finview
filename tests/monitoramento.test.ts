import { beforeAll, describe, expect, it } from "vitest";
import { ehDono, limparMensagem, limparRota, listarProblemas, type TarefaAgendada } from "@/modules/monitoramento";
import { USUARIO_1, criarBanco } from "./banco";

describe("limparMensagem", () => {
  it("tira a linha que falhou e os detalhes do banco (podem ter valores da pessoa)", () => {
    const m = limparMensagem(
      '[23514] new row for relation "lancamentos" violates check constraint "x" (detalhe: Failing row contains (abc, 1250.00, v1.aa)) (dica: confira)',
    );
    expect(m).toBe('[23514] new row for relation "lancamentos" violates check constraint "x"');
    expect(limparMensagem("insert failed. Failing row contains (1, 2, 3).")).toBe("insert failed.");
    expect(limparMensagem("duplicate key Key (user_id, chave)=(111, saude) already exists")).toBe(
      "duplicate key Key (...)=(...) already exists",
    );
  });

  it("mantém mensagem comum, junta espaços e corta em 500 caracteres", () => {
    expect(limparMensagem("[42703]  column   x does not exist")).toBe("[42703] column x does not exist");
    expect(limparMensagem("a".repeat(900))).toHaveLength(500);
    expect(limparMensagem("   ")).toBe("Erro sem mensagem");
  });

  it("a rota não leva a busca digitada", () => {
    expect(limparRota("/lancamentos?q=farmácia&de=2026-01-01")).toBe("/lancamentos");
  });
});

describe("listarProblemas", () => {
  const agora = new Date("2026-12-01T12:00:00Z");
  const tarefa = (t: Partial<TarefaAgendada>): TarefaAgendada => ({
    tarefa: "finview-x",
    ativa: true,
    ultimaExecucao: "2026-12-01T06:00:00Z",
    ultimoStatus: "succeeded",
    ultimaMensagem: null,
    ...t,
  });

  it("tudo em dia: nenhum problema", () => {
    expect(listarProblemas({ tarefas: [tarefa({}), tarefa({ ultimoStatus: "ok" })], errosUltimas24h: 0, agora })).toEqual([]);
  });

  it("aponta falha, tarefa parada, desativada, que nunca rodou e erros no servidor", () => {
    expect(
      listarProblemas({
        tarefas: [
          tarefa({ tarefa: "a", ultimoStatus: "failed" }),
          tarefa({ tarefa: "b", ultimaExecucao: "2026-11-30T06:00:00Z" }),
          tarefa({ tarefa: "c", ativa: false }),
          tarefa({ tarefa: "d", ultimaExecucao: null }),
          tarefa({ tarefa: "e", ultimoStatus: "falha" }),
        ],
        errosUltimas24h: 3,
        agora,
      }),
    ).toEqual([
      "a falhou na última execução",
      "b não roda há mais de 26 h",
      "c está desativada",
      "d nunca rodou",
      "e falhou na última execução",
      "3 erros no servidor nas últimas 24 h",
    ]);
  });
});

describe("ehDono", () => {
  it("compara sem diferenciar maiúsculas e aceita vários e-mails", () => {
    expect(ehDono("Dono@Exemplo.com", "outro@x.com, dono@exemplo.com")).toBe(true);
    expect(ehDono("alguem@x.com", "dono@exemplo.com")).toBe(false);
    expect(ehDono("dono@exemplo.com", "")).toBe(false);
    expect(ehDono("", " , ")).toBe(false);
  });
});

describe("tabelas do monitoramento", () => {
  let banco: Awaited<ReturnType<typeof criarBanco>>;
  beforeAll(async () => {
    banco = await criarBanco();
  }, 60_000);

  it("o usuário não lê nem grava; o servidor (service_role) sim", async () => {
    for (const tabela of ["monitor_erros", "monitor_execucoes"]) {
      await expect(banco.como("authenticated", USUARIO_1, `select * from public.${tabela}`)).rejects.toThrow(/permission denied/);
    }
    await banco.como("service_role", null, "insert into public.monitor_erros (origem, mensagem) values ('pagina', 'teste')");
    const linhas = await banco.como<{ ambiente: string }>("service_role", null, "select ambiente from public.monitor_erros");
    expect(linhas).toEqual([{ ambiente: "production" }]);
  });

  it("mensagem longa demais é recusada pelo banco", async () => {
    await expect(
      banco.como("service_role", null, "insert into public.monitor_erros (origem, mensagem) values ('pagina', $1)", ["x".repeat(1001)]),
    ).rejects.toThrow(/check constraint/);
  });
});
