"use client";
import { useState } from "react";
import { slugify, storage } from "@/lib/catalog";
import { covered, dateBr, span, today, type Settings } from "@/lib/product";
import type { Warranty } from "./backend";
import { NumberField, Sure, TextField } from "./fields";
import { FormDialog } from "./FormDialog";
import { usePanel } from "./Panel";
import { linesOf } from "./Products";

const daysTo = (iso: string) => Math.round((Date.parse(iso) - Date.parse(today())) / 864e5);
const terms = [
  ["warranty_new", "Aparelho novo"],
  ["warranty_used", "Aparelho seminovo"],
  ["warranty_accessory", "Acessório"],
] as const;

export function Warranties() {
  const { api, data, act, refresh } = usePanel();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Warranty | "new" | null>(null);

  const words = slugify(query).split("-").filter(Boolean);
  const list = data.warranties
    .filter((w) => words.every((x) => slugify(`${w.customer} ${w.product} ${w.imei} ${w.phone}`).includes(x)))
    .sort((a, b) => Number(a.ends_on < today()) - Number(b.ends_on < today()) || (a.ends_on < today() ? b.ends_on.localeCompare(a.ends_on) : a.ends_on.localeCompare(b.ends_on)));
  const state = (w: Warranty) => {
    const n = daysTo(w.ends_on);
    return n < 0 ? `Venceu em ${dateBr(w.ends_on)}` : n === 0 ? "Vence hoje" : `Vale até ${dateBr(w.ends_on)}, ${n === 1 ? "falta 1 dia" : `faltam ${n} dias`}`;
  };

  return (
    <>
      <div className="manage-bar">
        <div className="search">
          <label htmlFor="busca">Procurar por cliente, aparelho ou IMEI</label>
          <input id="busca" type="search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" />
        </div>
        <div className="manage-do">
          <button type="button" className="btn btn-green" onClick={() => setOpen("new")}>
            Registrar garantia
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <p className="nothing">
          {data.warranties.length ? "Nada com essa busca." : "Nenhuma garantia registrada. Registre na hora da venda e encontre depois pelo nome do cliente ou pelo IMEI."}
        </p>
      ) : (
        <ul className="records">
          {list.map((w) => (
            <li key={w.id} data-off={w.ends_on < today()}>
              <div>
                <b>{w.product}</b>
                <p>
                  {w.customer}
                  {w.imei && `, IMEI ${w.imei}`}
                </p>
                <small data-soon={daysTo(w.ends_on) >= 0 && daysTo(w.ends_on) <= 15}>{state(w)}</small>
              </div>
              <div className="record-do">
                {w.phone && (
                  <a className="text-btn" target="_blank" rel="noopener" href={`https://wa.me/${w.phone.replace(/\D/g, "").replace(/^(?=\d{10,11}$)/, "55")}`}>
                    WhatsApp<span className="sr-only"> de {w.customer}</span>
                  </a>
                )}
                <button type="button" className="text-btn" onClick={() => setOpen(w)}>
                  Abrir<span className="sr-only"> garantia de {w.customer}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Terms />
      {open && (
        <Form
          w={open === "new" ? null : open}
          onClose={() => setOpen(null)}
          onSave={(w) =>
            act(async () => {
              await api.saveWarranty(w);
              await refresh();
            }, "Garantia salva.")
          }
          onDelete={(id) =>
            act(async () => {
              await api.deleteWarranty(id);
              await refresh();
            }, "Garantia excluída.")
          }
        />
      )}
    </>
  );
}

/** prazos que aparecem na ficha de cada produto do site */
function Terms() {
  const { api, data, act, refresh } = usePanel();
  const [t, setT] = useState<Pick<Settings, (typeof terms)[number][0]>>(data.settings);
  return (
    <form
      className="box box-wide"
      onSubmit={(e) => {
        e.preventDefault();
        void act(async () => {
          await api.setSettings({ warranty_new: t.warranty_new, warranty_used: t.warranty_used, warranty_accessory: t.warranty_accessory });
          await refresh();
        }, "Prazos salvos.");
      }}
    >
      <h2>Prazo padrão, em dias</h2>
      <p>Aparece na ficha de cada produto no site. Vazio, o site não fala em garantia. Um produto pode ter prazo próprio, na ficha dele.</p>
      <div className="fields">
        {terms.map(([k, label]) => (
          <NumberField
            key={k}
            label={label}
            value={t[k]}
            onChange={(v) => setT((old) => ({ ...old, [k]: v }))}
            max={3650}
            placeholder="não informado"
            hint={t[k] ? `No site: ${span(t[k])}` : undefined}
          />
        ))}
      </div>
      <button className="btn">Salvar prazos</button>
    </form>
  );
}

type Draft = Omit<Warranty, "id" | "ends_on" | "days"> & { days: number | null };
function Form({
  w,
  onSave,
  onDelete,
  onClose,
}: {
  w: Warranty | null;
  onSave: (w: Omit<Warranty, "ends_on" | "id"> & { id?: number }) => Promise<boolean>;
  onDelete: (id: number) => Promise<boolean>;
  onClose: () => void;
}) {
  const { data } = usePanel();
  const [d, setD] = useState<Draft>(w ?? { customer: "", phone: "", product: "", imei: "", sold_on: today(), days: null, notes: "" });
  const [dirty, setDirty] = useState(false);
  /** muda quando o prazo é preenchido sozinho, para o campo mostrar */
  const [filled, setFilled] = useState(0);
  const set = (change: Partial<Draft>) => (setDirty(true), setD((old) => ({ ...old, ...change })));
  const names = data.products.flatMap((p) =>
    p.kind === "phone"
      ? [...new Set(p.variants.map((v) => `${p.name} ${storage(v.gb!)}`))].map((name) => ({ p, name }))
      : linesOf(p, data.stock).map((l) => ({ p, name: l.name.slice(0, 120) })),
  );
  const pick = (product: string) => {
    const p = names.find((n) => n.name === product)?.p;
    const days = p && !w ? covered(p, data.settings) || null : null;
    set({ product, ...(days ? { days } : {}) });
    if (days) setFilled((n) => n + 1);
  };
  return (
    <FormDialog
      label={w ? "Garantia" : "Registrar garantia"}
      dirty={dirty}
      onClose={onClose}
      onSave={() =>
        onSave({
          customer: d.customer.trim(),
          phone: d.phone.trim(),
          product: d.product.trim(),
          imei: d.imei.trim(),
          sold_on: d.sold_on,
          days: d.days!,
          notes: d.notes.trim(),
          ...(w && { id: w.id }),
        })
      }
    >
      <div className="fields">
        <TextField label="Cliente" value={d.customer} onChange={(customer) => set({ customer })} required maxLength={80} autoComplete="off" />
        <TextField label="WhatsApp do cliente" type="tel" value={d.phone} onChange={(phone) => set({ phone })} maxLength={30} placeholder="opcional" autoComplete="off" />
      </div>
      <TextField label="Produto" value={d.product} onChange={pick} required maxLength={120} list="vendidos" autoComplete="off" />
      <datalist id="vendidos">
        {names.map((n) => (
          <option key={n.name} value={n.name} />
        ))}
      </datalist>
      <TextField label="IMEI ou número de série" value={d.imei} onChange={(imei) => set({ imei })} maxLength={40} placeholder="opcional" autoComplete="off" />
      <div className="fields">
        <TextField label="Data da venda" type="date" value={d.sold_on} max={today()} onChange={(sold_on) => set({ sold_on })} required />
        <NumberField key={filled} label="Prazo (dias)" value={d.days} onChange={(days) => set({ days })} min={1} max={3650} required hint={d.days ? span(d.days) : undefined} />
      </div>
      <label className="field">
        Observações
        <textarea rows={3} maxLength={500} value={d.notes} onChange={(e) => set({ notes: e.target.value })} />
      </label>
      <p className="fine-note">Guarde só o necessário para atender a garantia. Estes dados ficam visíveis apenas para a equipe.</p>
      {w && (
        <Sure
          ask="Excluir este registro"
          sure="Confirmar: excluir de vez"
          onYes={async () => {
            if (await onDelete(w.id)) onClose();
          }}
        />
      )}
    </FormDialog>
  );
}
