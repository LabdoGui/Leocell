"use client";
import { Mascot } from "@/brand/Logo";
import { condition, money, slugify, stockText, type Accessory, type Phone } from "@/lib/catalog";
import { configName, dateBr, span } from "@/lib/product";
import { site, whatsappUrl } from "@/lib/site";
import { installment, type Credit } from "@/lib/store";
import { Art } from "@/shop/Art";
import { Was } from "@/shop/Catalog";
import { Device, drawn } from "@/shop/Device";
import { Photo } from "@/shop/Photo";
import { Qr, qrTarget } from "@/shop/Qr";
import { best } from "./playlist";

type Panel = { on: boolean };

function Scan({ value, label, children }: { value: string; label: string; children: React.ReactNode }) {
  return (
    <div className="sr-scan">
      <Qr value={value} label={label} />
      <p>{children}</p>
    </div>
  );
}

/** Prateleira que desliza de um aparelho para o outro. */
export function PhonesPanel({ on, phones, slug, credit, demo, onOpen }: Panel & { phones: Phone[]; slug: string; credit: Credit; demo: boolean; onOpen: (slug: string) => void }) {
  const at = Math.max(
    0,
    phones.findIndex((p) => p.slug === slug),
  );
  const p = phones[at];
  if (!p) return null;
  const v = best(p);
  const n = credit.max;
  const was = v.from === v.price ? v.was : undefined;
  const part = installment(v.from, n, credit.rate);
  return (
    <section className="sr-panel sr-phones" data-on={on} inert={!on} aria-label={p.name}>
      {[...new Set(phones.map((x) => x.brand))].map((b) => (
        <i key={b} className="sr-wash" data-look={slugify(b)} data-on={b === p.brand} />
      ))}
      <div className="sr-shelf" style={{ "--at": at } as React.CSSProperties}>
        {phones.map((x, i) => (
          <button
            key={x.slug}
            type="button"
            style={{ "--i": i } as React.CSSProperties}
            data-now={i === at || undefined}
            data-past={i < at || undefined}
            tabIndex={i === at ? 0 : -1}
            onClick={() => onOpen(x.slug)}
            aria-label={`Ver a ficha de ${x.name}`}
          >
            <Device {...drawn(x)} />
          </button>
        ))}
      </div>
      <div className="sr-copy" key={p.slug}>
        <p className="sr-kind">
          {p.brand}, {condition(p).toLowerCase()}, {configName(v)}
        </p>
        <h2>{p.name}</h2>
        {was && <p className="sr-deal">Oferta{v.until && ` até ${dateBr(v.until).slice(0, 5)}`}</p>}
        <p className="sr-price">
          {money(v.from)}
          <Was price={was} />
        </p>
        {credit.rate !== null && n > 1 && (
          <p className="sr-plan">
            ou{" "}
            <b>
              {n}x de {money(part)}
            </b>
            {credit.rate === 0 ? " sem juros" : `, total de ${money(Math.round(part * n * 100) / 100)}`}
          </p>
        )}
        <p className="stock" data-n={Math.min(v.stock, 2)}>
          {stockText(v.stock, v.pending)}
          {p.warranty > 0 && `, garantia de ${span(p.warranty)}`}
        </p>
        <Scan value={qrTarget(p.slug, p.name)} label={`QR Code de ${p.name}`}>
          {site.url ? "Aponte a câmera e leve esta ficha no celular." : "Aponte a câmera e pergunte deste aparelho no WhatsApp."}
          {demo && <small>Preço de referência e estoque de demonstração.</small>}
        </Scan>
      </div>
    </section>
  );
}

export function AppraisePanel({ on }: Panel) {
  return (
    <section className="sr-panel sr-appraise" data-on={on} inert={!on} aria-label="Avaliação do usado">
      <div className="sr-stand">
        <Device glyph="?" sub="" tier="base" inches={6.9} damage="scratch" />
      </div>
      <div className="sr-copy">
        <h2 className="sr-title">
          <span>Avalie</span> <span>pelo celular.</span>
        </h2>
        <Scan value={site.url ? `${site.url}/avaliar` : whatsappUrl("Olá, LeoCell! Quero avaliar meu celular usado.")} label="QR Code da avaliação de usados">
          Aponte a câmera, conte como está o seu aparelho e mande para a loja pelo WhatsApp. Ou pergunte no balcão.
        </Scan>
      </div>
    </section>
  );
}

export function GoodsPanel({ on, goods, demo, onOpen }: Panel & { goods: Accessory[]; demo: boolean; onOpen: (slug: string) => void }) {
  return (
    <section className="sr-panel sr-goods" data-on={on} inert={!on} data-look="acessorios" aria-label="Acessórios">
      <h2 className="sr-title">
        <span>Leve</span> <span>junto.</span>
      </h2>
      <ul>
        {goods.map((a, i) => (
          <li key={a.slug} style={{ "--i": i } as React.CSSProperties}>
            <button type="button" onClick={() => onOpen(a.slug)}>
              <Photo path={a.photos[0]} alt="">
                <Art kind={a.art} />
              </Photo>
              <span className="sr-good">
                <b>{a.name}</b>
                <span>{a.note}</span>
                <span className="sr-good-price">
                  {money(a.price)}
                  <Was price={a.was} />
                </span>
                {a.was && <span className="sr-deal">Oferta{a.until && ` até ${dateBr(a.until).slice(0, 5)}`}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {demo && <p className="sr-fine">Preços de referência e estoque de demonstração.</p>}
    </section>
  );
}

export function StorePanel({ on }: Panel) {
  return (
    <section className="sr-panel sr-store" data-on={on} inert={!on} aria-label="Fale com a loja">
      <div className="sr-mascot">
        <Mascot />
      </div>
      <div className="sr-copy">
        <h2 className="sr-title">
          <span>Leve a loja</span> <span>no bolso.</span>
        </h2>
        <dl>
          <div>
            <dt>Horário</dt>
            <dd>{site.hours}</dd>
          </div>
          <div>
            <dt>WhatsApp</dt>
            <dd>{site.phone}</dd>
          </div>
          <div>
            <dt>Instagram</dt>
            <dd>@{site.instagram}</dd>
          </div>
        </dl>
        <Scan value={site.url ?? whatsappUrl("Olá, LeoCell! Vim pela tela da loja.")} label="QR Code da loja">
          {site.url ? "Aponte a câmera e abra o site da loja." : "Aponte a câmera e chame a loja no WhatsApp."}
        </Scan>
      </div>
    </section>
  );
}
