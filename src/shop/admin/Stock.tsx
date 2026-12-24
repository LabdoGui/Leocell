"use client";
import { useMemo, useState } from "react";
import { money, type Art as ArtKind, type Kind } from "@/lib/catalog";
import { options, readQuery, type Facets } from "@/lib/find";
import { artOf } from "@/lib/goods";
import { Art } from "../Art";
import { Device } from "../Device";
import { Dialog } from "../Dialog";
import { Photo } from "../Photo";
import type { Found } from "./backend";
import { Batch } from "./Batch";
import { FormDialog } from "./FormDialog";
import { Sure, TextField } from "./fields";
import { ItemPanel } from "./Item";
import { usePanel } from "./Panel";
import { groupsOf, kindTabs, lists, statusNames, type Flag, type Group, type Row, type StockData } from "./rows";
import { UnitForm, UnitPanel, type UnitStart } from "./Unit";

export type Open =
  | { kind: "item"; sku: string }
  | { kind: "unit"; id: number }
  | { kind: "novo" }
  | { kind: "lote"; category: Kind; from?: string; like?: string }
  | { kind: "aparelho"; start: UnitStart }
  | { kind: "locais" };

export function Stock() {
  const { data } = usePanel();
  if (!data.stock)
    return <p className="nothing">O estoque por variação e por aparelho precisa do banco de dados da loja. Nesta demonstração, mude as quantidades na aba Produtos.</p>;
  return <StockList stock={data.stock} />;
}

const none: Partial<Facets> = {};
const any = "";

function StockList({ stock }: { stock: StockData }) {
  const { api, act } = usePanel();
  const [query, setQuery] = useState("");
  /** o que foi trocado nos seletores vale mais que o escrito na busca */
  const [pick, setPick] = useState(none);
  const [group, setGroup] = useState("");
  const [flag, setFlag] = useState<Flag>("");
  const [place, setPlace] = useState(0);
  const [wide, setWide] = useState<Record<string, boolean>>({});
  const [more, setMore] = useState(false);
  const [open, setOpen] = useState<Open | null>(null);
  const [found, setFound] = useState<Found[] | null>(null);

  const list = useMemo(() => lists(stock), [stock]);
  const read = useMemo(() => readQuery(query, stock.models, list), [query, stock.models, list]);
  const facets = { ...read, ...pick };
  const touched = !!(query || flag || place || Object.values(pick).some((v) => (Array.isArray(v) ? v.length : v)));
  const groups = useMemo(() => groupsOf(stock, { group, flag, place, query: Object.keys(pick).length ? "" : query, facets }), [stock, group, flag, place, query, pick, facets]);

  /** trocar um seletor tira da busca só a palavra que ele representa */
  const choose = (change: Partial<Facets>) => {
    const next = { ...facets, ...change };
    setPick({ models: next.models, style: next.style, color: next.color, design: next.design, rest: next.rest });
  };
  const type = (text: string) => {
    setQuery(text);
    setPick(none);
    setFound(null);
  };
  const clear = () => {
    type("");
    setFlag("");
    setPlace(0);
  };
  const total = (k: "free" | "held" | "loosely") => groups.reduce((n, g) => n + g[k], 0);
  // procurando algo certo, as variações já aparecem abertas
  const shown = (g: Group) => wide[g.p.id] ?? (touched && groups.length <= 12);
  const lookup = () =>
    act(async () => {
      setFound(await api.findUnit(query));
    });

  const flags: [Flag, string][] = [
    ["identificar", "A identificar"],
    ["reservados", "Reservados"],
    ["minimo", "No mínimo"],
  ];
  const seen = facets.models.length === 1 ? facets.models[0] : any;

  return (
    <>
      <div className="manage-bar stock-bar">
        <div className="search">
          <label htmlFor="busca">Procurar por nome, SKU, código, IMEI ou modelo compatível</label>
          <input id="busca" type="search" value={query} onChange={(e) => type(e.target.value)} placeholder="iPhone 15 preta floral" autoComplete="off" />
        </div>
        <div className="manage-do">
          <button type="button" className="btn btn-green" onClick={() => setOpen({ kind: "novo" })}>
            Cadastrar
          </button>
          <button type="button" className="btn" onClick={() => setOpen({ kind: "locais" })}>
            Locais
          </button>
        </div>
      </div>

      <button type="button" className="filters-open" aria-expanded={more} onClick={() => setMore(!more)}>
        {more ? "Fechar filtros" : "Filtrar a lista"}
      </button>
      <div className="chips group-chips stock-kinds" data-open={more} role="group" aria-label="Categoria">
        {kindTabs.map((k) => (
          <label key={k} className="chip">
            <input type="radio" name="categoria" checked={group === k} onChange={() => setGroup(k)} />
            <span>{k || "Tudo"}</span>
          </label>
        ))}
        {flags.map(([f, text]) => (
          <label key={f} className="chip">
            <input type="checkbox" checked={flag === f} onChange={() => setFlag(flag === f ? "" : f)} />
            <span>{text}</span>
          </label>
        ))}
      </div>

      <div className="filters stock-filters" data-open={more}>
        <label className="field">
          Serve em
          <select value={seen} onChange={(e) => choose({ models: e.target.value ? [e.target.value] : [] })}>
            <option value="">{facets.models.length > 1 ? `${facets.models.length} modelos` : "Qualquer modelo"}</option>
            {stock.models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <Pick label="Tipo de capa" all="Todos" value={facets.style} list={list.style} onPick={(style) => choose({ style })} />
        <Pick label="Cor" all="Todas" value={facets.color} list={list.color} onPick={(color) => choose({ color })} />
        <label className="field">
          Estampa
          <select value={facets.design} onChange={(e) => choose({ design: e.target.value })}>
            <option value="">Todas</option>
            <option>Lisa</option>
            <option>Estampada</option>
            {facets.design[0] === "~" && <option value={facets.design}>Com “{facets.design.slice(1)}”</option>}
            {list.print.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Local
          <select value={place} onChange={(e) => setPlace(+e.target.value)}>
            <option value={0}>Todos</option>
            {stock.places
              .filter((l) => !l.archived)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
          </select>
        </label>
      </div>

      <div className="count">
        <p aria-live="polite">
          {total("free")} {total("free") === 1 ? "disponível" : "disponíveis"}
          {total("held") > 0 && `, ${total("held")} em reserva`}
          {total("loosely") > 0 && `, ${total("loosely")} a identificar`}
          {touched && (
            <button type="button" onClick={clear}>
              Limpar busca e filtros
            </button>
          )}
        </p>
      </div>

      {groups.length === 0 ? (
        <div className="none">
          <p>Nada com essa busca.</p>
          {query.replace(/[^0-9a-z]/gi, "").length >= 4 && (
            <button type="button" className="btn" onClick={lookup}>
              Procurar também nos aparelhos que já saíram
            </button>
          )}
          {found?.length === 0 && <p role="status">Nenhum aparelho com esse código.</p>}
          {found?.map((f) => (
            <button key={f.id} type="button" className="btn" onClick={() => setOpen({ kind: "unit", id: f.id })}>
              {f.code}: {statusNames[f.status].toLowerCase()}
            </button>
          ))}
        </div>
      ) : (
        <ul className="stock-list">
          {groups.map((g) => (
            <li key={g.p.id}>
              <button type="button" className="stock-group" aria-expanded={shown(g)} onClick={() => setWide((w) => ({ ...w, [g.p.id]: !shown(g) }))}>
                <b>
                  {g.p.name}
                  {g.p.kind === "phone" && g.p.used && <small> seminovo</small>}
                </b>
                <span>
                  {g.free} {g.free === 1 ? "disponível" : "disponíveis"}
                  {g.held > 0 && `, ${g.held} em reserva`}
                  {g.loosely > 0 && <em>{g.loosely} a identificar</em>}
                </span>
              </button>
              {shown(g) && (
                <ul>
                  {g.rows.map((r) => (
                    <StockRow key={r.key} r={r} stock={stock} onOpen={() => setOpen(r.u ? { kind: "unit", id: r.u.id } : { kind: "item", sku: r.v.sku })} />
                  ))}
                  <li className="stock-add">
                    <button
                      type="button"
                      className="text-btn"
                      onClick={() =>
                        setOpen(
                          g.p.kind === "phone"
                            ? { kind: "aparelho", start: { model: g.p.model_id ?? "", product: g.p.id } }
                            : { kind: "lote", category: g.p.brand as Kind, like: g.rows.findLast((r) => r.v.attrs?.style || r.v.attrs?.maker)?.v.sku ?? g.p.variants[0].sku },
                        )
                      }
                    >
                      {g.p.kind === "phone" ? "Dar entrada em um aparelho" : "Adicionar variação"}
                      <span className="sr-only"> de {g.p.name}</span>
                    </button>
                  </li>
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}

      {open?.kind === "novo" && (
        <Choices onClose={() => setOpen(null)}>
          <button type="button" className="btn btn-green" onClick={() => setOpen({ kind: "lote", category: "Capinhas" })}>
            Capinhas, uma ou várias
          </button>
          <button type="button" className="btn btn-green" onClick={() => setOpen({ kind: "aparelho", start: { model: "" } })}>
            Celular
          </button>
          {(["Películas", "Carga", "Áudio", "Outros"] as const).map((k) => (
            <button key={k} type="button" className="btn" onClick={() => setOpen({ kind: "lote", category: k })}>
              {k}
            </button>
          ))}
        </Choices>
      )}
      {open?.kind === "lote" && (
        <Batch key={`${open.category}${open.from}`} stock={stock} category={open.category} from={open.from} like={open.like} onClose={() => setOpen(null)} />
      )}
      {open?.kind === "aparelho" && <UnitForm stock={stock} start={open.start} onClose={() => setOpen(null)} onSaved={(id) => setOpen({ kind: "unit", id })} />}
      {open?.kind === "item" && <ItemPanel key={open.sku} stock={stock} sku={open.sku} go={setOpen} onClose={() => setOpen(null)} />}
      {open?.kind === "unit" && <UnitPanel key={open.id} stock={stock} id={open.id} go={setOpen} onClose={() => setOpen(null)} />}
      {open?.kind === "locais" && <Places stock={stock} onClose={() => setOpen(null)} />}
    </>
  );
}

function Pick({ label, all, value, list, onPick }: { label: string; all: string; value: string; list: string[]; onPick: (v: string) => void }) {
  return (
    <label className="field">
      {label}
      <select value={value} onChange={(e) => onPick(e.target.value)}>
        <option value="">{all}</option>
        {options(list, [value]).map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}

export function Picture({ p, v, photo }: { p: Row["p"]; v: Row["v"]; photo?: string }) {
  return (
    <Photo path={photo} alt="">
      {p.kind === "phone" ? (
        <Device glyph={p.glyph ?? "?"} sub={p.sub} tier={p.tier ?? "base"} inches={p.inches ?? 6.5} fold={p.folds} />
      ) : (
        <Art kind={v.attrs?.style ? artOf(p.brand as Kind, v.attrs) : ((p.art as ArtKind) ?? "case")} />
      )}
    </Photo>
  );
}

function StockRow({ r, stock, onOpen }: { r: Row; stock: StockData; onOpen: () => void }) {
  const places = r.places.map((id) => stock.places.find((l) => l.id === id)?.name).join(", ");
  return (
    <li>
      <button type="button" className="stock-row" data-low={r.low || undefined} onClick={onOpen}>
        <span className="stock-pic">
          <Picture p={r.p} v={r.v} photo={r.photo} />
        </span>
        <span className="stock-what">
          <b>{r.u ? `${r.name} ${r.u.code}` : r.name}</b>
          <span>{r.note}</span>
          {r.u && r.u.status !== "disponivel" && <span className="flag">{statusNames[r.u.status]}</span>}
          {r.low && <span className="flag">No mínimo</span>}
        </span>
        <span className="stock-place">{r.loose ? "a identificar" : places || "sem peças"}</span>
        <span className="stock-price">{money(r.price)}</span>
        <span className="stock-free">
          <b>{r.loose ? r.loosely : r.free}</b>
          <small>{r.loose ? "a identificar" : r.held ? `+ ${r.held} em reserva` : r.free === 1 ? "disponível" : "disponíveis"}</small>
        </span>
      </button>
    </li>
  );
}

/** escolha rápida do que cadastrar */
function Choices({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  return (
    <PlainDialog label="O que você vai cadastrar?" onClose={onClose}>
      <div className="big-choice">{children}</div>
      <p className="fine-note">Para repor o que já existe, procure o item na lista e use “Dar entrada”.</p>
    </PlainDialog>
  );
}

export function PlainDialog({ label, onClose, children }: { label: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <Dialog className="sheet sheet-form" label={label} onClose={onClose}>
      <div className="sheet-body editor">
        <h2>{label}</h2>
        {children}
      </div>
    </Dialog>
  );
}

function Places({ stock, onClose }: { stock: StockData; onClose: () => void }) {
  const { api, act, refresh } = usePanel();
  const [name, setName] = useState("");
  const [edit, setEdit] = useState({ id: 0, name: "" });
  const save = (id: number | null, text: string, archive = false, done = "Local salvo.") =>
    act(async () => {
      await api.savePlace(id, text, archive);
      await refresh();
    }, done);
  const used = (id: number) =>
    stock.products.reduce(
      (n, p) =>
        n + p.variants.reduce((m, v) => m + v.units.filter((u) => u.location_id === id).length + v.stock_levels.reduce((k, l) => k + (l.location_id === id ? l.qty : 0), 0), 0),
      0,
    );
  return (
    <FormDialog
      label="Locais da loja"
      save="Criar local"
      dirty={!!name.trim()}
      onClose={onClose}
      onSave={async () => {
        if (await save(null, name, false, `Local ${name.trim()} criado.`)) setName("");
        return false;
      }}
    >
      <p>Prateleira, gaveta ou vitrine: use nomes curtos, como A1. Mudar o nome não mexe nas peças.</p>
      <ul className="team">
        {stock.places
          .filter((l) => !l.archived && !l.demo)
          .map((l) => (
            <li key={l.id}>
              {edit.id === l.id ? (
                <>
                  <input
                    className="inline-edit"
                    aria-label={`Nome novo de ${l.name}`}
                    value={edit.name}
                    maxLength={40}
                    autoFocus
                    onChange={(e) => setEdit({ id: l.id, name: e.target.value })}
                  />
                  <button type="button" className="text-btn" onClick={async () => (await save(l.id, edit.name)) && setEdit({ id: 0, name: "" })}>
                    Salvar nome
                  </button>
                </>
              ) : (
                <>
                  <span>
                    {l.name}
                    <small>{used(l.id)} peças</small>
                  </span>
                  <span className="record-do">
                    <button type="button" className="text-btn" onClick={() => setEdit({ id: l.id, name: l.name })}>
                      Mudar nome<span className="sr-only"> de {l.name}</span>
                    </button>
                    {used(l.id) === 0 && <Sure ask="Tirar" sure="Confirmar: tirar" label={`Tirar ${l.name}`} onYes={() => save(l.id, l.name, true, `${l.name} saiu da lista.`)} />}
                  </span>
                </>
              )}
            </li>
          ))}
      </ul>
      <TextField label="Local novo" value={name} onChange={setName} required maxLength={40} placeholder="A1" autoComplete="off" />
    </FormDialog>
  );
}
