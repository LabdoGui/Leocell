"use client";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { brands, money, slugify, storage } from "@/lib/catalog";
import { configName, onOffer, type Product, type VariantRow } from "@/lib/product";
import { Qr, qrTarget } from "../Qr";
import { Editor } from "./Editor";
import { Cell } from "./fields";
import { usePanel } from "./Panel";
import { titleOf, type StockData } from "./rows";

const all = "Todos";
const extras = "Acessórios";
/** preço, oferta e "no site" iguais em todas as cores: uma linha só, para mudar tudo de uma vez */
export type SaleLine = { key: string; p: Product; v: VariantRow; skus: string[]; text: string; name: string; stock: number; pending: boolean };
export function linesOf(p: Product, stock: StockData | null): SaleLine[] {
  const full = stock?.products.find((x) => x.id === p.id);
  if (p.kind === "accessory")
    return p.variants
      .filter((v) => p.variants.length === 1 || v.pending || v.stock > 0 || Object.keys(v.attrs ?? {}).length)
      .map((v) => {
        const item = full?.variants.find((x) => x.sku === v.sku);
        const t = item && stock && Object.keys(v.attrs ?? {}).length ? titleOf(full!, item, stock) : null;
        const text = t ? `${t.name} · ${t.note}` : [p.name, v.color].filter(Boolean).join(" ");
        return { key: v.sku, p, v, skus: [v.sku], text, name: text, stock: v.stock, pending: !!v.pending };
      });
  const groups = new Map<string, VariantRow[]>();
  for (const v of [...p.variants].sort((a, b) => (a.gb ?? 0) - (b.gb ?? 0))) {
    const k = [v.gb, v.price, v.offer_price, v.offer_until, v.active].join();
    groups.set(k, [...(groups.get(k) ?? []), v]);
  }
  return [...groups.values()].map((vs) => {
    const alone = [...groups.values()].filter((x) => x[0].gb === vs[0].gb).length === 1;
    // cores com preço diferente aparecem separadas, com o nome delas
    const colors = vs.flatMap((v) => (v.color ? [configName({ ...v, gb: null })] : []));
    const text = storage(vs[0].gb!) + (alone || !colors.length ? "" : ` ${colors.join(", ")}`);
    return {
      key: vs[0].sku,
      p,
      v: vs[0],
      skus: vs.map((v) => v.sku),
      text,
      name: `${p.name} ${text}`,
      stock: vs.reduce((n, v) => n + v.stock, 0),
      pending: vs.some((v) => v.pending),
    };
  });
}
/** nem disponível nem a identificar */
const none = (l: SaleLine) => !l.stock && !l.pending;
export const brandsOf = (list: Product[]) => {
  const own = new Set(list.filter((p) => p.kind === "phone").map((p) => p.brand));
  return [...brands.filter((b) => own.has(b)), ...[...own].filter((b) => !(brands as readonly string[]).includes(b))];
};

export function Products() {
  const { api, data, act, say, patch } = usePanel();
  const [group, setGroup] = useState(all);
  const [query, setQuery] = useState("");
  const [empty, setEmpty] = useState(false);
  const [editing, setEditing] = useState<Product | "new" | null>(null);
  const [labels, setLabels] = useState<Product[]>([]);

  const words = slugify(query).split("-").filter(Boolean);
  const inside = (g: string) => data.products.filter((p) => g === all || (p.kind === "accessory" ? extras : p.brand) === g);
  const rows = inside(group).flatMap((p) =>
    linesOf(p, data.stock).filter((r) => words.every((w) => slugify(`${p.brand} ${r.name} ${r.skus.join(" ")}`).includes(w)) && (!empty || none(r))),
  );
  const listed = [...new Set(rows.map((r) => r.p))];
  const missing = data.products.reduce((n, p) => n + linesOf(p, data.stock).filter(none).length, 0);

  const set = (skus: string[], change: Partial<VariantRow>) => {
    patch(skus, change);
    void act(() => api.setVariant(skus, change), "Salvo.");
  };
  // um clique de cada vez, na ordem: o número final é sempre o do banco
  const queue = useRef(Promise.resolve<unknown>(null));
  const waiting = useRef(0);
  const move = (v: VariantRow, delta: number) => {
    patch([v.sku], { stock: Math.max(0, v.stock + delta) });
    waiting.current++;
    queue.current = queue.current.then(() =>
      act(async () => {
        const left = await api.moveStock(v.sku, delta).finally(() => waiting.current--);
        if (!waiting.current) patch([v.sku], { stock: left });
      }, "Estoque salvo."),
    );
  };

  /** as etiquetas só são desenhadas na hora de imprimir */
  const printLabels = () => {
    let went = false;
    addEventListener("beforeprint", () => (went = true), { once: true });
    flushSync(() => setLabels(listed));
    print();
    setTimeout(() => went || say("A impressão não abriu neste navegador. Abra esta página no computador da loja.", true), 800);
  };

  return (
    <>
      <div className="manage-bar">
        <div className="search">
          <label htmlFor="busca">Procurar</label>
          <input id="busca" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="iPhone 13, película, carregador" autoComplete="off" />
        </div>
        <div className="manage-do">
          <button type="button" className="btn btn-green" onClick={() => setEditing("new")}>
            Cadastrar produto
          </button>
          <button type="button" className="btn" onClick={printLabels} disabled={!listed.length}>
            Imprimir QR Codes ({listed.length})
          </button>
        </div>
      </div>
      <div className="chips group-chips" role="group" aria-label="Mostrar">
        {[all, ...brandsOf(data.products), extras].map((g) => (
          <label key={g} className="chip">
            <input type="radio" name="grupo" checked={g === group} onChange={() => setGroup(g)} />
            <span>
              {g} ({inside(g).length})
            </span>
          </label>
        ))}
        <label className="chip">
          <input type="checkbox" checked={empty} onChange={() => setEmpty(!empty)} />
          <span>Só sem estoque ({missing})</span>
        </label>
      </div>

      {rows.length === 0 ? (
        <p className="nothing">Nenhum produto com esse filtro.</p>
      ) : (
        <table className="sheet-table">
          <thead>
            <tr>
              <th scope="col">Produto</th>
              <th scope="col">Preço (R$)</th>
              <th scope="col">Estoque</th>
              <th scope="col">No site</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ p, v, name, key, skus, stock, pending }) => (
              <tr key={key} data-off={!v.active}>
                <th scope="row">
                  <button type="button" className="open-row" onClick={() => setEditing(p)} aria-label={`Abrir ficha de ${name}`}>
                    {name}
                  </button>
                  {onOffer(v) && (
                    <a href="#ofertas" className="deal">
                      Oferta {money(v.offer_price!)}
                    </a>
                  )}
                </th>
                <td>
                  <Cell className="money" money value={v.price} label={`Preço de ${name}`} onSave={(price) => set(skus, { price })} />
                </td>
                <td>
                  {!api.demo ? (
                    <a href="#estoque" className="in-stock">
                      {stock}
                      {pending && <small>e a identificar</small>}
                    </a>
                  ) : (
                    <div className="step">
                      <button type="button" aria-label={`Tirar uma unidade de ${name}`} disabled={v.stock <= 0} onClick={() => move(v, -1)}>
                        −
                      </button>
                      <Cell className="" value={v.stock} label={`Estoque de ${name}`} onSave={(stock) => set(skus, { stock })} />
                      <button type="button" aria-label={`Somar uma unidade de ${name}`} onClick={() => move(v, 1)}>
                        +
                      </button>
                    </div>
                  )}
                </td>
                <td>
                  <input type="checkbox" className="switch" aria-label={`Mostrar ${name} no site`} checked={v.active} onChange={(e) => set(skus, { active: e.target.checked })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {editing && <Editor product={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <div className="labels" aria-hidden>
        {labels.map((p) => (
          <div key={p.id}>
            <Qr value={qrTarget(p.id, p.name)} label={p.name} />
            <b>{p.name}</b>
          </div>
        ))}
      </div>
    </>
  );
}
