/**
 * Cria a conta de quem tem um código de acesso, ou troca a senha de quem já tem conta.
 * É o único caminho para entrar na equipe da loja. Quem chama ainda não tem conta:
 * a proteção é o código, de uso único, com prazo e preso ao e-mail.
 */
const base = Deno.env.get("SUPABASE_URL")!;
const keys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const headers = { apikey: keys.default as string, "content-type": "application/json" };
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "apikey, content-type, authorization, x-client-info" };

const call = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await r.json().catch(() => null);
  if (!r.ok) console.error(method, path, r.status, data?.error_code ?? data?.code ?? "");
  return { ok: r.ok, data };
};
const reply = (error: string | null, status = 200) => Response.json({ error }, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return reply("metodo", 405);
  const { code, email, password } = (await req.json().catch(() => null)) ?? {};
  if (typeof code !== "string" || typeof email !== "string" || typeof password !== "string") return reply("dados", 400);
  const mail = email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return reply("email", 400);
  // 72 bytes é o limite do bcrypt
  if (password.length < 10 || new TextEncoder().encode(password).length > 72) return reply("senha", 400);

  const check = await call("POST", "/rest/v1/rpc/check_invite", { code, for_email: mail });
  if (!check.ok) return reply("servidor", 500);
  const [{ ok, account: existing }] = check.data;
  if (!ok) return reply("codigo", 403);

  let account: string = existing;
  if (!existing) {
    const made = await call("POST", "/auth/v1/admin/users", { email: mail, password, email_confirm: true });
    if (!made.ok) return reply(made.data?.error_code === "weak_password" ? "senha" : "servidor", 400);
    account = made.data.id;
  }
  // queima o código; se outra pessoa o usou neste meio-tempo, a conta recém-criada sai
  const taken = await call("POST", "/rest/v1/rpc/accept_invite", { code, for_email: mail, account });
  if (!taken.ok || !taken.data) {
    if (!existing) await call("DELETE", `/auth/v1/admin/users/${account}`);
    return reply("codigo", 403);
  }
  if (existing) {
    const changed = await call("PUT", `/auth/v1/admin/users/${account}`, { password, email_confirm: true });
    if (!changed.ok) return reply(changed.data?.error_code === "weak_password" ? "senha" : "servidor", 400);
  }
  return reply(null);
});
