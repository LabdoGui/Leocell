import { createClient, isAuthRetryableFetchError } from "@supabase/supabase-js";
import type { Settings } from "@/lib/product";
import { site } from "@/lib/site";
import { TEAM } from "@/lib/store";
import { Failure, type Backend, type Data, type Found, type Inspection, type Me, type Member, type Movement, type Ranked, type Unit } from "./backend";
import { rules, texts } from "./texts";

type Problem = { code?: string; message: string };

/** o que o banco responde, em português e com a saída */
function fail(e: Problem): never {
  if (/fetch|network|abort|load failed/i.test(e.message)) throw new Failure(texts.network);
  if (e.code === "P0001") {
    const [, code, about = ""] = e.message.match(/^(\w+)(?::(.*))?$/) ?? [];
    if (code in rules) throw new Failure(rules[code as keyof typeof rules].replace("%", about), false, code, about);
  }
  // o site novo chegou antes da migração do estoque
  if (["PGRST200", "PGRST202", "PGRST205", "42703", "42P01"].includes(e.code ?? "")) throw new Failure(texts.old);
  if (e.message.includes("oferta_menor_que_preco")) throw new Failure(texts.offer);
  if (e.message.includes("email_invalido")) throw new Failure(texts.email);
  if (e.code === "23505") throw new Failure(texts.exists);
  if (e.code === "PGRST116" || e.message.includes("nao_encontrado")) throw new Failure(texts.gone);
  if (e.code === "42501" || e.code?.startsWith("PGRST30")) throw new Failure(texts.out, true);
  throw new Failure(texts.other);
}
const ok = <T>({ data, error }: { data: T; error: Problem | null }) => (error ? fail(error) : (data as NonNullable<T>));

const unitFields = "*, unit_codes(kind, value), unit_details(supplier, customer_says, notes), unit_costs(cost)";
const stockFields = `*, variants(*, variant_fits(model_id, proof, detail), variant_details(*), variant_costs(cost), stock_levels(location_id, qty), to_classify(qty, demo), reservations(id, unit_id, qty, customer, until, by_email, at), units(${unitFields}))`;

export function remote(): Backend {
  const db = createClient(site.db.url, site.db.key, { auth: { storageKey: "leocell:acesso", detectSessionInUrl: false } });

  const me = async (): Promise<Me | null> => {
    const { data } = await db.auth.getSession();
    const id = data.session?.user.id;
    if (!id) return null;
    const row = ok(await db.from("staff").select("*").eq("user_id", id).maybeSingle()) as (Me & { user_id: string }) | null;
    if (row) localStorage.setItem(TEAM, "1");
    return row && { id, email: row.email, owner: row.owner, costs: !!row.costs };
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
      const [products, settings, warranties, places, models] = await Promise.all([
        db.from("products").select(stockFields).eq("variants.reservations.status", "ativa").not("variants.units.status", "in", "(vendido,baixado)").order("position").order("id"),
        db.from("settings").select("*").single(),
        db.from("warranties").select("*").order("ends_on"),
        db.from("locations").select("*").order("name"),
        db.from("phone_models").select("*, model_configs(model_id, gb, ram, color, code, ean, source), model_evidence(*)").order("name"),
      ]);
      const list = ok(products) as unknown as NonNullable<Data["stock"]>["products"];
      return {
        // as outras abas usam o mesmo produto, só com o que o site mostra
        products: list.filter((p) => !p.archived),
        settings: ok(settings),
        warranties: ok(warranties),
        stock: { products: list, places: ok(places), models: ok(models) },
      } as unknown as Data;
    },
    saveProduct: async (p, isNew, removed = []) => void ok(await db.rpc("save_product", { p: { ...p, removed }, is_new: isNew })),
    deleteProduct: async (id) => ok(await db.rpc("remove_product", { pid: id })) as "arquivado" | "excluido",
    async setVariant(skus, change) {
      if (!(ok(await db.from("variants").update(change).in("sku", skus).select("sku")) as unknown[]).length) fail({ code: "PGRST116", message: "" });
    },
    // com banco, saldo só muda pelas ações do Estoque
    moveStock: () => fail({ message: "" }),
    run: async (fn, op, p) => ok(await db.rpc(fn, { op, p })),
    saveVariant: async (p) => void ok(await db.rpc("save_variant", { p })),
    saveModel: async (p) => void ok(await db.rpc("save_model", { p })),
    loadModels: async (list) => ok(await db.rpc("load_models", { list })),
    savePlace: async (place, title, archive = false) => ok(await db.rpc("save_location", { place, title, archive })) as number,
    clearDemo: async () => ok(await db.rpc("clear_demo")) as number,
    async history(of) {
      const q = db.from("movements").select("*");
      return ok(await ("sku" in of ? q.eq("sku", of.sku) : q.eq("unit_id", of.unit)).order("id", { ascending: false }).limit(100)) as Movement[];
    },
    inspections: async (unit) => ok(await db.from("inspections").select("*").eq("unit_id", unit).order("id", { ascending: false }).limit(20)) as Inspection[],
    findUnit: async (q) => ok(await db.rpc("find_unit", { q })) as Found[],
    unit: async (id) => ok(await db.from("units").select(unitFields).eq("id", id).single()) as unknown as Unit,
    async upload(photo) {
      const path = `${crypto.randomUUID()}.${photo.type === "image/webp" ? "webp" : "jpg"}`;
      const { error } = await db.storage.from("fotos").upload(path, photo, { contentType: photo.type, cacheControl: "31536000" });
      if (error) throw new Failure(texts.photo);
      return path;
    },
    setCosts: async (id, on) => void ok(await db.from("staff").update({ costs: on }).eq("user_id", id).select("user_id").single()),
    setSettings: async (change: Partial<Settings>) => void ok(await db.from("settings").update(change).eq("id", true).select("demo").single()),
    async saveWarranty({ id, ...w }) {
      ok(await (id ? db.from("warranties").update(w).eq("id", id) : db.from("warranties").insert(w)).select("id").single());
    },
    deleteWarranty: async (id) => void ok(await db.from("warranties").delete().eq("id", id).select("id").single()),
    views: async (days) => ok(await db.rpc("product_views", { days })) as Ranked[],
    team: async () => ok(await db.from("staff").select("user_id, email, owner, costs").order("since")) as Member[],
    invite: async (email) => ok(await db.rpc("create_invite", { for_email: email })) as string,
    remove: async (id) => void ok(await db.from("staff").delete().eq("user_id", id).select("user_id").single()),
  };
}
