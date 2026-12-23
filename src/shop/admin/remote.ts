import { createClient, isAuthRetryableFetchError } from "@supabase/supabase-js";
import type { Settings } from "@/lib/product";
import { site } from "@/lib/site";
import { TEAM } from "@/lib/store";
import { Failure, type Backend, type Data, type Me, type Member, type Ranked } from "./backend";
import { texts } from "./texts";

type Problem = { code?: string; message: string };

/** o que o banco responde, em português e com a saída */
function fail(e: Problem): never {
  if (/fetch|network|abort|load failed/i.test(e.message)) throw new Failure(texts.network);
  if (e.message.includes("oferta_menor_que_preco")) throw new Failure(texts.offer);
  if (e.message.includes("email_invalido")) throw new Failure(texts.email);
  if (e.code === "23505") throw new Failure(texts.exists);
  if (e.code === "PGRST116" || e.message.includes("nao_encontrado")) throw new Failure(texts.gone);
  if (e.code === "42501" || e.code?.startsWith("PGRST30")) throw new Failure(texts.out, true);
  throw new Failure(texts.other);
}
const ok = <T>({ data, error }: { data: T; error: Problem | null }) => (error ? fail(error) : (data as NonNullable<T>));

export function remote(): Backend {
  const db = createClient(site.db.url, site.db.key, { auth: { storageKey: "leocell:acesso", detectSessionInUrl: false } });

  const me = async (): Promise<Me | null> => {
    const { data } = await db.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return null;
    const row = ok(await db.from("staff").select("email, owner").eq("user_id", id).maybeSingle()) as Omit<Me, "id"> | null;
    if (row) localStorage.setItem(TEAM, "1");
    return row && { id, ...row };
  };
  const signIn = async (email: string, password: string) => {
    const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Failure(isAuthRetryableFetchError(error) ? texts.network : error.status === 429 ? texts.many : texts.login);
    const who = await me();
    if (who) return who;
    await db.auth.signOut();
    throw new Failure(texts.staff);
  };

  return {
    demo: false,
    me,
    signIn,
    async signOut() {
      localStorage.removeItem(TEAM);
      await db.auth.signOut({ scope: "local" });
    },
    async redeem(code, email, password) {
      let error: string | null;
      try {
        const r = await fetch(`${site.db.url}/functions/v1/acesso`, {
          method: "POST",
          headers: { apikey: site.db.key, "content-type": "application/json" },
          body: JSON.stringify({ code, email, password }),
        });
        ({ error } = await r.json());
      } catch {
        throw new Failure(texts.network);
      }
      if (error) throw new Failure(error === "codigo" ? texts.code : error === "senha" ? texts.password : error === "email" ? texts.email : texts.other);
      return signIn(email, password);
    },
    async load() {
      const [products, settings, warranties] = await Promise.all([
        db.from("products").select("*, variants(*)").order("position").order("id"),
        db.from("settings").select("*").single(),
        db.from("warranties").select("*").order("ends_on"),
      ]);
      return { products: ok(products), settings: ok(settings), warranties: ok(warranties) } as Data;
    },
    saveProduct: async (p, isNew) => void ok(await db.rpc("save_product", { p, is_new: isNew })),
    deleteProduct: async (id) => void ok(await db.from("products").delete().eq("id", id).select("id").single()),
    setVariant: async (sku, change) => void ok(await db.from("variants").update(change).eq("sku", sku).select("sku").single()),
    moveStock: async (sku, delta) => ok(await db.rpc("move_stock", { item: sku, delta })) ?? fail({ code: "PGRST116", message: "" }),
    setSettings: async (change: Partial<Settings>) => void ok(await db.from("settings").update(change).eq("id", true).select("demo").single()),
    async saveWarranty({ id, ...w }) {
      ok(await (id ? db.from("warranties").update(w).eq("id", id) : db.from("warranties").insert(w)).select("id").single());
    },
    deleteWarranty: async (id) => void ok(await db.from("warranties").delete().eq("id", id).select("id").single()),
    views: async (days) => ok(await db.rpc("product_views", { days })) as Ranked[],
    team: async () => ok(await db.from("staff").select("user_id, email, owner").order("since")) as Member[],
    invite: async (email) => ok(await db.rpc("create_invite", { for_email: email })) as string,
    remove: async (id) => void ok(await db.from("staff").delete().eq("user_id", id).select("user_id").single()),
  };
}
