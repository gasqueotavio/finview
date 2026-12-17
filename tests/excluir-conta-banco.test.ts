import { beforeAll, describe, expect, it } from "vitest";
import { USUARIO_1, USUARIO_2, criarBanco } from "./banco";

// A função que apaga a conta exige login recente, mesmo chamada direto pela API do Supabase.

let banco: Awaited<ReturnType<typeof criarBanco>>;
beforeAll(async () => {
  banco = await criarBanco();
}, 60_000);

const ha = (segundos: number, method = "password") => [{ method, timestamp: Math.floor(Date.now() / 1000) - segundos }];
const excluir = (amr: unknown) => banco.como("authenticated", USUARIO_1, "select public.excluir_minha_conta()", [], { amr });
const contas = async () => (await banco.db.query<{ id: string }>("select id from auth.users order by id")).rows.map((r) => r.id);

describe("excluir_minha_conta", () => {
  it("recusa login antigo, outro método, hora no futuro e amr ausente ou estranho", async () => {
    const casos = [ha(11 * 60), ha(5, "token_refresh"), ha(5, "otp"), ha(-3600), [], null, "password", ["password"], [{ method: "password", timestamp: "agora" }]];
    for (const amr of casos) await expect(excluir(amr), JSON.stringify(amr)).rejects.toThrow(/Confirme sua identidade/);
    expect(await contas()).toEqual([USUARIO_1, USUARIO_2]);
  });

  it("continua fechada para quem não entrou", async () => {
    await expect(banco.como("anon", null, "select public.excluir_minha_conta()")).rejects.toThrow(/permission denied/);
  });

  it("apaga só a própria conta quando o login é recente (senha ou Google)", async () => {
    await excluir(ha(30));
    expect(await contas()).toEqual([USUARIO_2]);
    await banco.como("authenticated", USUARIO_2, "select public.excluir_minha_conta()", [], { amr: ha(300, "oauth") });
    expect(await contas()).toEqual([]);
  });
});
