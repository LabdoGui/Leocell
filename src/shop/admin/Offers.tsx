"use client";
import { useState } from "react";
import { money } from "@/lib/catalog";
import { dateBr, today, type Product, type VariantRow } from "@/lib/product";
import { NumberField, TextField } from "./fields";
import { usePanel } from "./Panel";
import { brandsOf, variantName } from "./Products";

type Item = { p: Product; v: VariantRow; name: string };
const off = (price: number, offer: number) => Math.round((1 - offer / price) * 100);

export function Offers() {
  const { api, data, act, patch } = usePanel();
  const items: Item[] = data.products.flatMap((p) => p.variants.map((v) => ({ p, v, name: variantName(p, v) })));
  const live = items.filter((i) => i.v.offer_price !== null).sort((a, b) => (a.v.offer_until ?? "9").localeCompare(b.v.offer_until ?? "9"));
  const [form, setForm] = useState({ key: 0, sku: "", price: null as number | null, until: "" });
  const pick = items.find((i) => i.v.sku === form.sku);

  const set = (sku: string, change: Partial<VariantRow>, done: string) => {
    return act(async () => {
      await api.setVariant(sku, change);
      patch(sku, change);
    }, done);
  };
  const state = ({ v }: Item) => {
    if (!v.active) return "Produto fora do site";
    if (!v.offer_until) return "No ar, sem data para acabar";
    return v.offer_until < today() ? `Acabou em ${dateBr(v.offer_until)}` : `No ar até ${dateBr(v.offer_until)}`;
  };
  const group = (label: string, list: Item[]) =>
    list.length > 0 && (
      <optgroup key={label} label={label}>
        {list.map((i) => (
          <option key={i.v.sku} value={i.v.sku}>
            {i.name}, {money(i.v.price)}
          </option>
        ))}
      </optgroup>
    );

  return (
    <div className="two">
      <form
        className="box"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!pick) return;
          const ok = await set(form.sku, { offer_price: form.price, offer_until: form.until || null }, `Oferta de ${pick.name} no ar.`);
          if (ok) setForm((f) => ({ key: f.key + 1, sku: "", price: null, until: "" }));
        }}
      >
        <h2>{pick?.v.offer_price ? "Alterar oferta" : "Nova oferta"}</h2>
        <label className="field">
          Produto
          <select required value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })}>
            <option value="">Escolha</option>
            {brandsOf(data.products).map((b) =>
              group(
                b,
                items.filter((i) => i.p.kind === "phone" && i.p.brand === b),
              ),
            )}
            {group(
              "Acessórios",
              items.filter((i) => i.p.kind === "accessory"),
            )}
          </select>
        </label>
        <NumberField
          key={form.key}
          label="Preço na oferta (R$)"
          value={form.price}
          onChange={(price) => setForm((f) => ({ ...f, price }))}
          min={0.01}
          max={pick ? pick.v.price - 0.01 : 999999}
          decimal="price"
          required
          hint={pick && form.price && form.price < pick.v.price ? `${off(pick.v.price, form.price)}% a menos que ${money(pick.v.price)}.` : undefined}
        />
        <TextField
          label="Último dia"
          type="date"
          min={today()}
          value={form.until}
          onChange={(until) => setForm({ ...form, until })}
          hint="Vazio, a oferta fica no ar até você encerrar."
        />
        <button className="btn btn-green">Colocar no ar</button>
      </form>

      <section className="box-list" aria-label="Ofertas cadastradas">
        {live.length === 0 ? (
          <p className="nothing">Nenhuma oferta cadastrada. A primeira cria a aba Ofertas no catálogo.</p>
        ) : (
          <ul className="records">
            {live.map((i) => (
              <li key={i.v.sku} data-off={(i.v.offer_until ?? "9") < today() || !i.v.active}>
                <div>
                  <b>{i.name}</b>
                  <p>
                    {money(i.v.offer_price!)} <s>{money(i.v.price)}</s>, {off(i.v.price, i.v.offer_price!)}% a menos
                  </p>
                  <small>{state(i)}</small>
                </div>
                <div className="record-do">
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => setForm((f) => ({ key: f.key + 1, sku: i.v.sku, price: i.v.offer_price, until: i.v.offer_until ?? "" }))}
                  >
                    Alterar<span className="sr-only"> oferta de {i.name}</span>
                  </button>
                  <button type="button" className="text-btn" onClick={() => set(i.v.sku, { offer_price: null, offer_until: null }, `Oferta de ${i.name} encerrada.`)}>
                    Encerrar<span className="sr-only"> oferta de {i.name}</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
