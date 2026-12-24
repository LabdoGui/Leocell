"use client";
import { useState } from "react";
import { condition, money, stockText, storage, type Accessory, type Phone } from "@/lib/catalog";
import { useKiosk } from "@/lib/kiosk";
import { dateBr, span } from "@/lib/product";
import { installment, useCatalog, type Credit } from "@/lib/store";
import { site } from "@/lib/site";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { Art } from "./Art";
import { Was } from "./Catalog";
import { Device, drawn } from "./Device";
import { Dialog } from "./Dialog";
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

type Props = {
  p: Phone;
  gbs: number[];
  credit: Credit;
  extras: Accessory[];
  picked: boolean;
  onCompare: () => void;
  onOpen: (slug: string) => void;
  onClose: () => void;
};

export function PhoneSheet({ p, gbs, credit, extras, picked, onCompare, onOpen, onClose }: Props) {
  // abre no armazenamento filtrado; sem filtro, no mais barato que está na loja
  const [sku, setSku] = useState(() => (p.variants.find((v) => gbs.includes(Math.min(v.gb, 1024))) ?? p.variants.find((v) => v.stock > 0) ?? p.variants[0]).sku);
  const [down, setDown] = useState("");
  const [n, setN] = useState(credit.max);
  const v = p.variants.find((v) => v.sku === sku) ?? p.variants[0];
  const kiosk = useKiosk();

  const entry = Math.min(Number(down.replace(/\D/g, "")) || 0, v.price);
  const part = installment(v.price - entry, n, credit.rate);
  const title = `${p.name} ${storage(v.gb)}`;
  const paid = v.price <= entry || (n === 1 && !entry);
  const plan = paid ? "à vista" : `${entry ? `entrada de ${money(entry)} mais ` : ""}${n}x de ${money(part)}${credit.rate === 0 ? " sem juros" : ""}`;
  const ask =
    v.stock > 0
      ? `Quero o ${title} (${condition(p).toLowerCase()}), que vi no site ${v.was ? "na oferta de" : "por"} ${money(v.price)}. Pensei em pagar ${plan}. Ainda tem?`
      : `Quero encomendar o ${title} (${condition(p).toLowerCase()}). Qual o prazo e o valor?`;

  const along = extras.filter(
    (a) =>
      a.stock > 0 &&
      ["capinha-anti-impacto", "pelicula-de-vidro-3d", "carregador-usb-c-20-w", "cabo-usb-c-para-lightning"].includes(a.slug) &&
      !(a.slug.includes("lightning") && !/^iPhone (1[1-4]|SE)/.test(p.name)),
  );

  return (
    <Dialog className="sheet" label={p.name} onClose={onClose}>
      <div className="sheet-stage" data-look={p.brand.toLowerCase()} onPointerMove={tilt} onPointerLeave={rest}>
        <Device {...drawn(p)} />
      </div>
      <div className="sheet-body">
        <p className="sheet-kind">
          {p.brand}, {condition(p).toLowerCase()}
        </p>
        <h2>{p.name}</h2>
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
            {p.variants.map((x) => (
              <label key={x.sku} className="chip">
                <input type="radio" name="gb" checked={x.sku === v.sku} onChange={() => setSku(x.sku)} />
                <span>{storage(x.gb)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="buy" aria-live="polite">
          <p className="big-price">
            {money(v.price)}
            <Was price={v.was} />
          </p>
          <p className="stock" data-n={Math.min(v.stock, 2)}>
            {stockText(v.stock)}
          </p>
        </div>
        <Terms was={v.was} until={v.until} warranty={p.warranty} />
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
            {entry >= v.price ? (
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

        {kiosk && <QrBlock slug={p.slug} name={p.name} />}
        <div className="sheet-do">
          <WhatsAppButton message={`Olá, LeoCell! ${ask}`} className="btn-green">
            {v.stock > 0 ? "Quero este" : "Encomendar"}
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
                    <Art kind={a.art} />
                    <span>{a.name}</span>
                    <b>{money(a.price)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        {!kiosk && <QrBlock slug={p.slug} name={p.name} />}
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

export function AccessorySheet({ a, phones, onClose }: { a: Accessory; phones: Phone[]; onClose: () => void }) {
  const fitted = a.kind === "Capinhas" || a.kind === "Películas";
  const [model, setModel] = useState("");
  const ask = `Quero: ${a.name}${model ? ` para ${model}` : ""}, que vi no site por ${money(a.price)}. ${a.stock > 0 ? "Ainda tem?" : "Dá para encomendar?"}`;
  return (
    <Dialog className="sheet sheet-small" label={a.name} onClose={onClose}>
      <div className="sheet-stage" data-look="acessorios" onPointerMove={tilt} onPointerLeave={rest}>
        <Art kind={a.art} />
      </div>
      <div className="sheet-body">
        <p className="sheet-kind">{a.kind}</p>
        <h2>{a.name}</h2>
        <p>{a.note}.</p>
        <div className="buy">
          <p className="big-price">
            {money(a.price)}
            <Was price={a.was} />
          </p>
          <p className="stock" data-n={Math.min(a.stock, 2)}>
            {stockText(a.stock)}
          </p>
        </div>
        <Terms was={a.was} until={a.until} warranty={a.warranty} />
        <DemoNote />
        {fitted && (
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
            {a.stock > 0 ? "Quero este" : "Encomendar"}
          </WhatsAppButton>
        </div>
        <QrBlock slug={a.slug} name={a.name} />
      </div>
    </Dialog>
  );
}
