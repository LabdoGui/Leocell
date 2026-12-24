"use client";
import { useState } from "react";
import { arts, kinds, similar, slugify, storage, type Art as ArtKind, type Kind, type Tier } from "@/lib/catalog";
import { artOf, joinOrigin, splitOrigin } from "@/lib/goods";
import { covered, span, type Product } from "@/lib/product";
import { Art } from "../Art";
import { Device } from "../Device";
import { guess } from "./draw";
import { BrandField, NumberField, Radios, SelectField, Sure, TextField } from "./fields";
import { FormDialog } from "./FormDialog";
import { usePanel } from "./Panel";
import { brandsOf, linesOf, type SaleLine } from "./Products";
import { newProduct } from "./Unit";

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

/** linha já cadastrada pode reunir várias cores: o preço vale para todas */
type Line = { key: number; skus: string[]; text: string; gb: number | null; price: number | null; stock: number | null };
let keys = 0;
const line = (l?: SaleLine): Line => ({ key: keys++, skus: l?.skus ?? [], text: l?.text ?? "", gb: l?.v.gb ?? null, price: l?.v.price ?? null, stock: l?.stock ?? 0 });

export function Editor({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const { api, data, act, say, refresh } = usePanel();
  const was = splitOrigin(product?.kind === "accessory" ? product.note : "");
  const [origin, setOrigin] = useState(was.origin);
  const [p, setP] = useState<Omit<Product, "variants" | "id" | "position">>(() =>
    product
      ? { ...product, note: was.rest }
      : {
          kind: "phone",
          brand: "",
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
  const [lines, setLines] = useState<Line[]>(() => (product ? linesOf(product, data.stock).map(line) : [line()]));
  const [drawing, setDrawing] = useState(product ? { glyph: product.glyph ?? "", sub: product.sub } : null);
  const [dirty, setDirty] = useState(false);

  const set = (change: Partial<typeof p>) => (setDirty(true), setP((old) => ({ ...old, ...change })));
  const setLine = (key: number, change: Partial<Line>) => (setDirty(true), setLines((l) => l.map((x) => (x.key === key ? { ...x, ...change } : x))));
  const phone = p.kind === "phone";
  // só as fichas da marca escolhida; similar não tem ficha de fabricante
  const models = data.stock?.models.filter((m) => (!p.brand || m.brand === p.brand || m.id === p.model_id) && p.brand !== similar);
  const { glyph, sub } = drawing ?? guess(p.name);
  const usual = covered({ ...p, warranty_days: null }, data.settings);

  const save = async () => {
    const id = product?.id ?? slugify(p.name);
    if (!id) return (say("Escreva o nome do produto.", true), false);
    const fresh = lines.filter((l) => !l.skus.length);
    if (phone && fresh.some((l) => lines.some((x) => x !== l && x.gb === l.gb))) return (say("Há duas versões com o mesmo armazenamento. Mude ou tire uma delas.", true), false);
    const kept = lines.flatMap((l) => l.skus);
    const removed = (product ? linesOf(product, data.stock) : []).flatMap((l) => l.skus).filter((s) => !kept.includes(s));
    const next: Product = {
      ...p,
      name: p.name.trim(),
      note: phone ? "" : joinOrigin(origin, p.note.trim()),
      brand: p.brand.trim(),
      ...(phone
        ? { art: null, glyph: glyph.trim() || "?", sub: sub.trim() }
        : { art: p.art ?? "case", glyph: null, sub: "", tier: null, inches: null, mp: null, mah: null, net: null, used: false, folds: false }),
      id,
      // aparelho novo entra na frente dos outros da mesma marca
      position: product?.position ?? Math.min(...data.products.filter((x) => x.kind === p.kind && (!phone || x.brand === p.brand)).map((x) => x.position), 1e4) - 1,
      variants: [
        ...(product?.variants ?? []).filter((v) => !removed.includes(v.sku)).map((v) => ({ ...v, price: lines.find((x) => x.skus.includes(v.sku))?.price ?? v.price })),
        ...fresh.map((l) => ({
          sku: phone ? `${id}-${l.gb}` : id,
          gb: phone ? l.gb : null,
          price: l.price!,
          stock: l.stock ?? 0,
          active: true,
          offer_price: null,
          offer_until: null,
        })),
      ],
    };
    return act(
      async () => {
        await api.saveProduct(next, !product, removed);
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
                <input
                  type="radio"
                  name="tipo"
                  checked={p.kind === k}
                  onChange={() => (set({ kind: k, brand: k === "phone" ? "" : kinds[0], model_id: null }), setLines([line()]))}
                />
                <span>{k === "phone" ? "Aparelho" : "Acessório"}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="fields">
        {phone ? (
          <BrandField
            value={p.brand}
            own={brandsOf(data.products)}
            parallel
            onChange={(brand) =>
              set({
                brand,
                ...(data.stock?.models.some((m) => m.id === p.model_id && m.brand !== brand)
                  ? { model_id: null, ...(product ? {} : { name: "", inches: null, mp: null, mah: null }) }
                  : {}),
              })
            }
          />
        ) : (
          <label className="field">
            Categoria
            <select value={p.brand} onChange={(e) => set({ brand: e.target.value, ...(product ? {} : { art: artOf(e.target.value as Kind, {}) }) })}>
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
          placeholder={phone ? (p.brand === similar ? "Smartphone Android 256 GB" : "Galaxy A17 5G") : "Capinha de silicone"}
          autoComplete="off"
        />
      </div>

      {phone && models && models.length > 0 && (
        <SelectField
          label="Ficha técnica"
          value={p.model_id ?? ""}
          hint="Liga o produto aos dados do fabricante e às capinhas que servem nele."
          onChange={(id) => {
            const m = models.find((x) => x.id === id);
            if (!m) return set({ model_id: null });
            const { id: _, position, tier, used, ...known } = newProduct(m, p.used, 0);
            // no produto que já existe, a ficha não troca o que a loja escreveu
            set(product ? { model_id: id } : { ...known, tier: p.tier ?? tier });
          }}
        >
          <option value="">Sem ficha</option>
          {models.map((m) => (
            <option key={m.id} value={m.id}>
              {m.brand} {m.name}
            </option>
          ))}
        </SelectField>
      )}
      {phone ? (
        <>
          <div className="fields fields-short" key={product ? "" : p.model_id}>
            <NumberField label="Tela (polegadas)" value={p.inches} onChange={(inches) => set({ inches })} min={3} max={9} decimal required />
            <NumberField label="Câmera (MP)" value={p.mp} onChange={(mp) => set({ mp })} min={1} max={500} required />
            <NumberField label="Bateria (mAh)" value={p.mah} onChange={(mah) => set({ mah })} min={500} max={20000} placeholder="opcional" />
          </div>
          <div className="fieldsets">
            <Radios
              legend="Estado"
              name="estado"
              value={p.used ? "s" : "n"}
              list={[
                ["n", "Novo"],
                ["s", "Seminovo"],
              ]}
              onPick={(v) => set({ used: v === "s" })}
            />
            <Radios
              legend="Rede"
              name="rede"
              value={p.net ?? "5G"}
              list={[
                ["5G", "5G"],
                ["4G", "4G"],
              ]}
              onPick={(v) => set({ net: v as "4G" | "5G" })}
            />
            <Radios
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
            <Radios legend="Cor do desenho" name="cor" value={p.tier ?? "base"} list={tiers} onPick={(v) => set({ tier: v as Tier })} />
          </div>
        </>
      ) : (
        <div className="fields">
          {/* variação com campos próprios guarda a procedência nela, na aba Estoque */}
          {!product?.variants.some((v) => Object.keys(v.attrs ?? {}).length) && (
            <SelectField
              label="Original ou similar"
              value={origin}
              onChange={(o) => (setDirty(true), setOrigin(o))}
              hint="Similar é o paralelo: feito por outro fabricante. O cliente vê esta informação."
            >
              <option value="">Não informar</option>
              <option>Original</option>
              <option value={similar}>Similar (paralelo)</option>
            </SelectField>
          )}
          <TextField label="Descrição curta" value={p.note} onChange={(note) => set({ note })} maxLength={148} autoComplete="off" />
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
        <legend>{phone ? "Versões" : "Preço"}</legend>
        {lines.map((l) => (
          <div key={l.key} className="stock-line">
            {(phone || l.skus.length > 0) &&
              (l.skus.length ? (
                <p>
                  <b>{l.text}</b>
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
            {l.skus.length ? (
              <p>
                Disponível: {l.stock}
                <small>{api.demo ? "muda na lista de produtos" : "muda na aba Estoque"}</small>
              </p>
            ) : (
              api.demo && <NumberField label="Estoque" value={l.stock} onChange={(stock) => setLine(l.key, { stock })} max={9999} required />
            )}
            {lines.length > 1 && (
              <Sure
                ask="Tirar"
                sure="Confirmar: tirar"
                label={`Tirar a versão ${l.text || "nova"}`}
                onYes={() => (setDirty(true), setLines((x) => x.filter((y) => y.key !== l.key)))}
              />
            )}
          </div>
        ))}
        {!api.demo && !product && <p className="fine-note">A quantidade entra na aba Estoque{phone ? ", aparelho por aparelho" : ""}.</p>}
        {phone && (
          <button type="button" className="btn" onClick={() => (setDirty(true), setLines((l) => [...l, line()]))}>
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
          sure={api.demo ? "Confirmar: excluir de vez, com as versões e as visualizações" : "Confirmar: excluir (com histórico, só sai do site)"}
          onYes={async () => {
            let how = "";
            const gone = await act(async () => {
              how = await api.deleteProduct(product.id);
              await refresh();
            });
            if (!gone) return;
            say(how === "arquivado" ? `${product.name} saiu do site. O histórico foi mantido.` : `${product.name} excluído.`);
            onClose();
          }}
        />
      )}
    </FormDialog>
  );
}
