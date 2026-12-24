"use client";
import { useEffect, useMemo, useState } from "react";
import { money, slugify, storage } from "@/lib/catalog";
import { options } from "@/lib/find";
import { conditions, configName, dateBr, today, type Condition } from "@/lib/product";
import type { Inspection, Item, Model, StockProduct, Unit } from "./backend";
import { guess } from "./draw";
import { AreaField, NumberField, PhotosField, PickField, Radios, SelectField, Sure, TextField } from "./fields";
import { FormDialog } from "./FormDialog";
import { usePanel } from "./Panel";
import { History, lastPlace, ModelField, PlaceField, useOp, usePlace } from "./parts";
import { lists, statusNames, unitNote, when, type StockData } from "./rows";
import { Picture, PlainDialog, type Open } from "./Stock";

export type UnitStart = { model: string; product?: string; from?: string; gb?: number; unit?: Unit };

export const tests: Record<string, string> = {
  toque: "Toque",
  tela: "Tela",
  cameras: "Câmeras",
  microfone: "Microfone",
  som: "Alto-falantes",
  biometria: "Biometria",
  botoes: "Botões",
  carga: "Carregamento",
  wifi: "Wi-Fi",
  rede: "Rede móvel",
};
const results = { "": "Não informado", aprovado: "Aprovado", reprovado: "Reprovado", "nao-testado": "Não testado", "nao-se-aplica": "Não se aplica" };
const markNames: Record<string, string> = { tela: "Riscos na tela", laterais: "Laterais", tampa: "Tampa", lentes: "Lentes" };
const batteries = [
  ["nao-informado", "Não informado"],
  ["nao-testado", "Não testado"],
  ["medido", "Medido"],
  ["nao-se-aplica", "Não se aplica"],
] as const;
const kinds = { imei1: "IMEI 1", imei2: "IMEI 2", serie: "Número de série" } as const;

/** dígito verificador do IMEI: pega erro de digitação antes de salvar */
export const validImei = (s: string) => {
  const d = s.replace(/\D/g, "");
  if (d.length !== 15) return false;
  let n = 0;
  for (let i = 0; i < 15; i++) {
    const x = +d[i] * (i % 2 ? 2 : 1);
    n += x > 9 ? x - 9 : x;
  }
  return n % 10 === 0;
};
function ImeiField({ label, value, onChange, hint }: { label: string; value: string; onChange: (v: string) => void; hint?: string }) {
  const bad = value.trim() !== "" && !validImei(value);
  return (
    <TextField
      label={label}
      value={value}
      onChange={onChange}
      inputMode="numeric"
      maxLength={20}
      autoComplete="off"
      aria-invalid={bad || undefined}
      hint={bad && value.replace(/\D/g, "").length >= 15 ? "O número não confere. Digite *#06# no aparelho para ver o IMEI." : hint}
    />
  );
}

const usedLike = (c: Condition) => c === "seminovo" || c === "recondicionado";
/** celular cujo modelo ainda não tem produto no site: nasce com o que a ficha confirma */
export function newProduct(m: Model, used: boolean, position: number) {
  const mp = Number(String(m.specs.rear ?? "").match(/(\d+) MP/)?.[1]) || null;
  return {
    id: m.id,
    kind: "phone" as const,
    brand: m.brand,
    name: m.name,
    note: "",
    art: null,
    ...guess(m.name),
    tier: "base" as const,
    inches: (m.specs.inches as number) ?? null,
    mp,
    mah: (m.specs.mah as number) ?? null,
    net: String(m.specs.network ?? "").includes("5G") ? ("5G" as const) : ("4G" as const),
    used,
    folds: m.specs.coverInches !== undefined || /dobr/i.test(String(m.specs.format ?? "")),
    warranty_days: null,
    position,
    model_id: m.id,
  };
}

export function UnitForm({ stock, start, onClose, onSaved }: { stock: StockData; start: UnitStart; onClose: () => void; onSaved: (id: number) => void }) {
  const { api, act, refresh, me, data } = usePanel();
  const op = useOp();
  const where = usePlace(stock);
  const old = start.unit;
  const oldLine = old && stock.products.flatMap((p) => p.variants).find((v) => v.sku === old.sku);
  const began = stock.products.find((p) => p.id === start.product);
  const [model, setModel] = useState(start.model);
  const [gb, setGb] = useState<number | null>(oldLine?.gb ?? start.gb ?? null);
  const [ram, setRam] = useState<number | null>(oldLine?.ram ?? null);
  const [color, setColor] = useState(oldLine?.color ?? "");
  const [other, setOther] = useState(false);
  const [sure, setSure] = useState(!!old);
  const [f, setF] = useState({
    condition: (old?.condition ?? (began?.used ? "seminovo" : "novo-lacrado")) as Condition,
    imei1: old?.unit_codes.find((c) => c.kind === "imei1")?.value ?? "",
    imei2: old?.unit_codes.find((c) => c.kind === "imei2")?.value ?? "",
    serie: old?.unit_codes.find((c) => c.kind === "serie")?.value ?? "",
    place: old ? (stock.places.find((l) => l.id === old.location_id)?.name ?? "") : lastPlace.name,
    price: null as number | null,
    unit_price: old?.price ?? null,
    battery_state: old?.battery_state ?? ("nao-informado" as Unit["battery_state"]),
    battery: old?.battery ?? null,
    battery_on: old?.battery_on ?? today(),
    cycles: old?.cycles ?? null,
    marks: old?.marks ?? ({} as Record<string, string>),
    checks: old?.checks ?? ({} as Record<string, string>),
    parts: old?.parts ?? "",
    repairs: old?.repairs ?? "",
    photos: old?.photos ?? [],
    included: old?.included ?? "",
    warranty_days: old?.warranty_days ?? null,
    note: old?.note ?? "",
    supplier: old?.unit_details?.supplier ?? "",
    customer_says: old?.unit_details?.customer_says ?? "",
    notes: old?.unit_details?.notes ?? "",
    cost: old?.unit_costs?.cost ?? null,
    hold: false,
    inspect_notes: "",
  });
  const [dirty, setDirty] = useState(false);
  const set = (c: Partial<typeof f>) => (setDirty(true), setF((x) => ({ ...x, ...c })));

  const m = stock.models.find((x) => x.id === model);
  /** o produto pode ser o novo ou o seminovo do mesmo modelo: preço e garantia são de cada um */
  const same = stock.products.filter((p) => p.kind === "phone" && (m ? p.model_id === m.id : p.id === start.product));
  const sealed = f.condition === "novo-lacrado";
  const product: StockProduct | undefined = same.find((p) => (usedLike(f.condition) ? p.used : sealed ? !p.used : p.id === start.product)) ?? same[0];
  const exact = product && !(usedLike(f.condition) && !product.used) && !(sealed && product.used) ? product : undefined;

  const sizes = [...new Set([...(m?.capacities ?? []), ...(product?.variants.flatMap((v) => v.gb ?? []) ?? [])])].sort((a, b) => a - b);
  const cfgs = m?.model_configs.filter((c) => c.gb === gb) ?? [];
  const sameText = (a: string | null, b: string) => slugify(a ?? "") === slugify(b);
  const confirmed = options(
    [],
    cfgs.map((c) => c.color),
  );
  const loose = options([], [...(m?.colors ?? []), ...(product?.variants.filter((v) => v.gb === gb).map((v) => v.color) ?? [])]).filter(
    (c) => !confirmed.some((x) => sameText(x, c)),
  );
  const known = !!color && confirmed.some((c) => sameText(c, color));
  const rams = [...new Set(cfgs.filter((c) => !c.color || !color || sameText(c.color, color)).flatMap((c) => c.ram ?? []))];
  const siblings = exact?.variants.filter((v) => v.gb === gb) ?? [];
  const sibling = siblings.find((v) => v.color && sameText(v.color, color) && (ram === null || v.ram === ram)) ?? siblings.find((v) => !v.color) ?? siblings[0];
  const list = lists(stock);
  const inspected =
    !old ||
    JSON.stringify([f.checks, f.marks, f.battery, f.battery_state, f.battery_on, f.cycles]) !==
      JSON.stringify([old.checks, old.marks, old.battery, old.battery_state, old.battery_on, old.cycles]);
  const tested = Object.keys(f.checks).length > 0 || Object.values(f.marks).some(Boolean) || f.battery_state === "medido";
  const badImei = [f.imei1, f.imei2].some((x) => x.trim() && !validImei(x));
  const coded = !!(f.imei1.trim() || f.serie.trim());
  const missing =
    !m && !began
      ? "Escolha o modelo."
      : !gb
        ? "Escolha a capacidade."
        : !color.trim()
          ? "Escolha a cor."
          : m && !known && !sure
            ? "Confirme a cor."
            : badImei
              ? "Confira o IMEI."
              : "";

  return (
    <FormDialog
      label={old ? `Editar ${old.code}` : start.from ? `Identificar: ${began?.name}` : "Entrada de celular"}
      dirty={dirty}
      save={old ? "Salvar ficha" : "Dar entrada"}
      ready={!missing}
      onClose={onClose}
      onSave={async () => {
        let id = 0;
        let status = "";
        const ok = await act(async () => {
          const location = await where(f.place);
          let pid = product?.id;
          if (!pid && m) {
            const p = newProduct(m, usedLike(f.condition), Math.min(0, ...data.products.filter((x) => x.kind === "phone" && x.brand === m.brand).map((x) => x.position)) - 1);
            // a linha só com a capacidade guarda o preço e fica fora do site
            await api.saveProduct(
              { ...p, variants: [{ sku: `${p.id}${p.used ? "-usado" : ""}-${gb}`, gb, price: f.price!, stock: 0, active: false, offer_price: null, offer_until: null }] },
              true,
            );
            pid = p.id;
          }
          const { place, price, supplier, ...rest } = f;
          const r = await api.run<{ id: number; status: string }>("save_unit", op.now(), {
            ...rest,
            id: old?.id,
            product: pid,
            gb,
            ram: ram ?? (rams.length === 1 ? rams[0] : null),
            color: color.trim(),
            confirmed: sure,
            price: sibling && !old ? null : price,
            location,
            supplier,
            // lacrado não abre para testar; medida só vale com número
            ...(sealed ? { battery_state: "nao-informado", battery: null, battery_on: null, cycles: null, marks: {}, checks: {}, parts: "", repairs: "" } : {}),
            ...(f.battery_state !== "medido" ? { battery: null, battery_on: null, cycles: null } : {}),
            marks: sealed ? {} : Object.fromEntries(Object.entries(f.marks).filter(([, v]) => v.trim())),
            from_pending: start.from ?? null,
            inspect: !sealed && tested && inspected,
            ...(me.costs ? {} : { cost: undefined }),
          });
          op.renew();
          lastPlace.name = place;
          id = r.id;
          status = r.status;
          await refresh();
        });
        if (ok) {
          onSaved(id);
          void act(
            async () => {},
            old ? "Ficha do aparelho salva." : status === "disponivel" ? "Aparelho na loja, disponível." : "Aparelho em conferência: falta IMEI ou série, ou a liberação.",
          );
        }
        return false;
      }}
    >
      {!old && !start.product && (
        <ModelField
          models={stock.models}
          value={model}
          required
          label="Modelo"
          hint="Nome, código do fabricante ou código de barras da caixa."
          onPick={(id) => {
            setDirty(true);
            setModel(id);
            setGb(null);
            setColor("");
            setSure(false);
          }}
        />
      )}
      {(m || began) && (
        <>
          <Radios
            legend="Capacidade"
            name="gb"
            value={String(gb ?? "")}
            list={sizes.map((x) => [String(x), storage(x)] as const)}
            onPick={(v) => {
              setDirty(true);
              setGb(+v);
              setRam(null);
              setSure(false);
            }}
          />
          {!sizes.length && <NumberField label="Capacidade (GB)" value={gb} onChange={setGb} min={1} max={8192} required />}
          {gb && (
            <>
              <fieldset>
                <legend>Cor</legend>
                <div className="chips">
                  {confirmed.map((c) => (
                    <label key={c} className="chip">
                      <input type="radio" name="cor" checked={!other && sameText(c, color)} onChange={() => (setDirty(true), setColor(c), setOther(false), setRam(null))} />
                      <span>{c}</span>
                    </label>
                  ))}
                  {loose.map((c) => (
                    <label key={c} className="chip" data-out>
                      <input
                        type="radio"
                        name="cor"
                        checked={!other && sameText(c, color)}
                        onChange={() => (setDirty(true), setColor(c), setOther(false), setSure(false), setRam(null))}
                      />
                      <span>
                        {c}
                        <small>a confirmar</small>
                      </span>
                    </label>
                  ))}
                  <label className="chip">
                    <input type="radio" name="cor" checked={other} onChange={() => (setDirty(true), setColor(""), setOther(true), setSure(false))} />
                    <span>Outra</span>
                  </label>
                </div>
              </fieldset>
              {other && <TextField label="Nome da cor" value={color} onChange={(c) => (setColor(c), setSure(false))} required maxLength={40} autoComplete="off" />}
              {m && color && !known && (
                <label className="check">
                  <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
                  <span>
                    Conferi na caixa ou no aparelho que existe {m.name} de {storage(gb)} nesta cor. A combinação fica guardada na ficha.
                  </span>
                </label>
              )}
              {rams.length > 1 && (
                <Radios legend="Memória RAM" name="ram" value={String(ram ?? "")} list={rams.map((x) => [String(x), `${x} GB`] as const)} onPick={(v) => setRam(+v)} />
              )}
              {!cfgs.some((c) => c.ram) && m?.brand !== "Apple" && (
                <NumberField label="RAM física (GB)" value={ram} onChange={setRam} min={1} max={64} placeholder="opcional" hint="Sem somar a RAM virtual." />
              )}
            </>
          )}
          <Radios legend="Estado" name="estado" value={f.condition} list={Object.entries(conditions) as [Condition, string][]} onPick={(condition) => set({ condition })} />
          <div className="fields">
            <ImeiField label="IMEI 1" value={f.imei1} onChange={(imei1) => set({ imei1 })} hint={coded ? undefined : "Sem IMEI nem série, o aparelho fica em conferência."} />
            <ImeiField label="IMEI 2" value={f.imei2} onChange={(imei2) => set({ imei2 })} hint="Se o aparelho tiver." />
            <TextField label="Número de série" value={f.serie} onChange={(serie) => set({ serie })} maxLength={40} autoComplete="off" />
            {old ? (
              <p className="field">
                Local: {f.place}
                <small>Muda em Transferir.</small>
              </p>
            ) : (
              <PlaceField stock={stock} value={f.place} onChange={(place) => set({ place })} />
            )}
            {gb && !sibling && !old && (
              <NumberField
                label={`Preço de ${storage(gb)} (R$)`}
                value={f.price}
                onChange={(price) => set({ price })}
                min={0.01}
                max={999999}
                decimal="price"
                required
                hint="Primeira vez desta versão."
              />
            )}
            <NumberField
              label="Preço só deste aparelho (R$)"
              value={f.unit_price}
              onChange={(unit_price) => set({ unit_price })}
              min={0.01}
              max={999999}
              decimal="price"
              placeholder={sibling ? `da versão: ${money(sibling.price)}` : "opcional"}
            />
          </div>

          {!sealed && (
            <>
              <Radios legend="Saúde da bateria" name="bateria" value={f.battery_state} list={batteries} onPick={(battery_state) => set({ battery_state })} />
              {f.battery_state === "medido" && (
                <div className="fields">
                  <NumberField label="Saúde (%)" value={f.battery} onChange={(battery) => set({ battery })} min={1} max={100} required />
                  <TextField label="Data da leitura" type="date" max={today()} value={f.battery_on ?? ""} onChange={(battery_on) => set({ battery_on })} required />
                  <NumberField label="Ciclos" value={f.cycles} onChange={(cycles) => set({ cycles })} max={9999} placeholder="opcional" />
                </div>
              )}
              <fieldset className="checks">
                <legend>Testes da equipe</legend>
                <button type="button" className="text-btn" onClick={() => set({ checks: Object.fromEntries(Object.keys(tests).map((k) => [k, "aprovado"])) })}>
                  Testei tudo e está aprovado
                </button>
                <div>
                  {Object.entries(tests).map(([k, text]) => (
                    <label key={k} className="field">
                      {text}
                      <select
                        value={f.checks[k] ?? ""}
                        onChange={(e) => {
                          const { [k]: _, ...rest } = f.checks;
                          set({ checks: e.target.value ? { ...rest, [k]: e.target.value } : rest });
                        }}
                      >
                        {Object.entries(results).map(([v, t]) => (
                          <option key={v} value={v}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="fields">
                {Object.entries(markNames).map(([k, text]) => (
                  <TextField
                    key={k}
                    label={text}
                    value={f.marks[k] ?? ""}
                    onChange={(v) => set({ marks: { ...f.marks, [k]: v } })}
                    maxLength={120}
                    placeholder="não informado"
                    autoComplete="off"
                  />
                ))}
                <TextField label="Peças trocadas" value={f.parts} onChange={(parts) => set({ parts })} maxLength={200} placeholder="não informado" autoComplete="off" />
                <TextField label="Reparos conhecidos" value={f.repairs} onChange={(repairs) => set({ repairs })} maxLength={200} placeholder="não informado" autoComplete="off" />
              </div>
            </>
          )}
          <PhotosField
            label="Fotos deste aparelho"
            value={f.photos}
            onChange={(photos) => set({ photos })}
            hint="Aparecem no site. Não fotografe a tela ou a etiqueta com o IMEI."
          />
          <div className="fields">
            <TextField label="Acompanha" value={f.included} onChange={(included) => set({ included })} maxLength={200} placeholder="caixa, cabo" autoComplete="off" />
            <NumberField
              label="Garantia deste aparelho (dias)"
              value={f.warranty_days}
              onChange={(warranty_days) => set({ warranty_days })}
              max={3650}
              placeholder="a do produto"
            />
          </div>
          <details className="more">
            <summary>Observações, fornecedor e custo</summary>
            <AreaField label="Observação para o cliente" hint="Aparece no site." value={f.note} onChange={(note) => set({ note })} max={300} />
            <AreaField
              label="O que o cliente disse na avaliação"
              hint="Só a equipe vê. Não vale como teste."
              value={f.customer_says}
              onChange={(customer_says) => set({ customer_says })}
              max={500}
            />
            <AreaField label="Notas da equipe" hint="Só a equipe vê." value={f.notes} onChange={(notes) => set({ notes })} max={500} />
            <div className="fields">
              <PickField label="Fornecedor ou origem" list={list.supplier} value={f.supplier} onChange={(supplier) => set({ supplier })} maxLength={80} />
              {me.costs && <NumberField label="Custo (R$)" value={f.cost} onChange={(cost) => set({ cost })} max={999999} decimal="price" />}
              {!sealed && <TextField label="Observação do teste" value={f.inspect_notes} onChange={(inspect_notes) => set({ inspect_notes })} maxLength={300} autoComplete="off" />}
            </div>
          </details>
          {!old && coded && (
            <label className="check">
              <input type="checkbox" checked={f.hold} onChange={(e) => set({ hold: e.target.checked })} />
              <span>Deixar em conferência, ainda não vender</span>
            </label>
          )}
        </>
      )}
      {missing && dirty && <p className="fine-note">{missing}</p>}
    </FormDialog>
  );
}

type Doing = "" | "baixar" | "reservar" | "transferir" | "devolver";
export function UnitPanel({ stock, id, go, onClose }: { stock: StockData; id: number; go: (o: Open) => void; onClose: () => void }) {
  const { api, act, refresh, me, note } = usePanel();
  const here = useMemo(() => {
    for (const p of stock.products) for (const v of p.variants) for (const u of v.units) if (u.id === id) return { p, v, u };
  }, [stock, id]);
  const [gone, setGone] = useState<Unit | null>(null);
  const [seen, setSeen] = useState<Inspection[]>([]);
  const [doing, setDoing] = useState<Doing>("");
  const [old] = useState(note);
  const op = useOp();
  useEffect(() => {
    let on = true;
    void act(async () => {
      const l = await api.inspections(id);
      const far = here ? null : await api.unit(id);
      if (on) {
        setSeen(l);
        setGone(far);
      }
    });
    return () => void (on = false);
  }, [id, here, api, act]);

  const u = here?.u ?? gone;
  const v: Item | undefined = here?.v ?? stock.products.flatMap((p) => p.variants).find((x) => x.sku === u?.sku);
  const p = here?.p ?? stock.products.find((x) => x.variants.some((y) => y.sku === u?.sku));
  if (!u || !v || !p)
    return (
      <PlainDialog label="Aparelho" onClose={onClose}>
        <p role="status">Buscando</p>
      </PlainDialog>
    );
  const res = v.reservations.find((r) => r.unit_id === u.id);
  const place = stock.places.find((l) => l.id === u.location_id)?.name;
  const left = u.status === "vendido" || u.status === "baixado";
  const move = (body: object, done: string) =>
    act(async () => {
      await api.run("unit_move", op.now(), { unit: u.id, ...body });
      op.renew();
      await refresh();
    }, done);
  const code = (k: keyof typeof kinds) => u.unit_codes.find((c) => c.kind === k)?.value;
  const facts: [string, React.ReactNode][] = [
    ["Local", left ? null : place],
    ["Preço", money(u.price ?? v.price)],
    ["Custo", me.costs && u.unit_costs ? money(u.unit_costs.cost) : null],
    ["IMEI 1", code("imei1") ?? "falta registrar"],
    ["IMEI 2", code("imei2")],
    ["Número de série", code("serie")],
    ...(u.condition === "novo-lacrado"
      ? []
      : ([
          [
            "Bateria",
            u.battery_state === "medido"
              ? `${u.battery}%, lida em ${dateBr(u.battery_on!)}${u.cycles !== null ? `, ${u.cycles} ciclos` : ""}`
              : batteries.find(([k]) => k === u.battery_state)![1],
          ],
          ...Object.entries(tests).map(([k, t]) => [t, results[(u.checks[k] ?? "") as keyof typeof results]]),
          ...Object.entries(markNames).map(([k, t]) => [t, u.marks[k] ?? "Não informado"]),
          ["Peças trocadas", u.parts || "Não informado"],
          ["Reparos conhecidos", u.repairs || "Não informado"],
        ] as [string, string][])),
    ["Acompanha", u.included],
    ["Observação no site", u.note],
    ["O cliente disse", u.unit_details?.customer_says],
    ["Notas da equipe", u.unit_details?.notes],
    ["Fornecedor", u.unit_details?.supplier],
  ];

  return (
    <PlainDialog label={`${p.name} ${configName(v)}`} onClose={onClose}>
      <div className="item-top">
        <span className="stock-pic">
          <Picture p={p} v={v} photo={u.photos[0] ?? v.photos?.[0]} />
        </span>
        <p>
          <b>{u.code}</b> · {unitNote(v, u)}
          <span className="flag" data-ok={u.status === "disponivel" || undefined}>
            {statusNames[u.status]}
          </span>
        </p>
      </div>
      {res && (
        <p className="gone">
          Reservado para {res.customer || "cliente sem nome"}
          {res.until && ` até ${dateBr(res.until)}`}, por {res.by_email}.
        </p>
      )}
      <div className="actions" role="group" aria-label="Movimentar">
        {u.status === "reservado" ? (
          <>
            <Sure
              className="btn btn-green"
              ask="Vender para quem reservou"
              sure="Confirmar venda"
              onYes={() => move({ action: "vender", reservation: res?.id }, `${u.code} vendido.`)}
            />
            <Sure className="btn" ask="Cancelar reserva" sure="Confirmar: cancelar" onYes={() => move({ action: "cancelar" }, `${u.code} voltou a ficar disponível.`)} />
          </>
        ) : left ? (
          <button type="button" className="btn btn-green" aria-expanded={doing === "devolver"} onClick={() => setDoing("devolver")}>
            Registrar volta à loja
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-green" aria-expanded={doing === "baixar"} onClick={() => setDoing(doing === "baixar" ? "" : "baixar")}>
              Dar baixa
            </button>
            {u.status === "disponivel" ? (
              <button type="button" className="btn" aria-expanded={doing === "reservar"} onClick={() => setDoing(doing === "reservar" ? "" : "reservar")}>
                Reservar
              </button>
            ) : (
              <button type="button" className="btn" onClick={() => move({ action: "liberar" }, `${u.code} disponível para venda.`)}>
                Liberar para venda
              </button>
            )}
          </>
        )}
        {!left && (
          <button type="button" className="btn" aria-expanded={doing === "transferir"} onClick={() => setDoing(doing === "transferir" ? "" : "transferir")}>
            Transferir
          </button>
        )}
        {(u.status === "disponivel" || u.status === "manutencao") && (
          <Sure className="btn" ask="Pôr em conferência" sure="Confirmar: sai do site" onYes={() => move({ action: "conferir" }, `${u.code} em conferência.`)} />
        )}
        {(u.status === "disponivel" || u.status === "conferencia") && (
          <Sure className="btn" ask="Pôr em manutenção" sure="Confirmar: manutenção" onYes={() => move({ action: "manutencao" }, `${u.code} em manutenção.`)} />
        )}
      </div>
      {doing && <UnitMove key={doing} stock={stock} u={u} what={doing} send={move} onDone={() => setDoing("")} />}
      {note.bad && note !== old && note.text && (
        <p role="alert" className="bad">
          {note.text}
        </p>
      )}
      <dl className="facts">
        {facts.map(
          ([k, x]) =>
            x && (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{x}</dd>
              </div>
            ),
        )}
      </dl>
      {!left && (
        <div className="sheet-do">
          <button type="button" className="btn" onClick={() => go({ kind: "aparelho", start: { model: p.model_id ?? "", product: p.id, unit: u } })}>
            Editar ficha
          </button>
        </div>
      )}
      {seen.length > 0 && (
        <details className="history">
          <summary>Testes feitos ({seen.length})</summary>
          <ol>
            {seen.map((s) => (
              <li key={s.id}>
                <b>{s.battery !== null ? `Bateria ${s.battery}%` : "Sem leitura de bateria"}</b>
                <small>
                  {when(s.at)}, {s.by_email}
                </small>
                <p>
                  {Object.entries(s.checks)
                    .map(([k, x]) => `${tests[k] ?? k}: ${(results[x as keyof typeof results] ?? x).toLowerCase()}`)
                    .join(", ")}
                  {s.notes && ` ${s.notes}`}
                </p>
              </li>
            ))}
          </ol>
        </details>
      )}
      <History stock={stock} of={{ unit: u.id }} version={`${u.status}${u.location_id}`} />
    </PlainDialog>
  );
}

function UnitMove({
  stock,
  u,
  what,
  send,
  onDone,
}: {
  stock: StockData;
  u: Unit;
  what: Exclude<Doing, "">;
  send: (body: object, done: string) => Promise<boolean>;
  onDone: () => void;
}) {
  const { act } = usePanel();
  const where = usePlace(stock);
  const ready = u.status === "disponivel";
  const [out, setOut] = useState<"vender" | "baixar">(ready ? "vender" : "baixar");
  const [reason, setReason] = useState("");
  const [customer, setCustomer] = useState("");
  const [until, setUntil] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState(false);
  const must = what === "baixar" && out === "baixar";
  return (
    <form
      className="move"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        let ok = false;
        if (what === "baixar") ok = await send({ action: out, reason }, out === "vender" ? `${u.code} vendido.` : `${u.code} saiu do estoque.`);
        else if (what === "reservar") ok = await send({ action: "reservar", customer, until: until || null, reason }, `${u.code} reservado.`);
        else {
          let id = 0;
          ok = await act(async () => void (id = await where(to)));
          if (ok) ok = await send({ action: what, location: id, reason }, what === "transferir" ? `${u.code} agora está em ${to}.` : `${u.code} voltou, em conferência.`);
        }
        setBusy(false);
        if (ok) onDone();
      }}
    >
      {what === "baixar" && ready && (
        <Radios
          legend="Motivo da saída"
          name="saida"
          value={out}
          list={[
            ["vender", "Venda"],
            ["baixar", "Perda, defeito ou uso na loja"],
          ]}
          onPick={setOut}
        />
      )}
      <div className="fields">
        {what === "reservar" && (
          <>
            <TextField label="Cliente" value={customer} onChange={setCustomer} maxLength={80} autoComplete="off" placeholder="primeiro nome" />
            <TextField label="Guardar até" type="date" min={today()} value={until} onChange={setUntil} />
          </>
        )}
        {(what === "transferir" || what === "devolver") && <PlaceField stock={stock} value={to} onChange={setTo} label="Para" />}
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
      </div>
      <button className="btn btn-green" disabled={busy}>
        {busy
          ? "Salvando"
          : { baixar: out === "vender" ? `Vender ${u.code}` : "Registrar baixa", reservar: `Reservar ${u.code}`, transferir: "Transferir", devolver: "Registrar volta" }[what]}
      </button>
    </form>
  );
}
