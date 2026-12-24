"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { brands, condition, kinds, money, slugify, stockText, storage, type Accessory, type Phone } from "@/lib/catalog";
import { dateBr } from "@/lib/product";
import { useKiosk } from "@/lib/kiosk";
import { countView, reload, useCatalog } from "@/lib/store";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { Art } from "./Art";
import { Compare } from "./Compare";
import { Device, drawn } from "./Device";
import { AccessorySheet, PhoneSheet } from "./Sheet";
import { ShopFooter } from "./ShopFooter";
import { ShopHeader } from "./ShopHeader";

const all = "Todos";
const deals = "Ofertas";
const extras = "Acessórios";

const sizes = [64, 128, 256, 512, 1024];
/** o último ponto da régua é "qualquer valor" */
const limits = [1000, 1500, 2000, 2500, 3000, 4000, 5000, 7000, 10000, Infinity];
const orders = { novos: "Mais recentes", barato: "Menor preço", caro: "Maior preço", tela: "Maior tela" };

/** 1 TB inclui 2 TB */
const fits = (gb: number, wanted: number[]) => !wanted.length || wanted.includes(Math.min(gb, 1024));

export function Catalog() {
  const { status, demo, phones, accessories, credit } = useCatalog();
  const live = status === "live";
  const kiosk = useKiosk();
  const [tab, setTab] = useState(all);
  const [wash, setWash] = useState({ from: all, x: "50%", y: "0px" });
  const [used, setUsed] = useState<boolean | null>(null);
  const [gbs, setGbs] = useState<number[]>([]);
  const [limit, setLimit] = useState(limits.length - 1);
  const [here, setHere] = useState(false);
  const [query, setQuery] = useState("");
  const [order, setOrder] = useState<keyof typeof orders>("novos");
  const [picked, setPicked] = useState<string[]>([]);
  const [versus, setVersus] = useState(false);
  const [open, setOpen] = useState("");
  const [more, setMore] = useState(false);
  const opener = useRef<HTMLElement | null>(null);

  // as quatro marcas da casa têm ambiente próprio; as que a loja cadastrar entram em seguida
  const known = [...brands, ...new Set(phones.map((p) => p.brand))].filter((b, i, l) => l.indexOf(b) === i && phones.some((p) => p.brand === b));
  const anyDeal = live && (accessories.some((a) => a.was) || phones.some((p) => p.variants.some((v) => v.was)));
  const tabs = [all, ...(anyDeal ? [deals] : []), ...known, extras];

  // o endereço guarda a ficha aberta: é para onde os QR Codes e as marcas da página inicial apontam
  useEffect(() => {
    const read = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      const t = tabs.find((t) => slugify(t) === h);
      if (t) setTab(t);
      setOpen(t ? "" : h);
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
    // relido quando as abas mudam: a oferta ou a marca do endereço pode só existir no banco
  }, [tabs.join()]);

  const show = (slug: string) => {
    opener.current = document.activeElement as HTMLElement;
    location.hash = slug;
    setOpen(slug);
  };
  const close = useCallback(() => {
    setOpen("");
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {
      // página dentro de um quadro isolado: o endereço fica como está
    }
    opener.current?.focus({ preventScroll: true });
  }, []);

  const pickTab = (t: string, el: HTMLElement) => {
    if (t === tab) return;
    const b = el.getBoundingClientRect();
    setWash({ from: tab, x: `${b.x + b.width / 2}px`, y: `${b.y + b.height / 2}px` });
    setTab(t);
  };
  const compare = (slug: string) => setPicked((l) => (l.includes(slug) ? l.filter((s) => s !== slug) : [...l.slice(-2), slug]));

  const words = slugify(query).split("-").filter(Boolean);
  const said = (text: string) => words.every((w) => slugify(text).includes(w));

  const list = useMemo(() => {
    const found = phones.flatMap((p) => {
      if (tab !== all && tab !== deals && p.brand !== tab) return [];
      if (used !== null && p.used !== used) return [];
      if (!said(`${p.brand} ${p.name}`)) return [];
      const v = p.variants.filter((v) => fits(v.gb, gbs) && v.price <= limits[limit] && (!here || v.stock > 0) && (tab !== deals || v.was));
      return v.length ? [{ p, deal: v.some((x) => x.was), v: v.reduce((a, b) => (b.price < a.price ? b : a)), stock: v.reduce((n, x) => n + x.stock, 0) }] : [];
    });
    if (order === "barato") found.sort((a, b) => a.v.price - b.v.price);
    if (order === "caro") found.sort((a, b) => b.v.price - a.v.price);
    if (order === "tela") found.sort((a, b) => b.p.inches - a.p.inches);
    return found;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phones, tab, used, gbs, limit, here, query, order]);

  const goods = accessories.filter((a) => said(`${a.kind} ${a.name}`) && a.price <= limits[limit] && (!here || a.stock > 0) && (tab !== deals || a.was));
  const isExtras = tab === extras;
  // em Todos, os acessórios vêm depois dos aparelhos; armazenamento e estado são filtros só de aparelho
  const alsoGoods = tab === deals || (tab === all && (words.length > 0 || (used === null && !gbs.length))) ? goods : [];
  const count = isExtras ? goods.length : list.length + alsoGoods.length;
  const filtered = used !== null || gbs.length > 0 || limit < limits.length - 1 || here || query !== "";
  const clear = () => {
    setUsed(null);
    setGbs([]);
    setLimit(limits.length - 1);
    setHere(false);
    setQuery("");
  };

  const phone = live ? phones.find((p) => p.slug === open) : undefined;
  const accessory = live ? accessories.find((a) => a.slug === open) : undefined;
  const seen = (phone ?? accessory)?.slug;
  useEffect(() => {
    if (seen) countView(seen);
  }, [seen]);

  return (
    <div className="shop" data-look={slugify(tab)}>
      <div className="wash" data-look={slugify(wash.from)} />
      <div key={tab} className="wash wash-in" data-look={slugify(tab)} style={{ "--x": wash.x, "--y": wash.y } as React.CSSProperties} />
      <a href="#lista" className="skip" onClick={(e) => (e.preventDefault(), document.getElementById("lista")!.focus())}>
        Pular para a lista
      </a>
      {!kiosk && <ShopHeader page="catalogo" />}

      <main>
        <div className="shop-top">
          <h1 className="title">
            <span>Escolha</span> <span>o seu.</span>
          </h1>
          <div className="search">
            <label htmlFor="busca">Procurar</label>
            <input id="busca" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="iPhone 13, Galaxy A17, película" autoComplete="off" />
          </div>
        </div>
        {live && demo && <p className="demo">Catálogo de demonstração: preços de referência do mercado e estoque fictício. Confirme com a loja antes de comprar.</p>}

        <div className="tabs" role="group" aria-label="Marca">
          {tabs.map((t) => (
            <button key={t} type="button" className="tab" aria-pressed={t === tab} onClick={(e) => pickTab(t, e.currentTarget)}>
              {t}
            </button>
          ))}
        </div>

        <button type="button" className="filters-open" aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? "Fechar filtros" : "Filtrar por preço, armazenamento e estado"}
        </button>
        <div className="filters" data-open={more}>
          <div className="filter wide">
            <label htmlFor="preco">
              Preço <b>{limits[limit] === Infinity ? "qualquer valor" : `até ${money(limits[limit])}`}</b>
            </label>
            <input
              id="preco"
              type="range"
              min={0}
              max={limits.length - 1}
              value={limit}
              onChange={(e) => setLimit(+e.target.value)}
              aria-valuetext={limits[limit] === Infinity ? "qualquer valor" : `até ${money(limits[limit])}`}
              style={{ "--p": limit / (limits.length - 1) } as React.CSSProperties}
            />
          </div>
          {!isExtras && (
            <>
              <fieldset className="filter">
                <legend>Armazenamento</legend>
                <div className="chips">
                  {sizes.map((g) => (
                    <label key={g} className="chip">
                      <input type="checkbox" checked={gbs.includes(g)} onChange={() => setGbs((l) => (l.includes(g) ? l.filter((x) => x !== g) : [...l, g]))} />
                      <span>{g === 1024 ? "1 TB +" : g}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset className="filter">
                <legend>Estado</legend>
                <div className="chips">
                  {(
                    [
                      ["Todos", null],
                      ["Novo", false],
                      ["Seminovo", true],
                    ] as const
                  ).map(([n, v]) => (
                    <label key={n} className="chip">
                      <input type="radio" name="estado" checked={used === v} onChange={() => setUsed(v)} />
                      <span>{n}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <fieldset className="filter">
            <legend>Estoque</legend>
            <label className="chip">
              <input type="checkbox" checked={here} onChange={() => setHere(!here)} />
              <span>Só o que tem na loja</span>
            </label>
          </fieldset>
        </div>

        <div className="count">
          <p aria-live="polite">
            {status === "loading" ? (
              "Carregando o catálogo"
            ) : status === "offline" ? (
              "Sem conexão com a loja"
            ) : (
              <>
                {count} {isExtras ? (count === 1 ? "acessório" : "acessórios") : count === 1 ? "resultado" : "resultados"}
                {filtered && (
                  <button type="button" onClick={clear}>
                    Limpar filtros
                  </button>
                )}
              </>
            )}
          </p>
          {live && !isExtras && (
            <label>
              Ordenar{" "}
              <select value={order} onChange={(e) => setOrder(e.target.value as keyof typeof orders)}>
                {Object.entries(orders).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div id="lista" tabIndex={-1}>
          {status === "offline" && (
            <div className="none">
              <p>O catálogo não abriu. Confira sua internet, tente de novo ou pergunte direto para a loja.</p>
              <div>
                <button type="button" className="btn" onClick={reload}>
                  Tentar de novo
                </button>
                <WhatsAppButton message="Olá, LeoCell! O catálogo do site não abriu. Quero ver os aparelhos." className="btn-green">
                  Falar com a loja
                </WhatsAppButton>
              </div>
            </div>
          )}
          {status === "loading" && (
            <ul className="rack rack-wait" aria-hidden>
              {Array.from({ length: 10 }, (_, i) => (
                <li key={i} className="item">
                  <span className="stand">
                    <span className="ghost-phone" />
                  </span>
                  <i />
                  <i />
                </li>
              ))}
            </ul>
          )}
          {live && count === 0 && (
            <div className="none">
              <p>Nada com esses filtros. A loja pode encontrar para você.</p>
              <button type="button" className="btn" onClick={clear}>
                Ver tudo de novo
              </button>
            </div>
          )}
          {live && !isExtras && list.length > 0 && (
            <ul className="rack" key={tab}>
              {list.map(({ p, v, stock, deal }, i) => (
                <PhoneCard
                  key={p.slug}
                  p={p}
                  price={v.price}
                  was={v.was}
                  deal={deal}
                  many={p.variants.length > 1}
                  stock={stock}
                  i={i}
                  on={picked.includes(p.slug)}
                  onOpen={() => show(p.slug)}
                  onCompare={() => compare(p.slug)}
                />
              ))}
            </ul>
          )}
          {!live
            ? null
            : isExtras
              ? kinds.map((k) => {
                  const some = goods.filter((a) => a.kind === k);
                  return (
                    some.length > 0 && (
                      <section key={k} className="kind">
                        <h2>{k}</h2>
                        <Goods list={some} onOpen={show} />
                      </section>
                    )
                  );
                })
              : alsoGoods.length > 0 && (
                  <section className="kind">
                    <h2>Acessórios</h2>
                    <Goods list={alsoGoods} onOpen={show} />
                  </section>
                )}
        </div>
      </main>
      {!kiosk && <ShopFooter />}

      <div className="tray" data-open={picked.length > 0} inert={!picked.length}>
        <ul>
          {picked.map((s) => {
            const p = phones.find((p) => p.slug === s);
            return (
              p && (
                <li key={s}>
                  <button type="button" onClick={() => compare(s)} aria-label={`Tirar ${p.name} da comparação`}>
                    <Device {...drawn(p)} />
                    <span>{p.name}</span>
                  </button>
                </li>
              )
            );
          })}
        </ul>
        <button type="button" className="btn btn-green" onClick={() => setVersus(true)}>
          {picked.length < 2 ? "Comparar com outro" : `Comparar ${picked.length}`}
        </button>
      </div>

      {phone && (
        <PhoneSheet
          key={phone.slug}
          p={phone}
          gbs={gbs}
          credit={credit}
          extras={accessories}
          picked={picked.includes(phone.slug)}
          onCompare={() => compare(phone.slug)}
          onOpen={show}
          onClose={close}
        />
      )}
      {accessory && <AccessorySheet key={accessory.slug} a={accessory} phones={phones} onClose={close} />}
      {versus && <Compare phones={phones} picked={picked} setPicked={setPicked} onOpen={show} onClose={() => setVersus(false)} />}
    </div>
  );
}

function PhoneCard({
  p,
  price,
  was,
  deal,
  many,
  stock,
  i,
  on,
  onOpen,
  onCompare,
}: {
  p: Phone;
  price: number;
  was?: number;
  /** alguma versão está em oferta, mesmo que não a mais barata */
  deal: boolean;
  many: boolean;
  stock: number;
  i: number;
  on: boolean;
  onOpen: () => void;
  onCompare: () => void;
}) {
  return (
    <li className="item" style={{ "--i": Math.min(i, 14) } as React.CSSProperties}>
      <button type="button" className="item-open" onClick={onOpen}>
        <span className="stand">
          <Device {...drawn(p)} />
        </span>
        {deal && <span className="deal">Oferta</span>}
        <span className="item-name">{p.name}</span>
        <span className="item-price">
          {many && <small>a partir de </small>}
          {money(price)}
          <Was price={was} />
        </span>
        <span className="item-meta">
          {condition(p)}, {p.variants.map((v) => storage(v.gb).replace(" GB", "")).join(", ")}
          {p.variants.at(-1)!.gb < 1024 && " GB"}
        </span>
        <span className="stock" data-n={Math.min(stock, 2)}>
          {stockText(stock)}
        </span>
      </button>
      <label className="pick">
        <input type="checkbox" checked={on} onChange={onCompare} />
        <span>
          Comparar<span className="sr-only"> {p.name}</span>
        </span>
      </label>
    </li>
  );
}

export function Was({ price }: { price?: number }) {
  return price ? (
    <>
      {" "}
      <s>
        <span className="sr-only">antes </span>
        {money(price)}
      </s>
    </>
  ) : null;
}

function Goods({ list, onOpen }: { list: Accessory[]; onOpen: (slug: string) => void }) {
  return (
    <ul className="goods">
      {list.map((a) => (
        <li key={a.slug}>
          <button type="button" onClick={() => onOpen(a.slug)}>
            <Art kind={a.art} />
            {a.was && <span className="deal">Oferta{a.until && ` até ${dateBr(a.until).slice(0, 5)}`}</span>}
            <span className="item-name">{a.name}</span>
            <span className="item-meta">{a.note}</span>
            <span className="item-price">
              {money(a.price)}
              <Was price={a.was} />
            </span>
            <span className="stock" data-n={Math.min(a.stock, 2)}>
              {stockText(a.stock)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
