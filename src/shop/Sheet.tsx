"use client";
import { useState } from "react";
import { condition, money, similar, stockText, storage, type Accessory, type Phone, type Variant } from "@/lib/catalog";
import { isSimilar } from "@/lib/goods";
import { useKiosk } from "@/lib/kiosk";
import { conditions, configName, dateBr, span, type UnitRow } from "@/lib/product";
import { groups, labels, specText } from "@/lib/specs";
import { installment, useCatalog, type Credit } from "@/lib/store";
import { site } from "@/lib/site";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { Art } from "./Art";
import { Was } from "./Catalog";
import { Device, drawn } from "./Device";
import { Dialog } from "./Dialog";
import { Photo, Photos } from "./Photo";
import { Qr, qrTarget } from "./Qr";

/** o desenho inclina na direção do ponteiro, como um cartão na mão */
const tilt = (e: React.PointerEvent<HTMLElement>) => {
  const b = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--ry", `${((e.clientX - b.x) / b.width - 0.5) * 38}deg`);
  e.currentTarget.style.setProperty("--rx", `${((e.clientY - b.y) / b.height - 0.5) * -20}deg`);
};
const rest = (e: React.PointerEvent<HTMLElement>) => {
  e.currentTarget.style.removeProperty("--ry");
  e.currentTarget.style.removeProperty("--rx");
};

type Terms = { was?: number; until?: string | null; warranty: number };
/** prazo da oferta e garantia: só o que a loja informou */
function Terms({ was, until, warranty }: Terms) {
  if (!was && !warranty) return null;
  return (
    <p className="terms">
      {was && <span className="deal">Oferta{until && ` até ${dateBr(until)}`}</span>}
      {warranty > 0 && <span>Garantia de {span(warranty)}</span>}
    </p>
  );
}
const DemoNote = () => useCatalog().demo && <p className="fine-note">Preço de referência e estoque de demonstração. A loja confirma os dois.</p>;

const answers: Record<string, string> = { aprovado: "Aprovado", reprovado: "Com defeito", "nao-testado": "Não testado", "nao-se-aplica": "Não se aplica" };
const checkNames: Record<string, string> = {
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
const markNames: Record<string, string> = { tela: "Riscos na tela", laterais: "Laterais", tampa: "Tampa", lentes: "Lentes" };
const batteryText = (u: UnitRow) =>
  u.battery_state === "medido"
    ? `${u.battery}% de saúde${u.cycles !== null ? `, ${u.cycles} ciclos` : ""}${u.battery_on ? `, lida em ${dateBr(u.battery_on)}` : ""}`
    : u.battery_state === "nao-testado"
      ? "Não testada"
      : u.battery_state === "nao-se-aplica"
        ? "Não se aplica"
        : "Não informada";

/** o que a loja anotou deste aparelho; o que não anotou aparece como não informado, nunca como bom */
function UnitFacts({ u }: { u: UnitRow }) {
  const by = (a: string) => Object.entries(u.checks).flatMap(([k, v]) => (v === a ? [checkNames[k] ?? k] : []));
  const facts: [string, string][] = [
    ["Estado", conditions[u.condition]],
    ...(u.condition === "novo-lacrado" ? [] : [["Bateria", batteryText(u)] as [string, string]]),
    ...Object.entries(u.marks).map(([k, v]) => [markNames[k] ?? k, v] as [string, string]),
    ...Object.keys(answers).flatMap((a) => (by(a).length ? [[answers[a] === "Aprovado" ? "Testes aprovados" : answers[a], by(a).join(", ")] as [string, string]] : [])),
    ...(u.parts ? [["Peças trocadas", u.parts] as [string, string]] : []),
    ...(u.repairs ? [["Reparos", u.repairs] as [string, string]] : []),
    ...(u.included ? [["Acompanha", u.included] as [string, string]] : []),
    ...(u.note ? [["Observação", u.note] as [string, string]] : []),
  ];
  return (
    <dl className="facts">
      {facts.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function SpecSheet({ specs, region }: Pick<Phone, "specs" | "region">) {
  const shown = groups.map(([g, keys]) => [g, keys.filter((k) => specs[k] !== undefined)] as const).filter(([, keys]) => keys.length);
  if (!shown.length) return null;
  return (
    <details className="spec-sheet">
      <summary>Ficha técnica completa</summary>
      {shown.map(([g, keys]) => (
        <section key={g}>
          <h3>{g}</h3>
          <dl className="facts">
            {keys.map((k) => (
              <div key={k}>
                <dt>{labels[k]}</dt>
                <dd>{specText(k, specs[k]!)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="fine-note">
        Dados publicados pelo fabricante{region === "BR" ? " para a versão brasileira" : ` (versão ${region})`}. O que não aparece aqui ainda não foi confirmado: pergunte à loja.
      </p>
    </details>
  );
}

type Props = {
  p: Phone;
  /** variação ou aparelho pedido no link */
  want: string;
  gbs: number[];
  credit: Credit;
  extras: Accessory[];
  picked: boolean;
  onCompare: () => void;
  onOpen: (slug: string) => void;
  onClose: () => void;
};

/** aparelhos lacrados e iguais são só uma quantidade; os outros, o cliente escolhe um a um */
const pickable = (v: Variant) => v.units.length > 0 && v.units.some((u) => u.condition !== "novo-lacrado" || u.price !== null || u.photos.length > 0);

export function PhoneSheet({ p, want, gbs, credit, extras, picked, onCompare, onOpen, onClose }: Props) {
  // abre no que o link pede; sem link, no armazenamento filtrado; sem filtro, no mais barato que está na loja
  const asked = p.variants.find((v) => v.sku.toLowerCase() === want || v.units.some((u) => u.code.toLowerCase() === want));
  const nice = (list: Variant[]) => list.find((v) => v.stock > 0) ?? list.find((v) => v.pending) ?? list[0];
  const [sku, setSku] = useState(() => (asked ?? nice(p.variants.filter((v) => gbs.includes(Math.min(v.gb, 1024)))) ?? nice(p.variants)).sku);
  const [code, setCode] = useState(want);
  const [down, setDown] = useState("");
  const [n, setN] = useState(credit.max);
  const v = p.variants.find((v) => v.sku === sku) ?? p.variants[0];
  const kiosk = useKiosk();
  const u = pickable(v) ? (v.units.find((u) => u.code.toLowerCase() === code) ?? v.units[0]) : undefined;
  const price = u?.price ?? v.price;
  const was = u?.price != null ? undefined : v.was;
  const sizes = [...new Set(p.variants.map((x) => x.gb))];
  const same = p.variants.filter((x) => x.gb === v.gb);
  const manyRams = new Set(same.map((x) => x.ram)).size > 1;

  /** a escolha vai para o endereço: copiar o link ou ler o QR Code abre a mesma combinação */
  const choose = (next: Variant, unit = "") => {
    setSku(next.sku);
    setCode(unit);
    try {
      history.replaceState(null, "", `#${p.slug}/${unit || next.sku.toLowerCase()}`);
    } catch {
      // página dentro de um quadro isolado: o endereço fica como está
    }
  };
  const link = u ? `${p.slug}/${u.code.toLowerCase()}` : v.color ? `${p.slug}/${v.sku.toLowerCase()}` : p.slug;

  const entry = Math.min(Number(down.replace(/\D/g, "")) || 0, price);
  const part = installment(price - entry, n, credit.rate);
  const title = `${p.name} ${configName(v)}`;
  const which = `${title} (${(u ? conditions[u.condition] : condition(p)).toLowerCase()}${u ? `, aparelho ${u.code}${u.battery !== null ? `, bateria em ${u.battery}%` : ""}` : ""})`;
  const paid = price <= entry || (n === 1 && !entry);
  const plan = paid ? "à vista" : `${entry ? `entrada de ${money(entry)} mais ` : ""}${n}x de ${money(part)}${credit.rate === 0 ? " sem juros" : ""}`;
  const ask =
    v.stock > 0
      ? `Quero o ${which}, que vi no site ${was ? "na oferta de" : "por"} ${money(price)}. Pensei em pagar ${plan}. Ainda tem?`
      : v.pending
        ? `Quero o ${which}, que vi no site ${was ? "na oferta de" : "por"} ${money(price)}. Tem na loja? Em quais cores?`
        : `Quero encomendar o ${which}. Qual o prazo e o valor?`;

  // capa e película só com encaixe confirmado neste modelo e saldo na loja
  const here = extras.filter((a) => a.stock > 0);
  const fitted = here.filter((a) => p.model && a.fits.some((f) => f.id === p.model));
  const film = fitted.find((a) => a.kind === "Películas") ?? here.find((a) => a.slug === "pelicula-de-vidro-3d");
  const along = [
    ...fitted.filter((a) => a.kind === "Capinhas").slice(0, 3),
    ...(film ? [film] : []),
    ...here.filter((a) => a.slug === "carregador-usb-c-20-w" || (a.slug === "cabo-usb-c-para-lightning" && /^iPhone (1[1-4]|SE)/.test(p.name))),
  ];
  const photos = u?.photos.length ? u.photos : v.photos;

  return (
    <Dialog className="sheet" label={p.name} onClose={onClose}>
      <div className="sheet-stage" data-look={p.brand.toLowerCase()} onPointerMove={tilt} onPointerLeave={rest}>
        <Photos key={photos.join()} paths={photos} alt={`Foto do ${title}`}>
          <Device {...drawn(p)} />
        </Photos>
      </div>
      <div className="sheet-body">
        <p className="sheet-kind">
          {p.brand}, {condition(p).toLowerCase()}
        </p>
        <h2>{p.name}</h2>
        {p.brand === similar && <p className="fine-note">Similar (paralelo): não é um aparelho original das marcas conhecidas.</p>}
        {want && !asked && (
          <p className="gone" role="status">
            A opção deste link não está mais disponível. Escolha outra abaixo.
          </p>
        )}
        <dl className="spec">
          <div>
            <dt>Tela</dt>
            <dd>{p.inches.toLocaleString("pt-BR")}″</dd>
          </div>
          <div>
            <dt>Câmera</dt>
            <dd>{p.mp} MP</dd>
          </div>
          {p.mah && (
            <div>
              <dt>Bateria</dt>
              <dd>{p.mah.toLocaleString("pt-BR")} mAh</dd>
            </div>
          )}
          <div>
            <dt>Rede</dt>
            <dd>{p.net}</dd>
          </div>
        </dl>

        <fieldset>
          <legend>Armazenamento</legend>
          <div className="chips">
            {sizes.map((gb) => (
              <label key={gb} className="chip">
                <input
                  type="radio"
                  name="gb"
                  checked={gb === v.gb}
                  onChange={() => choose(nice(p.variants.filter((x) => x.gb === gb && x.color === v.color)) ?? nice(p.variants.filter((x) => x.gb === gb)))}
                />
                <span>{storage(gb)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {same.some((x) => x.color) && (
          <fieldset>
            <legend>Cor</legend>
            <div className="chips">
              {same.map((x) => (
                <label key={x.sku} className="chip" data-out={x.stock <= 0 || undefined}>
                  <input type="radio" name="cor" checked={x.sku === v.sku} onChange={() => choose(x)} />
                  <span>
                    {x.color ?? "Outra cor"}
                    {manyRams && x.ram ? `, ${x.ram} GB de RAM` : ""}
                    {x.stock <= 0 && <small>{x.pending ? "confirme na loja" : "esgotada"}</small>}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {u && (
          <fieldset>
            <legend>{v.units.length > 1 ? `Escolha entre ${v.units.length} aparelhos` : "Aparelho na loja"}</legend>
            <div className="units">
              {v.units.map((x) => (
                <label key={x.code} className="unit">
                  <input type="radio" name="aparelho" checked={x.code === u.code} onChange={() => choose(v, x.code.toLowerCase())} />
                  <span>
                    <Photo path={x.photos[0]} alt="">
                      <i aria-hidden />
                    </Photo>
                    <b>{money(x.price ?? v.price)}</b>
                    <small>
                      {conditions[x.condition]}
                      {x.battery !== null && `, bateria ${x.battery}%`}
                    </small>
                    <small>{x.code}</small>
                  </span>
                </label>
              ))}
            </div>
            <UnitFacts u={u} />
          </fieldset>
        )}

        <div className="buy" aria-live="polite">
          <p className="big-price">
            {money(price)}
            <Was price={was} />
          </p>
          <p className="stock" data-n={Math.min(v.stock, 2)}>
            {u ? (v.units.length > 1 ? "Aparelho na loja" : "Único aparelho assim") : stockText(v.stock, v.pending)}
          </p>
        </div>
        <Terms was={was} until={was ? v.until : null} warranty={u?.warranty_days ?? p.warranty} />
        <DemoNote />

        <div className="plan">
          <h3>Simule as parcelas</h3>
          <div className="plan-in">
            <label>
              Entrada
              <span className="cash">
                R$
                <input inputMode="numeric" value={down} placeholder="0" onChange={(e) => setDown(e.target.value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, "."))} />
              </span>
            </label>
            <label>
              Parcelas <b>{n}x</b>
              <input
                type="range"
                min={1}
                max={credit.max}
                value={n}
                onChange={(e) => setN(+e.target.value)}
                style={{ "--p": credit.max > 1 ? (n - 1) / (credit.max - 1) : 1 } as React.CSSProperties}
              />
            </label>
          </div>
          <p className="plan-out" aria-live="polite">
            {entry >= price ? (
              "A entrada cobre o valor todo."
            ) : (
              <>
                <b>
                  {n}x de {money(part)}
                </b>
                {credit.rate === 0 && " sem juros"}
                {entry > 0 && ` mais ${money(entry)} de entrada`}
              </>
            )}
          </p>
          <p className="fine-note">
            {credit.rate === null
              ? "Conta sem juros, só para ter uma ideia. A loja informa a taxa e o número de parcelas do seu cartão."
              : credit.rate === 0
                ? `Até ${credit.max}x sem juros.`
                : `Juros de ${credit.rate.toLocaleString("pt-BR")}% ao mês. Total de ${money(Math.round((part * n + entry) * 100) / 100)}.`}{" "}
            Seu usado pode entrar no negócio: {kiosk ? "pergunte no balcão" : <a href="/avaliar">peça a avaliação</a>}.
          </p>
        </div>

        {kiosk && <QrBlock slug={link} name={title} />}
        <div className="sheet-do">
          <WhatsAppButton message={`Olá, LeoCell! ${ask}`} className="btn-green">
            {v.stock > 0 ? "Quero este" : v.pending ? "Perguntar à loja" : "Encomendar"}
          </WhatsAppButton>
          <button type="button" className="btn" aria-pressed={picked} onClick={onCompare}>
            {picked ? "Na comparação" : "Comparar"}
          </button>
        </div>

        {along.length > 0 && (
          <div className="also">
            <h3>Leve junto</h3>
            <ul>
              {along.map((a) => (
                <li key={a.slug}>
                  <button type="button" onClick={() => onOpen(a.slug)}>
                    <Photo path={a.photos[0]} alt="">
                      <Art kind={a.art} />
                    </Photo>
                    <span>
                      {a.name}
                      {a.fits.length > 0 && <small>{a.note}</small>}
                    </span>
                    <b>{money(a.price)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <SpecSheet specs={p.specs} region={p.region} />
        {!kiosk && <QrBlock slug={link} name={title} />}
      </div>
    </Dialog>
  );
}

function QrBlock({ slug, name }: { slug: string; name: string }) {
  return (
    <div className="qr-block">
      <Qr value={qrTarget(slug, name)} label={`QR Code de ${name}`} />
      <p>
        <b>QR Code deste produto</b>
        {site.url ? "Aponte a câmera para abrir esta ficha em outro celular." : "Aponte a câmera para perguntar deste produto no WhatsApp da loja."}
      </p>
    </div>
  );
}

type GoodProps = {
  a: Accessory;
  all: Accessory[];
  /** o link pedia uma variação que não existe mais */ gone: boolean;
  phones: Phone[];
  onOpen: (slug: string) => void;
  onClose: () => void;
};
export function AccessorySheet({ a, all, gone, phones, onOpen, onClose }: GoodProps) {
  const fitted = a.fits.length > 0;
  const asks = !fitted && (a.kind === "Capinhas" || a.kind === "Películas");
  const [model, setModel] = useState("");
  const out = a.stock <= 0 && !a.pending;
  const full = fitted ? `${a.name} · ${a.note} (${a.sku})` : `${a.name}${a.color ? ` ${a.color.toLowerCase()}` : ""}${model ? ` para ${model}` : ""}`;
  const ask = `Quero: ${full}, que vi no site por ${money(a.price)}. ${a.stock > 0 ? "Ainda tem?" : a.pending ? "Tem na loja para esse aparelho?" : "Dá para encomendar?"}`;
  // outras da mesma categoria que servem no mesmo aparelho; sem encaixe, as do mesmo produto
  const others = all
    .filter((x) => x.sku !== a.sku && x.kind === a.kind && x.stock > 0 && (fitted ? x.fits.some((f) => a.fits.some((g) => g.id === f.id)) : x.product === a.product))
    .slice(0, 8);
  const facts: [string, string | undefined][] = [
    ["Serve em", a.fits.map((f) => f.name).join(", ")],
    ["Tipo", a.attrs.style],
    ["Material", a.attrs.material],
    ["Cor", [a.color, a.attrs.color2].filter(Boolean).join(" e ")],
    ["Transparência", a.attrs.clarity],
    ["Acabamento", a.attrs.finish],
    ["Estampa", a.attrs.design === "estampada" ? [a.attrs.print, a.attrs.theme].filter(Boolean).join(", ") : a.attrs.design === "lisa" ? "Lisa" : undefined],
    ["Recursos", a.attrs.features?.join(", ")],
    ["Marca", [a.attrs.maker, a.attrs.line].filter(Boolean).join(" ")],
    ["Procedência", a.attrs.origin],
  ];
  return (
    <Dialog className="sheet sheet-small" label={a.name} onClose={onClose}>
      <div className="sheet-stage" data-look="acessorios" onPointerMove={tilt} onPointerLeave={rest}>
        <Photos paths={a.photos} alt={`Foto: ${a.name}, ${a.note}`}>
          <Art kind={a.art} />
        </Photos>
      </div>
      <div className="sheet-body">
        <p className="sheet-kind">{a.kind}</p>
        <h2>{a.name}</h2>
        {(gone || (out && others.length > 0)) && (
          <p className="gone" role="status">
            {gone ? "A opção deste link não está mais disponível. Esta é parecida." : "Esta opção esgotou."} {others.length > 0 && "Veja as outras abaixo."}
          </p>
        )}
        {a.note && <p>{a.note}.</p>}
        {isSimilar(a) && <p className="fine-note">Similar (paralelo): feito por outro fabricante, não pela marca do aparelho.</p>}
        <div className="buy">
          <p className="big-price">
            {money(a.price)}
            <Was price={a.was} />
          </p>
          <p className="stock" data-n={Math.min(a.stock, 2)}>
            {stockText(a.stock, a.pending)}
          </p>
        </div>
        <Terms was={a.was} until={a.until} warranty={a.warranty} />
        <DemoNote />
        {fitted && (
          <dl className="facts">
            {facts.map(
              ([k, v]) =>
                v && (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ),
            )}
          </dl>
        )}
        {asks && (
          <label className="field">
            Para qual aparelho?
            <select value={model} onChange={(e) => setModel(e.target.value)}>
              <option value="">Escolha o modelo</option>
              {phones.map((p) => (
                <option key={p.slug}>{p.name}</option>
              ))}
              <option>outro modelo</option>
            </select>
          </label>
        )}
        <div className="sheet-do">
          <WhatsAppButton message={`Olá, LeoCell! ${ask}`} className="btn-green">
            {a.stock > 0 ? "Quero este" : a.pending ? "Perguntar à loja" : "Encomendar"}
          </WhatsAppButton>
        </div>
        {others.length > 0 && (
          <div className="also">
            <h3>{fitted ? "Outras que servem" : "Outras opções"}</h3>
            <ul>
              {others.map((x) => (
                <li key={x.sku}>
                  <button type="button" onClick={() => onOpen(x.slug)}>
                    <Photo path={x.photos[0]} alt="">
                      <Art kind={x.art} />
                    </Photo>
                    <span>
                      {x.name}
                      <small>{x.note}</small>
                    </span>
                    <b>{money(x.price)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <QrBlock slug={a.slug} name={fitted ? `${a.name}, ${a.note}` : a.name} />
      </div>
    </Dialog>
  );
}
