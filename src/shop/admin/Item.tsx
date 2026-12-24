"use client";
import { useState } from "react";
import { money, type Kind } from "@/lib/catalog";
import { fields, type Attrs } from "@/lib/goods";
import { dateBr, today } from "@/lib/product";
import type { Fit, Item, Movement, Reservation, StockProduct } from "./backend";
import { AreaField, NumberField, PhotosField, PickField, Radios, SelectField, Sure, TextField } from "./fields";
import { FormDialog } from "./FormDialog";
import { usePanel } from "./Panel";
import { DesignFields, FitsField, History, KindFields, PlaceField, proofs, useOp, usePlace } from "./parts";
import { heldOf, lists, titleOf, type StockData } from "./rows";
import { Picture, PlainDialog, type Open } from "./Stock";

type Act = "" | "entrada" | "saida" | "reserva" | "transferir" | "ajuste" | "pendente";
type Props = { stock: StockData; sku: string; go: (o: Open) => void; onClose: () => void };

export function ItemPanel({ stock, sku, go, onClose }: Props) {
  const p = stock.products.find((p) => p.variants.some((v) => v.sku === sku));
  const v = p?.variants.find((v) => v.sku === sku);
  const [editing, setEditing] = useState(false);
  if (!p || !v)
    return (
      <PlainDialog label="Item não encontrado" onClose={onClose}>
        <p>Ele pode ter sido retirado por outra pessoa.</p>
      </PlainDialog>
    );
  if (editing) return <ItemEdit stock={stock} p={p} v={v} onClose={() => setEditing(false)} />;
  return <Detail {...{ stock, p, v, go, onClose }} onEdit={() => setEditing(true)} />;
}

function Detail({ stock, p, v, go, onClose, onEdit }: Omit<Props, "sku"> & { p: StockProduct; v: Item; onEdit: () => void }) {
  const { api, act, refresh, me, note } = usePanel();
  const { name, note: about } = titleOf(p, v, stock);
  const [doing, setDoing] = useState<Act>("");
  const [old] = useState(note);
  const op = useOp();
  const loose = v.to_classify?.qty ?? 0;
  const phone = p.kind === "phone";
  const held = heldOf(v);
  const place = (id: number) => stock.places.find((l) => l.id === id)!;
  const demo = v.stock_levels.some((l) => place(l.location_id).demo);
  const d = v.variant_details;
  const move = (body: object, done: string) =>
    act(async () => {
      await api.run("stock_move", op.now(), { sku: v.sku, ...body });
      op.renew();
      await refresh();
    }, done);
  const settle = (r: Reservation, action: "venda" | "cancelar", location?: number) =>
    move({ action, reservation: r.id, location }, action === "venda" ? `Venda registrada: ${r.qty} de ${name}.` : "Reserva cancelada: a peça voltou ao disponível.");
  const facts: [string, React.ReactNode][] = [
    ["SKU", v.sku],
    ["Preço", money(v.price)],
    ["Custo", me.costs && v.variant_costs ? money(v.variant_costs.cost) : null],
    ["Código de barras", d?.barcode],
    [
      "Encaixe",
      v.variant_fits.map((f) => `${stock.models.find((m) => m.id === f.model_id)?.name}${f.detail ? ` (${f.detail})` : ""}: ${proofs[f.proof].toLowerCase()}`).join("; "),
    ],
    ["Código da arte", v.attrs?.printCode],
    ["Tema", v.attrs?.theme],
    ["Recursos", v.attrs?.features?.join(", ")],
    ["Marca", [v.attrs?.maker, v.attrs?.line].filter(Boolean).join(" ")],
    ["Procedência", v.attrs?.origin],
    ["Fornecedor", [d?.supplier, d?.supplier_ref].filter(Boolean).join(", ")],
    ["Código da embalagem", d?.package_code],
    ["Estoque mínimo", d?.min_stock ?? null],
    ["Notas da equipe", d?.notes],
  ];
  const tabs: [Act, string][] = [
    ["saida", "Dar baixa"],
    ["entrada", "Dar entrada"],
    ["reserva", "Reservar"],
    ["transferir", "Transferir"],
    ["ajuste", "Ajustar"],
  ];

  return (
    <PlainDialog label={name} onClose={onClose}>
      <div className="item-top">
        <span className="stock-pic">
          <Picture p={p} v={v} photo={v.photos?.[0]} />
        </span>
        <p>{about || p.brand}</p>
      </div>
      {!v.ready && <p className="gone">Fora do site até confirmar {v.attrs?.design === "conferir" ? "o desenho" : "o encaixe"}.</p>}

      {loose > 0 && (
        <section className="loose">
          <h3>{loose} a identificar</h3>
          <p>
            {v.to_classify!.demo ? "Saldo de demonstração. " : ""}
            {phone ? "Cada aparelho entra com cor, estado e IMEI." : "Separe por modelo, cor e desenho. O que sair daqui entra na variação certa, na mesma operação."}
          </p>
          <div className="sheet-do">
            <button
              type="button"
              className="btn btn-green"
              onClick={() =>
                go(
                  phone
                    ? { kind: "aparelho", start: { model: p.model_id ?? "", product: p.id, from: v.sku, gb: v.gb ?? undefined } }
                    : { kind: "lote", category: p.brand as Kind, from: v.sku },
                )
              }
            >
              {phone ? "Identificar um aparelho" : "Identificar peças"}
            </button>
            <button type="button" className="btn" aria-expanded={doing === "pendente"} onClick={() => setDoing(doing === "pendente" ? "" : "pendente")}>
              Corrigir contagem
            </button>
          </div>
          {doing === "pendente" && <Move key="p" stock={stock} v={v} act="pendente" onDone={() => setDoing("")} send={move} />}
        </section>
      )}

      {!phone && (!loose || v.stock_levels.length > 0) && (
        <>
          <dl className="numbers">
            <div>
              <dt>Disponível</dt>
              <dd>{v.stock}</dd>
            </div>
            <div>
              <dt>Reservado</dt>
              <dd>{held}</dd>
            </div>
            <div>
              <dt>Na loja</dt>
              <dd>{v.stock + held}</dd>
            </div>
          </dl>
          {v.stock_levels.length > 0 && (
            <ul className="levels">
              {v.stock_levels.map((l) => (
                <li key={l.location_id}>
                  <span>{place(l.location_id).name}</span> <b>{l.qty}</b>
                </li>
              ))}
            </ul>
          )}
          {demo && <p className="fine-note">Este saldo é de demonstração. A primeira entrada ou contagem real toma o lugar dele.</p>}
          <div className="actions" role="group" aria-label="Movimentar">
            {tabs.map(([a, text]) => (
              <button
                key={a}
                type="button"
                className={a === "saida" ? "btn btn-green" : "btn"}
                aria-expanded={doing === a}
                disabled={a === "saida" || a === "reserva" ? v.stock <= 0 || demo : a === "transferir" && (!v.stock_levels.length || demo)}
                onClick={() => setDoing(doing === a ? "" : a)}
              >
                {text}
              </button>
            ))}
          </div>
          {doing && doing !== "pendente" && <Move key={doing} stock={stock} v={v} act={doing} onDone={() => setDoing("")} send={move} />}
        </>
      )}
      {note.bad && note !== old && note.text && (
        <p role="alert" className="bad">
          {note.text}
        </p>
      )}

      {v.reservations.length > 0 && !phone && (
        <section>
          <h3>Reservas</h3>
          <ul className="records">
            {v.reservations.map((r) => (
              <li key={r.id}>
                <div>
                  <b>
                    {r.qty} para {r.customer || "cliente sem nome"}
                  </b>
                  <small>
                    {r.until ? `até ${dateBr(r.until)}, ` : ""}por {r.by_email}
                  </small>
                </div>
                <div className="record-do">
                  {v.stock_levels.map((l) => (
                    <Sure
                      key={l.location_id}
                      ask={v.stock_levels.length > 1 ? `Vender, saindo de ${place(l.location_id).name}` : "Vender"}
                      sure="Confirmar venda"
                      onYes={() => settle(r, "venda", l.location_id)}
                    />
                  ))}
                  <Sure ask="Cancelar reserva" sure="Confirmar: cancelar" onYes={() => settle(r, "cancelar")} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className="facts">
        {facts.map(
          ([k, x]) =>
            x !== null &&
            x !== undefined &&
            x !== "" && (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{x}</dd>
              </div>
            ),
        )}
      </dl>
      {!phone && (
        <div className="sheet-do">
          <button type="button" className="btn" onClick={onEdit}>
            Editar descrição
          </button>
          <button type="button" className="btn" onClick={() => go({ kind: "lote", category: p.brand as Kind, like: v.sku })}>
            Adicionar variação
          </button>
        </div>
      )}
      <History
        stock={stock}
        of={{ sku: v.sku }}
        version={`${v.stock}${held}${loose}`}
        onReturn={
          phone
            ? undefined
            : (m: Movement) => void move({ action: "devolucao", sale: m.id, qty: 1, reason: "Devolução do cliente" }, "Devolução registrada: 1 peça voltou ao estoque.")
        }
      />
    </PlainDialog>
  );
}

const outs = [
  ["venda", "Venda"],
  ["baixa", "Perda, defeito ou uso na loja"],
] as const;
function Move({
  stock,
  v,
  act: what,
  onDone,
  send,
}: {
  stock: StockData;
  v: Item;
  act: Exclude<Act, "">;
  onDone: () => void;
  send: (body: object, done: string) => Promise<boolean>;
}) {
  const where = usePlace(stock);
  const { act } = usePanel();
  const name = (id: number) => stock.places.find((l) => l.id === id)?.name ?? "";
  const [qty, setQty] = useState<number | null>(what === "ajuste" || what === "pendente" ? null : 1);
  const [out, setOut] = useState<"venda" | "baixa">("venda");
  const [from, setFrom] = useState(String(v.stock_levels.length === 1 ? v.stock_levels[0].location_id : ""));
  const [to, setTo] = useState(
    what === "transferir" || !v.stock_levels.length || stock.places.find((l) => l.id === v.stock_levels[0].location_id)?.demo ? "" : name(v.stock_levels[0].location_id),
  );
  const [reason, setReason] = useState("");
  const [customer, setCustomer] = useState("");
  const [until, setUntil] = useState("");
  const [busy, setBusy] = useState(false);
  const leaves = what === "saida" || what === "transferir";
  const max =
    what === "entrada" || what === "ajuste" || what === "pendente" ? 9999 : what === "transferir" ? (v.stock_levels.find((l) => l.location_id === +from)?.qty ?? 9999) : v.stock;
  const must = what === "ajuste" || what === "pendente" || (what === "saida" && out === "baixa");
  const button = {
    entrada: "Dar entrada",
    saida: out === "venda" ? "Registrar venda" : "Registrar baixa",
    reserva: "Reservar",
    transferir: "Transferir",
    ajuste: "Salvar contagem",
    pendente: "Salvar contagem",
  }[what];

  return (
    <form
      className="move"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const n = qty!;
        const plural = n === 1 ? "peça" : "peças";
        let ok = false;
        if (what === "saida")
          ok = await send(
            { action: out, qty: n, location: +from, reason },
            out === "venda" ? `Venda registrada: saiu ${n} de ${name(+from)}.` : `Baixa registrada: ${n} ${plural}.`,
          );
        else if (what === "reserva") ok = await send({ action: "reserva", qty: n, customer, until: until || null, reason }, `${n} ${plural} em reserva.`);
        else if (what === "pendente") ok = await send({ action: "ajuste-pendente", count: n, reason }, `A identificar: ${n}.`);
        else {
          let id = 0;
          ok = await act(async () => void (id = await where(to)));
          if (ok && what === "entrada") ok = await send({ action: "entrada", qty: n, location: id, reason }, `Entrada registrada: ${n} ${plural} em ${to}.`);
          else if (ok && what === "transferir") ok = await send({ action: "transferir", qty: n, location: +from, to: id, reason }, `${n} ${plural} de ${name(+from)} para ${to}.`);
          else if (ok) ok = await send({ action: "ajuste", count: n, location: id, reason }, `Contagem salva: ${n} em ${to}.`);
        }
        setBusy(false);
        if (ok) onDone();
      }}
    >
      {what === "saida" && <Radios legend="Motivo da saída" name="saida" value={out} list={outs} onPick={setOut} />}
      <div className="fields">
        <NumberField
          label={what === "ajuste" ? "Quantas peças há neste local" : what === "pendente" ? "Quantas faltam identificar" : "Quantidade"}
          value={qty}
          onChange={setQty}
          min={what === "ajuste" || what === "pendente" ? 0 : 1}
          max={max}
          required
        />
        {leaves && (
          <SelectField label={what === "transferir" ? "De" : "Sai de"} value={from} onChange={setFrom} required>
            <option value="">Escolha</option>
            {v.stock_levels.map((l) => (
              <option key={l.location_id} value={l.location_id}>
                {name(l.location_id)} ({l.qty})
              </option>
            ))}
          </SelectField>
        )}
        {(what === "entrada" || what === "ajuste" || what === "transferir") && (
          <PlaceField stock={stock} value={to} onChange={setTo} label={what === "transferir" ? "Para" : "Local"} />
        )}
        {what === "reserva" && (
          <>
            <TextField label="Cliente" value={customer} onChange={setCustomer} maxLength={80} autoComplete="off" placeholder="primeiro nome" />
            <TextField label="Guardar até" type="date" min={today()} value={until} onChange={setUntil} hint="Depois da data, a reserva continua até alguém cancelar." />
          </>
        )}
        {what !== "reserva" && (
          <TextField
            label={must ? "Motivo" : "Observação"}
            value={reason}
            onChange={setReason}
            required={must}
            minLength={must ? 3 : undefined}
            maxLength={200}
            autoComplete="off"
            placeholder={must ? undefined : "opcional"}
          />
        )}
      </div>
      <button className="btn btn-green" disabled={busy}>
        {busy ? "Salvando" : button}
      </button>
    </form>
  );
}

/** muda como a peça é descrita; quantidade não aparece aqui de propósito */
function ItemEdit({ stock, p, v, onClose }: { stock: StockData; p: StockProduct; v: Item; onClose: () => void }) {
  const { api, act, refresh, me } = usePanel();
  const kind = p.brand as Kind;
  const list = lists(stock);
  const [attrs, setAttrs] = useState<Attrs>(v.attrs ?? {});
  const [color, setColor] = useState(v.color ?? "");
  const [fits, setFits] = useState<Fit[]>(v.variant_fits);
  const [proof, setProof] = useState<string>(v.variant_fits[0]?.proof ?? "");
  const [photos, setPhotos] = useState(v.photos ?? []);
  const [price, setPrice] = useState<number | null>(v.price);
  const [cost, setCost] = useState<number | null>(v.variant_costs?.cost ?? null);
  const [d, setD] = useState(v.variant_details ?? { barcode: null, supplier: null, supplier_ref: null, package_code: null, min_stock: null, notes: "" });
  const [dirty, setDirty] = useState(false);
  const touch =
    <T,>(set: (v: T) => void) =>
    (v: T) => (setDirty(true), set(v));
  const setDetail = (c: Partial<typeof d>) => (setDirty(true), setD({ ...d, ...c }));
  const isCase = kind === "Capinhas";
  return (
    <FormDialog
      label={`Editar ${v.sku}`}
      dirty={dirty}
      onClose={onClose}
      onSave={() =>
        act(async () => {
          await api.saveVariant({
            sku: v.sku,
            attrs,
            color,
            fits: fits.map((f) => ({ model: f.model_id, proof: f.proof, detail: f.detail })),
            photos,
            details: d,
            price,
            ...(me.costs ? { cost } : {}),
          });
          await refresh();
        }, "Descrição salva. O saldo não mudou.")
      }
    >
      <p>Aqui muda só a descrição. O SKU, o saldo e o histórico continuam os mesmos.</p>
      {fields[kind].fits && <FitsField stock={stock} value={fits} onChange={touch(setFits)} proof={proof} onProof={touch(setProof)} />}
      <KindFields stock={stock} kind={kind} attrs={attrs} onChange={touch(setAttrs)} />
      <div className="fields">
        <PickField label="Cor" list={list.color} value={color} onChange={touch(setColor)} required={isCase} maxLength={40} />
        {isCase && <DesignFields stock={stock} attrs={attrs} onChange={touch(setAttrs)} />}
        <NumberField label="Preço (R$)" value={price} onChange={touch(setPrice)} min={0.01} max={999999} decimal="price" required />
      </div>
      <PhotosField
        label={attrs.design === "estampada" ? `Foto da estampa ${attrs.print ?? ""}` : "Fotos"}
        value={photos}
        onChange={touch(setPhotos)}
        hint="A foto precisa ser desta variação: o cliente escolhe por ela."
      />
      <details className="more">
        <summary>Mais detalhes</summary>
        <KindFields stock={stock} kind={kind} attrs={attrs} onChange={touch(setAttrs)} advanced />
        <div className="fields">
          {isCase && (
            <PickField
              label="Segunda cor"
              list={list.color}
              value={attrs.color2 ?? ""}
              onChange={(color2) => (setDirty(true), setAttrs({ ...attrs, color2: color2 || undefined }))}
              maxLength={40}
            />
          )}
          {attrs.design === "estampada" && (
            <>
              <TextField
                label="Código da arte"
                value={attrs.printCode ?? ""}
                onChange={(printCode) => (setDirty(true), setAttrs({ ...attrs, printCode: printCode || undefined }))}
                maxLength={60}
              />
              <PickField
                label="Tema"
                list={list.theme}
                value={attrs.theme ?? ""}
                onChange={(theme) => (setDirty(true), setAttrs({ ...attrs, theme: theme || undefined }))}
                maxLength={60}
              />
            </>
          )}
          <DetailFields d={d} set={setDetail} suppliers={list.supplier} />
          {me.costs && <NumberField label="Custo (R$)" value={cost} onChange={touch(setCost)} max={999999} decimal="price" hint="Só aparece para quem tem permissão." />}
        </div>
        <AreaField label="Notas da equipe" value={d.notes} onChange={(notes) => setDetail({ notes })} max={500} />
      </details>
    </FormDialog>
  );
}

type D = NonNullable<Item["variant_details"]>;
export function DetailFields({ d, set, suppliers }: { d: D; set: (c: Partial<D>) => void; suppliers: string[] }) {
  return (
    <>
      <TextField
        label="Código de barras"
        value={d.barcode ?? ""}
        onChange={(barcode) => set({ barcode: barcode || null })}
        pattern="[0-9A-Za-z\-]{4,32}"
        title="4 a 32 letras, números ou traço"
        inputMode="numeric"
        autoComplete="off"
        hint="Só o que está na embalagem."
      />
      <NumberField label="Estoque mínimo" value={d.min_stock} onChange={(min_stock) => set({ min_stock })} max={9999} placeholder="sem aviso" />
      <PickField label="Fornecedor" list={suppliers} value={d.supplier ?? ""} onChange={(supplier) => set({ supplier: supplier || null })} maxLength={80} />
      <TextField
        label="Referência do fornecedor"
        value={d.supplier_ref ?? ""}
        onChange={(supplier_ref) => set({ supplier_ref: supplier_ref || null })}
        maxLength={60}
        autoComplete="off"
      />
      <TextField
        label="Código da embalagem"
        value={d.package_code ?? ""}
        onChange={(package_code) => set({ package_code: package_code || null })}
        maxLength={60}
        autoComplete="off"
      />
    </>
  );
}
