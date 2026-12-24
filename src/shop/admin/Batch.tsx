"use client";
import { useState } from "react";
import { money, slugify, type Kind } from "@/lib/catalog";
import { artOf, describe, fields, identity, type Attrs } from "@/lib/goods";
import type { Fit, Item } from "./backend";
import { NumberField, PhotosField, PickField, TextField } from "./fields";
import { FormDialog } from "./FormDialog";
import { DetailFields } from "./Item";
import { usePanel } from "./Panel";
import { DesignFields, FitsField, KindFields, lastPlace, PlaceField, useOp, usePlace } from "./parts";
import { lists, titleOf, type StockData } from "./rows";

type Line = {
  key: number;
  attrs: Attrs;
  color: string;
  qty: number | null;
  place: string;
  price: number | null;
  sku: string;
  photos: string[];
  cost: number | null;
  details: NonNullable<Item["variant_details"]>;
  /** quem cadastra confirmou que é entrada no SKU que já existe */
  join: boolean;
};
let keys = 0;
const blank = { barcode: null, supplier: null, supplier_ref: null, package_code: null, min_stock: null, notes: "" };
const pieces = (n: number) => `${n} ${n === 1 ? "peça" : "peças"}`;

/** escolhe modelo, tipo e material uma vez e soma linhas só com o que muda; nada é gravado antes da conferência */
export function Batch({ stock, category, from, like, onClose }: { stock: StockData; category: Kind; from?: string; like?: string; onClose: () => void }) {
  const { api, act, refresh, me } = usePanel();
  const where = usePlace(stock);
  const op = useOp();
  const list = lists(stock);
  const all = stock.products.flatMap((p) => p.variants.map((v) => ({ p, v })));
  const source = all.find((x) => x.v.sku === from);
  const model = all.find((x) => x.v.sku === like);
  const isCase = category === "Capinhas";
  const first = model ?? source;

  // o que é comum a todas as linhas; fora das capinhas, os campos variam de linha para linha
  const [shared, setShared] = useState<Attrs>(() => {
    if (!isCase || !model?.v.attrs) return {};
    const { design, print, printCode, theme, color2, ...rest } = model.v.attrs;
    return rest;
  });
  const [fits, setFits] = useState<Fit[]>(model?.v.variant_fits ?? []);
  const [proof, setProof] = useState<string>(model?.v.variant_fits[0]?.proof ?? "");
  const [name, setName] = useState(first && !isCase ? first.p.name : "");
  const fresh = (over: Partial<Line> = {}): Line => ({
    key: keys++,
    attrs: !isCase && model?.v.attrs ? model.v.attrs : {},
    color: "",
    qty: null,
    place: lastPlace.name,
    price: first?.v.price ?? null,
    sku: "",
    photos: [],
    cost: null,
    details: blank,
    join: false,
    ...over,
  });
  const [lines, setLines] = useState<Line[]>(() => [fresh()]);
  const [dirty, setDirty] = useState(false);
  const [checking, setChecking] = useState(false);
  const touch =
    <T,>(set: (v: T) => void) =>
    (v: T) => (setDirty(true), set(v));
  const change = (key: number, c: Partial<Line>) => (setDirty(true), setLines((l) => l.map((x) => (x.key === key ? { ...x, join: false, ...c } : x))));

  const target = first?.p;
  const title = target && (from || like) ? target.name : isCase ? ["Capa", shared.style?.toLowerCase(), shared.maker, shared.line].filter(Boolean).join(" ") : name.trim();
  const id =
    target && (from || like) ? target.id : (stock.products.find((p) => p.kind === "accessory" && p.brand === category && slugify(p.name) === slugify(title))?.id ?? slugify(title));
  const left = source?.v.to_classify?.qty ?? 0;
  const total = lines.reduce((n, l) => n + (l.qty ?? 0), 0);

  /** confere cada linha contra as outras e contra o que já está cadastrado */
  const checked = lines.map((l, i) => {
    const attrs = { ...shared, ...l.attrs };
    const me = identity(attrs, l.color || null);
    const plain = !Object.keys(attrs).length;
    const text = describe(
      category,
      title,
      attrs,
      l.color || null,
      fits.map((f) => stock.models.find((m) => m.id === f.model_id)?.name ?? f.model_id),
    );
    const same = !plain
      ? all.find(
          ({ v }) =>
            v.attrs &&
            Object.keys(v.attrs).length > 0 &&
            identity(v.attrs, v.color ?? null) === me &&
            (!fits.length || !v.variant_fits.length || v.variant_fits.some((f) => fits.some((g) => g.model_id === f.model_id))),
        )
      : undefined;
    const twin = same ?? (l.details.barcode ? all.find(({ v }) => v.variant_details?.barcode === l.details.barcode) : undefined);
    const errors: string[] = [];
    const again = lines.findIndex((x, j) => j < i && identity({ ...shared, ...x.attrs }, x.color || null) === me && x.details.barcode === l.details.barcode);
    if (again >= 0 && (!plain || !!l.color || lines.length > 1)) errors.push(`Igual à linha ${again + 1}: some as quantidades em uma só.`);
    if (l.sku && !twin && all.some(({ v }) => v.sku.toLowerCase() === l.sku.toLowerCase())) errors.push(`O SKU ${l.sku} já é de outra mercadoria.`);
    if (l.sku && lines.some((x, j) => j < i && x.sku.toLowerCase() === l.sku.toLowerCase())) errors.push(`O SKU ${l.sku} está em duas linhas.`);
    if (twin && !l.qty) errors.push(`Já existe em ${twin.v.sku}. Informe a quantidade para dar entrada ou tire a linha.`);
    return { l, attrs, text, twin, errors };
  });
  const problems = [
    ...(isCase && fits.length && !proof ? ["Diga como o encaixe foi confirmado."] : []),
    ...(source && total > left ? [`São ${pieces(total)} nas linhas e só ${left} a identificar.`] : []),
    ...(source && lines.some((l) => !l.qty) ? ["Ao identificar, toda linha precisa de quantidade."] : []),
  ];
  const bad = problems.length > 0 || checked.some((c) => c.errors.length || (c.twin && !c.l.join));
  const fitsMissing = fields[category].fits && !fits.length;

  const save = () =>
    act(
      async () => {
        const body = [];
        for (const { l, attrs, twin } of checked) {
          const location = l.qty ? await where(l.place) : null;
          body.push(
            twin
              ? { sku: twin.v.sku, isNew: false, qty: l.qty, location }
              : {
                  sku: l.sku.trim() || null,
                  isNew: true,
                  attrs,
                  color: l.color.trim() || null,
                  fits: fits.map((f) => ({ model: f.model_id, proof: f.proof, detail: f.detail })),
                  photos: l.photos,
                  details: l.details,
                  ...(me.costs ? { cost: l.cost } : {}),
                  price: l.price,
                  qty: l.qty ?? 0,
                  location,
                },
          );
        }
        await api.run("save_batch", op.now(), {
          product: { id, brand: category, name: title, art: target?.art ?? artOf(category, checked[0].attrs), note: target?.note ?? "" },
          from_pending: from ?? null,
          lines: body,
        });
        op.renew();
        lastPlace.name = lines.at(-1)!.place;
        await refresh();
      },
      `${lines.length} ${lines.length === 1 ? "variação salva" : "variações salvas"}, ${pieces(total)}.${source ? ` Faltam identificar ${left - total}.` : ""}`,
    );

  return (
    <FormDialog
      label={source ? `Identificar: ${source.p.name}` : model ? `Adicionar variação: ${model.p.name}` : `Cadastrar ${isCase ? "capinhas" : category.toLowerCase()}`}
      dirty={dirty}
      save={checking ? "Confirmar e salvar" : "Conferir antes de salvar"}
      ready={!checking || !bad}
      onClose={onClose}
      onSave={async () => {
        if (!checking) {
          setChecking(true);
          return false;
        }
        return save();
      }}
    >
      {source && (
        <p className="gone" role="status">
          A identificar: {left}. Nestas linhas: {total}. Vão sobrar: {Math.max(0, left - total)}.
        </p>
      )}
      {checking ? (
        <>
          <p>
            <b>{title}</b>: {lines.length} {lines.length === 1 ? "linha" : "linhas"}, {pieces(total)}, {money(lines.reduce((n, l) => n + (l.qty ?? 0) * (l.price ?? 0), 0))} em
            preço de venda.
          </p>
          {fitsMissing && (
            <p className="gone">Sem aparelho confirmado{isCase ? ", fica no estoque mas não aparece no site." : ", o site avisa que o encaixe se confirma na loja."}</p>
          )}
          {problems.map((x) => (
            <p key={x} role="alert" className="bad">
              {x}
            </p>
          ))}
          <ol className="review">
            {checked.map(({ l, text, twin, errors }) => (
              <li key={l.key} data-bad={errors.length > 0 || undefined}>
                <b>{text.name}</b>
                <span>{text.note}</span>
                <span>
                  {l.qty ? `${pieces(l.qty)} em ${l.place}` : "sem peças por enquanto"}
                  {!twin && l.price ? `, ${money(l.price)}` : ""}
                  {l.sku && !twin ? `, SKU ${l.sku}` : ""}
                </span>
                {errors.map((x) => (
                  <em key={x} role="alert">
                    {x}
                  </em>
                ))}
                {twin && !errors.length && (
                  <label className="check">
                    <input type="checkbox" checked={l.join} onChange={(e) => change(l.key, { join: e.target.checked })} />
                    <span>
                      Já existe em {twin.v.sku} ({titleOf(twin.p, twin.v, stock).note || twin.p.name}, {twin.v.stock} disponíveis, {money(twin.v.price)}). Dar entrada de {l.qty}{" "}
                      nele.
                    </span>
                  </label>
                )}
              </li>
            ))}
          </ol>
          <button type="button" className="btn" onClick={() => setChecking(false)}>
            Voltar e corrigir
          </button>
        </>
      ) : (
        <>
          {fields[category].fits && <FitsField stock={stock} value={fits} onChange={touch(setFits)} proof={proof} onProof={touch(setProof)} />}
          {isCase ? (
            <>
              <KindFields stock={stock} kind={category} attrs={shared} onChange={touch(setShared)} />
              <details className="more">
                <summary>Marca e linha da capa</summary>
                <KindFields stock={stock} kind={category} attrs={shared} onChange={touch(setShared)} advanced />
              </details>
            </>
          ) : (
            !target && (
              <PickField
                label="Produto"
                required
                value={name}
                onChange={touch(setName)}
                maxLength={80}
                placeholder="Cabo USB-C"
                list={stock.products.filter((p) => p.kind === "accessory" && p.brand === category && !p.archived).map((p) => p.name)}
              />
            )
          )}
          <h3>{isCase ? "Cores e estampas" : "Variações"}</h3>
          {lines.map((l, i) => (
            <fieldset key={l.key} className="batch-line">
              <legend>Linha {i + 1}</legend>
              {!isCase && <KindFields stock={stock} kind={category} attrs={l.attrs} onChange={(attrs) => change(l.key, { attrs })} />}
              <div className="fields fields-short">
                <PickField
                  label="Cor"
                  list={list.color}
                  value={l.color}
                  onChange={(color) => change(l.key, { color })}
                  required={isCase}
                  maxLength={40}
                  placeholder={isCase ? "Preta" : "opcional"}
                />
                {isCase && <DesignFields stock={stock} attrs={l.attrs} onChange={(attrs) => change(l.key, { attrs })} />}
                <NumberField label="Quantidade" value={l.qty} onChange={(qty) => change(l.key, { qty })} min={source ? 1 : 0} max={9999} required />
                <PlaceField stock={stock} value={l.place} onChange={(place) => change(l.key, { place })} />
                <NumberField label="Preço (R$)" value={l.price} onChange={(price) => change(l.key, { price })} min={0.01} max={999999} decimal="price" required />
              </div>
              <details className="more">
                <summary>Foto, código de barras e mais</summary>
                <PhotosField
                  label={l.attrs.print ? `Foto da estampa ${l.attrs.print}` : "Fotos desta variação"}
                  value={l.photos}
                  onChange={(photos) => change(l.key, { photos })}
                />
                <div className="fields">
                  <TextField
                    label="SKU"
                    value={l.sku}
                    onChange={(sku) => change(l.key, { sku })}
                    maxLength={60}
                    pattern="[A-Za-z0-9][A-Za-z0-9._\-]*"
                    title="Letras, números, ponto e traço"
                    autoComplete="off"
                    placeholder="gerado sozinho"
                  />
                  {isCase && (
                    <PickField
                      label="Segunda cor"
                      list={list.color}
                      value={l.attrs.color2 ?? ""}
                      onChange={(c) => change(l.key, { attrs: { ...l.attrs, color2: c || undefined } })}
                      maxLength={40}
                    />
                  )}
                  {l.attrs.design === "estampada" && (
                    <>
                      <TextField
                        label="Código da arte"
                        value={l.attrs.printCode ?? ""}
                        onChange={(c) => change(l.key, { attrs: { ...l.attrs, printCode: c || undefined } })}
                        maxLength={60}
                        autoComplete="off"
                      />
                      <PickField
                        label="Tema"
                        list={list.theme}
                        value={l.attrs.theme ?? ""}
                        onChange={(c) => change(l.key, { attrs: { ...l.attrs, theme: c || undefined } })}
                        maxLength={60}
                        placeholder="Flores"
                      />
                    </>
                  )}
                  <DetailFields d={l.details} set={(c) => change(l.key, { details: { ...l.details, ...c } })} suppliers={list.supplier} />
                  {me.costs && <NumberField label="Custo (R$)" value={l.cost} onChange={(cost) => change(l.key, { cost })} max={999999} decimal="price" />}
                </div>
              </details>
              {lines.length > 1 && (
                <button type="button" className="text-btn" onClick={() => setLines((x) => x.filter((y) => y.key !== l.key))}>
                  Tirar linha {i + 1}
                </button>
              )}
            </fieldset>
          ))}
          <div className="sheet-do">
            <button
              type="button"
              className="btn"
              onClick={() =>
                touch(setLines)([
                  ...lines,
                  // código e foto são de cada peça: não vão na cópia
                  fresh({ ...lines.at(-1)!, key: keys++, sku: "", photos: [], join: false, details: { ...lines.at(-1)!.details, barcode: null, package_code: null } }),
                ])
              }
            >
              Copiar linha anterior
            </button>
            <button type="button" className="btn" onClick={() => touch(setLines)([...lines, fresh({ place: lines.at(-1)!.place, price: lines.at(-1)!.price })])}>
              Linha em branco
            </button>
          </div>
        </>
      )}
    </FormDialog>
  );
}
