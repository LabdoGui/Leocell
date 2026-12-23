"use client";
import { useState } from "react";
import { flushSync } from "react-dom";
import { accessories, brands, money, phones, slugify, storage } from "@/lib/catalog";
import { resetEdits, setCredit, setEdit, useCatalog } from "@/lib/edits";
import { Qr, qrTarget } from "./Qr";
import { ShopHeader } from "./ShopHeader";

type Row = { sku: string; group: string; name: string; short: string; slug: string; price: number; stock: number };
const rows: Row[] = [
  ...phones.flatMap((p) =>
    p.variants.map((v) => ({ sku: v.sku, group: p.brand as string, name: `${p.name} ${storage(v.gb)}`, short: p.name, slug: p.slug, price: v.price, stock: v.stock })),
  ),
  ...accessories.map((a) => ({ sku: a.slug, group: "Acessórios", name: a.name, short: a.name, slug: a.slug, price: a.price, stock: a.stock })),
];
const groups = ["Todos", ...brands, "Acessórios"];
const typed = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2 });
const parse = (s: string) => Number(s.replace(/[^\d,]/g, "").replace(",", "."));

export function Manage() {
  const { items, credit } = useCatalog();
  const [group, setGroup] = useState("Todos");
  const [query, setQuery] = useState("");
  const [said, setSaid] = useState("");
  const [sure, setSure] = useState(false);

  const words = slugify(query).split("-").filter(Boolean);
  const list = rows.filter((r) => (group === "Todos" || r.group === group) && words.every((w) => slugify(r.name).includes(w)));
  const changed = rows.filter((r) => items[r.sku]);
  const products = [...new Map(list.map((r) => [r.slug, r])).values()];
  /** as etiquetas só são desenhadas na hora de imprimir */
  const [labels, setLabels] = useState<Row[]>([]);
  const printLabels = () => {
    let went = false;
    addEventListener("beforeprint", () => (went = true), { once: true });
    flushSync(() => setLabels(products));
    print();
    setTimeout(() => went || setSaid("A impressão não abriu neste navegador. Abra esta página no computador da loja."), 800);
  };

  const copy = async () => {
    const text = changed
      .map((r) => {
        const e = items[r.sku];
        return `${r.name}: ${[e.price !== undefined && `preço ${money(e.price)}`, e.stock !== undefined && `estoque ${e.stock}`, e.hidden && "fora do site"].filter(Boolean).join(", ")}`;
      })
      .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setSaid("Alterações copiadas.");
    } catch {
      setSaid("O navegador não deixou copiar. Selecione e copie pela tabela.");
    }
  };

  return (
    <div className="shop manage" data-look="acessorios">
      <div className="wash" data-look="acessorios" />
      <ShopHeader page="gerenciar" />
      <main>
        <h1 className="title">
          <span>Preço e</span> <span>estoque.</span>
        </h1>
        <p className="lead">
          Mude um valor e ele já vale no catálogo, <b>só neste navegador</b>. Para todos os clientes verem, falta o painel com banco de dados, da Fase 4.
        </p>

        <div className="manage-credit">
          <label>
            Máximo de parcelas
            <input inputMode="numeric" value={credit.max} onChange={(e) => setCredit({ ...credit, max: Math.min(24, Math.max(1, parse(e.target.value) || 1)) })} />
          </label>
          <Rate value={credit.rate} onSave={(rate) => setCredit({ ...credit, rate })} />
        </div>

        <div className="tabs" role="group" aria-label="Marca">
          {groups.map((g) => (
            <button key={g} type="button" className="tab" aria-pressed={g === group} onClick={() => setGroup(g)}>
              {g}
            </button>
          ))}
        </div>
        <div className="manage-bar">
          <div className="search">
            <label htmlFor="busca">Procurar</label>
            <input id="busca" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
          </div>
          <div className="manage-do">
            <button type="button" className="btn" disabled={!changed.length} onClick={copy}>
              Copiar alterações ({changed.length})
            </button>
            <button type="button" className="btn btn-soft" onClick={printLabels}>
              Imprimir QR Codes ({products.length})
            </button>
            <button
              type="button"
              className="text-btn"
              disabled={!changed.length}
              onBlur={() => setSure(false)}
              onClick={() => (sure ? (resetEdits(), setSure(false), setSaid("Tudo voltou ao original.")) : setSure(true))}
            >
              {sure ? "Confirmar: desfazer tudo" : "Desfazer tudo"}
            </button>
          </div>
        </div>
        <p role="status" className="said">
          {said}
        </p>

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
            {list.map((r) => {
              const e = items[r.sku] ?? {};
              const stock = e.stock ?? r.stock;
              const save = (n: number) => setEdit(r.sku, { stock: Math.min(999, Math.max(0, n)) }, r);
              return (
                <tr key={r.sku} data-changed={!!items[r.sku] || undefined} data-off={e.hidden}>
                  <th scope="row">{r.name}</th>
                  <td>
                    <Price key={e.price ?? r.price} value={e.price ?? r.price} label={`Preço de ${r.name}`} onSave={(price) => setEdit(r.sku, { price }, r)} />
                  </td>
                  <td>
                    <div className="step">
                      <button type="button" aria-label={`Tirar uma unidade de ${r.name}`} disabled={stock <= 0} onClick={() => save(stock - 1)}>
                        −
                      </button>
                      <input inputMode="numeric" aria-label={`Estoque de ${r.name}`} value={stock} onChange={(ev) => save(parse(ev.target.value) || 0)} />
                      <button type="button" aria-label={`Somar uma unidade de ${r.name}`} onClick={() => save(stock + 1)}>
                        +
                      </button>
                    </div>
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      className="switch"
                      aria-label={`Mostrar ${r.name} no site`}
                      checked={!e.hidden}
                      onChange={(ev) => setEdit(r.sku, { hidden: !ev.target.checked }, r)}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </main>

      <div className="labels" aria-hidden>
        {labels.map((r) => (
          <div key={r.slug}>
            <Qr value={qrTarget(r.slug, r.short)} label={r.short} />
            <b>{r.short}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

/** grava ao sair do campo ou no Enter; valor inválido volta ao anterior */
function Price({ value, label, onSave }: { value: number; label: string; onSave: (v: number) => void }) {
  const [text, setText] = useState(typed(value));
  const done = () => {
    const v = parse(text);
    if (v > 0 && v < 1e6) onSave(Math.round(v * 100) / 100);
    setText(typed(v > 0 && v < 1e6 ? v : value));
  };
  return (
    <input
      className="money"
      inputMode="decimal"
      aria-label={label}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
    />
  );
}

function Rate({ value, onSave }: { value: number | null; onSave: (v: number | null) => void }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <label>
      Juros ao mês (%)
      <input
        inputMode="decimal"
        placeholder="não informado"
        value={text ?? (value === null ? "" : typed(value))}
        onChange={(e) => {
          setText(e.target.value);
          const v = parse(e.target.value);
          onSave(e.target.value.trim() === "" || Number.isNaN(v) ? null : Math.min(20, v));
        }}
        onBlur={() => setText(null)}
      />
    </label>
  );
}
