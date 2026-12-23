"use client";
import { useState } from "react";
import { arts, brands, kinds, slugify, storage, type Art as ArtKind, type Tier } from "@/lib/catalog";
import { covered, span, type Product, type VariantRow } from "@/lib/product";
import { Art } from "../Art";
import { Device } from "../Device";
import { NumberField, Sure, TextField } from "./fields";
import { FormDialog } from "./FormDialog";
import { usePanel } from "./Panel";
import { brandsOf } from "./Products";

const sizes = [32, 64, 128, 256, 512, 1024, 2048];
const tiers: [Tier, string][] = [
  ["base", "Verde"],
  ["plus", "Branco"],
  ["pro", "Preto"],
  ["max", "Grafite"],
];
const artNames: Record<ArtKind, string> = {
  case: "Capinha",
  clear: "Capinha transparente",
  armor: "Capinha reforçada",
  film: "Película",
  privacy: "Película escura",
  lens: "Película de câmera",
  plug: "Carregador",
  cable: "Cabo",
  car: "Carregador veicular",
  bank: "Bateria portátil",
  buds: "Fone",
  mount: "Suporte",
  card: "Cartão de memória",
  speaker: "Caixa de som",
};

/** "Galaxy A17 5G" vira A17 grande e 5G embaixo */
function guess(name: string) {
  const words = name.trim().split(/\s+/);
  const i = words.findIndex((w) => /\d/.test(w));
  if (i < 0) return { glyph: (words.at(-1) ?? "").slice(0, 2).toUpperCase(), sub: "" };
  return {
    glyph: words[i].slice(0, 3).toUpperCase(),
    sub: words
      .slice(i + 1)
      .join(" ")
      .slice(0, 14),
  };
}

type Line = { key: number; sku: string | null; gb: number | null; price: number | null; stock: number | null; active: boolean };
let keys = 0;
const line = (v?: VariantRow): Line => ({ key: keys++, sku: v?.sku ?? null, gb: v?.gb ?? null, price: v?.price ?? null, stock: v?.stock ?? 0, active: v?.active ?? true });

export function Editor({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { api, data, act, say, refresh } = usePanel();
  const [p, setP] = useState<Omit<Product, "variants" | "id" | "position">>(
    () =>
      product ?? {
        kind: "phone",
        brand: "Apple",
        name: "",
        note: "",
        art: "case",
        glyph: null,
        sub: "",
        tier: "base",
        inches: null,
        mp: null,
        mah: null,
        net: "5G",
        used: false,
        folds: false,
        warranty_days: null,
      },
  );
  const [lines, setLines] = useState<Line[]>(() => (product ? [...product.variants].sort((a, b) => (a.gb ?? 0) - (b.gb ?? 0)).map(line) : [line()]));
  const [drawing, setDrawing] = useState(product ? { glyph: product.glyph ?? "", sub: product.sub } : null);
  const [dirty, setDirty] = useState(false);

  const set = (change: Partial<typeof p>) => (setDirty(true), setP((old) => ({ ...old, ...change })));
  const setLine = (key: number, change: Partial<Line>) => (setDirty(true), setLines((l) => l.map((x) => (x.key === key ? { ...x, ...change } : x))));
  const phone = p.kind === "phone";
  const { glyph, sub } = drawing ?? guess(p.name);
  const usual = covered({ ...p, warranty_days: null }, data.settings);

  const save = async () => {
    const id = product?.id ?? slugify(p.name);
    if (!id) return (say("Escreva o nome do produto.", true), false);
    const gbs = lines.map((l) => l.gb);
    if (phone && new Set(gbs).size < gbs.length) return (say("Há duas versões com o mesmo armazenamento. Mude ou tire uma delas.", true), false);
    const next: Product = {
      ...p,
      name: p.name.trim(),
      note: phone ? "" : p.note.trim(),
      brand: p.brand.trim(),
      ...(phone
        ? { art: null, glyph: glyph.trim() || "?", sub: sub.trim() }
        : { art: p.art ?? "case", glyph: null, sub: "", tier: null, inches: null, mp: null, mah: null, net: null, used: false, folds: false }),
      id,
      // aparelho novo entra na frente dos outros da mesma marca
      position: product?.position ?? Math.min(...data.products.filter((x) => x.kind === p.kind && (!phone || x.brand === p.brand)).map((x) => x.position), 1e4) - 1,
      variants: lines.map((l) => ({
        sku: l.sku ?? (phone ? `${id}-${l.gb}` : id),
        gb: phone ? l.gb : null,
        price: l.price!,
        stock: l.stock ?? 0,
        active: l.active,
        offer_price: null,
        offer_until: null,
      })),
    };
    return act(
      async () => {
        await api.saveProduct(next, !product);
        await refresh();
      },
      product ? "Ficha salva." : `${next.name} cadastrado.`,
    );
  };

  return (
    <FormDialog
      label={product ? product.name : "Produto novo"}
      dirty={dirty}
      look={phone ? slugify(p.brand) : "acessorios"}
      stage={phone ? <Device glyph={glyph || "?"} sub={sub} tier={p.tier ?? "base"} inches={p.inches ?? 6.5} fold={p.folds} /> : <Art kind={(p.art as ArtKind) ?? "case"} />}
      onSave={save}
      onClose={onClose}
    >
      {!product && (
        <fieldset>
          <legend>O que é</legend>
          <div className="chips">
            {(["phone", "accessory"] as const).map((k) => (
              <label key={k} className="chip">
                <input type="radio" name="tipo" checked={p.kind === k} onChange={() => (set({ kind: k, brand: k === "phone" ? "Apple" : kinds[0] }), setLines([line()]))} />
                <span>{k === "phone" ? "Aparelho" : "Acessório"}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="fields">
        {phone ? (
          <>
            <TextField label="Marca" value={p.brand} onChange={(brand) => set({ brand })} required maxLength={40} list="marcas" />
            <datalist id="marcas">
              {[...new Set([...brands, ...brandsOf(data.products)])].map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </>
        ) : (
          <label className="field">
            Categoria
            <select value={p.brand} onChange={(e) => set({ brand: e.target.value })}>
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        )}
        <TextField
          label="Nome"
          value={p.name}
          onChange={(name) => set({ name })}
          required
          maxLength={80}
          placeholder={phone ? "Galaxy A17 5G" : "Capinha de silicone"}
          autoComplete="off"
        />
      </div>

      {phone ? (
        <>
          <div className="fields fields-short">
            <NumberField label="Tela (polegadas)" value={p.inches} onChange={(inches) => set({ inches })} min={3} max={9} decimal required />
            <NumberField label="Câmera (MP)" value={p.mp} onChange={(mp) => set({ mp })} min={1} max={500} required />
            <NumberField label="Bateria (mAh)" value={p.mah} onChange={(mah) => set({ mah })} min={500} max={20000} placeholder="opcional" />
          </div>
          <div className="fieldsets">
            <Radio
              legend="Estado"
              name="estado"
              value={p.used ? "s" : "n"}
              list={[
                ["n", "Novo"],
                ["s", "Seminovo"],
              ]}
              onPick={(v) => set({ used: v === "s" })}
            />
            <Radio
              legend="Rede"
              name="rede"
              value={p.net ?? "5G"}
              list={[
                ["5G", "5G"],
                ["4G", "4G"],
              ]}
              onPick={(v) => set({ net: v as "4G" | "5G" })}
            />
            <Radio
              legend="Formato"
              name="formato"
              value={p.folds ? "s" : "n"}
              list={[
                ["n", "Comum"],
                ["s", "Dobrável"],
              ]}
              onPick={(v) => set({ folds: v === "s" })}
            />
          </div>
          <div className="fieldsets drawing">
            <TextField label="Letras do desenho" value={glyph} maxLength={3} onChange={(g) => (setDirty(true), setDrawing({ glyph: g, sub }))} autoComplete="off" />
            <TextField label="Linha de baixo" value={sub} maxLength={14} onChange={(s) => (setDirty(true), setDrawing({ glyph, sub: s }))} autoComplete="off" />
            <Radio legend="Cor do desenho" name="cor" value={p.tier ?? "base"} list={tiers} onPick={(v) => set({ tier: v as Tier })} />
          </div>
        </>
      ) : (
        <div className="fields">
          <TextField label="Descrição curta" value={p.note} onChange={(note) => set({ note })} maxLength={160} autoComplete="off" />
          <label className="field">
            Desenho
            <select value={p.art ?? "case"} onChange={(e) => set({ art: e.target.value })}>
              {arts.map((a) => (
                <option key={a} value={a}>
                  {artNames[a]}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <fieldset className="lines">
        <legend>{phone ? "Versões" : "Preço e estoque"}</legend>
        {lines.map((l) => (
          <div key={l.key} className="line">
            {phone &&
              (l.sku ? (
                <p>
                  <b>{storage(l.gb!)}</b>
                </p>
              ) : (
                <label className="field">
                  Armazenamento
                  <select required value={l.gb ?? ""} onChange={(e) => setLine(l.key, { gb: Number(e.target.value) || null })}>
                    <option value="">Escolha</option>
                    {sizes.map((g) => (
                      <option key={g} value={g}>
                        {storage(g)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            <NumberField label="Preço (R$)" value={l.price} onChange={(price) => setLine(l.key, { price })} min={0.01} max={999999} decimal="price" required />
            {l.sku ? (
              <p>
                Estoque: {product?.variants.find((v) => v.sku === l.sku)?.stock ?? 0}
                <small>muda na lista de produtos</small>
              </p>
            ) : (
              <NumberField label="Estoque" value={l.stock} onChange={(stock) => setLine(l.key, { stock })} max={9999} required />
            )}
            {lines.length > 1 && (
              <Sure
                ask="Tirar"
                sure="Confirmar: tirar"
                label={`Tirar a versão ${l.gb ? storage(l.gb) : "nova"}`}
                onYes={() => (setDirty(true), setLines((x) => x.filter((y) => y.key !== l.key)))}
              />
            )}
          </div>
        ))}
        {phone && (
          <button type="button" className="btn btn-soft" onClick={() => (setDirty(true), setLines((l) => [...l, line()]))}>
            Somar uma versão
          </button>
        )}
      </fieldset>

      <NumberField
        label="Garantia deste produto (dias)"
        value={p.warranty_days}
        onChange={(warranty_days) => set({ warranty_days })}
        max={3650}
        placeholder={usual ? `padrão da loja: ${span(usual)}` : "sem prazo padrão definido"}
        hint="Vazio, vale o prazo padrão, que fica em Garantias. Use 0 para não mostrar garantia."
      />
      {product && (
        <Sure
          ask="Excluir este produto"
          sure="Confirmar: excluir de vez, com as versões e as visualizações"
          onYes={async () => {
            const gone = await act(async () => {
              await api.deleteProduct(product.id);
              await refresh();
            }, `${product.name} excluído.`);
            if (gone) onClose();
          }}
        />
      )}
    </FormDialog>
  );
}

function Radio({ legend, name, value, list, onPick }: { legend: string; name: string; value: string; list: [string, string][]; onPick: (v: string) => void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips">
        {list.map(([v, text]) => (
          <label key={v} className="chip">
            <input type="radio" name={name} checked={value === v} onChange={() => onPick(v)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
