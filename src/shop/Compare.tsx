"use client";
import { useState } from "react";
import { condition, money, stockText, storage, type Phone } from "@/lib/catalog";
import { span } from "@/lib/product";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { Was } from "./Catalog";
import { Device, drawn } from "./Device";
import { Dialog } from "./Dialog";

type Props = { phones: Phone[]; picked: string[]; setPicked: (l: string[]) => void; onOpen: (slug: string) => void; onClose: () => void };

export function Compare({ phones, picked, setPicked, onOpen, onClose }: Props) {
  const [gb, setGb] = useState<Record<string, number>>({});
  // sempre há uma vaga aberta para o segundo e o terceiro aparelho
  const slots = [...picked, ...(picked.length < 3 ? [""] : [])];
  const cols = slots.map((slug) => {
    const p = phones.find((p) => p.slug === slug);
    return p ? { p, v: p.variants.find((v) => v.gb === gb[slug]) ?? p.variants[0] } : null;
  });
  const real = cols.filter((c) => c !== null);
  const low = Math.min(...real.map((c) => c.v.price));
  const swap = (i: number, slug: string) => setPicked(slots.map((s, j) => (j === i ? slug : s)).filter(Boolean));

  const rows: [string, (c: { p: Phone; v: Phone["variants"][number] }) => React.ReactNode, ((p: Phone) => number | null)?][] = [
    [
      "Preço",
      ({ v }) => (
        <>
          <b className="versus-price">
            {money(v.price)}
            <Was price={v.was} />
          </b>
          {real.length > 1 && <small>{v.price === low ? "o mais barato" : `${money(v.price - low)} a mais`}</small>}
        </>
      ),
    ],
    ["Estoque", ({ v }) => stockText(v.stock)],
    ["Estado", ({ p }) => condition(p)],
    ["Tela", ({ p }) => `${p.inches.toLocaleString("pt-BR")}″`, (p) => p.inches],
    ["Câmera principal", ({ p }) => `${p.mp} MP`, (p) => p.mp],
    ["Bateria", ({ p }) => (p.mah ? `${p.mah.toLocaleString("pt-BR")} mAh` : p.brand === "Apple" ? "A Apple não informa" : "Pergunte à loja"), (p) => p.mah],
    ["Rede", ({ p }) => p.net, (p) => +p.net[0]],
    ...(real.some((c) => c.p.warranty)
      ? [["Garantia", ({ p }: { p: Phone }) => (p.warranty ? span(p.warranty) : "Pergunte à loja"), (p: Phone) => p.warranty] as (typeof rows)[number]]
      : []),
  ];
  const names = new Intl.ListFormat("pt-BR").format(real.map((c) => `${c.p.name} ${storage(c.v.gb)}`));

  return (
    <Dialog className="versus" label="Comparar aparelhos" onClose={onClose}>
      <h2 className="title">
        <span>Lado a lado,</span> <span>em escala.</span>
      </h2>
      <div className="versus-scroll">
        <table style={{ "--n": slots.length } as React.CSSProperties}>
          <thead>
            <tr>
              <td />
              {cols.map((c, i) => (
                <th key={i} scope="col">
                  <div className="versus-stand">{c && <Device {...drawn(c.p)} />}</div>
                  <label className="swap">
                    <span aria-hidden>{c?.p.name ?? "Escolha um aparelho"}</span>
                    <select aria-label={`Aparelho ${i + 1}`} value={c?.p.slug ?? ""} onChange={(e) => swap(i, e.target.value)}>
                      <option value="">{c ? "Tirar da comparação" : "Escolha um aparelho"}</option>
                      {[...new Set(phones.map((p) => p.brand))].map((b) => (
                        <optgroup key={b} label={b}>
                          {phones
                            .filter((p) => p.brand === b && (p.slug === c?.p.slug || !picked.includes(p.slug)))
                            .map((p) => (
                              <option key={p.slug} value={p.slug}>
                                {p.name}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                  {c && (
                    <select aria-label={`Armazenamento do ${c.p.name}`} value={c.v.gb} onChange={(e) => setGb({ ...gb, [c.p.slug]: +e.target.value })}>
                      {c.p.variants.map((v) => (
                        <option key={v.sku} value={v.gb}>
                          {storage(v.gb)}
                        </option>
                      ))}
                    </select>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, cell, rank]) => {
              const vals = rank ? real.map((c) => rank(c.p)) : [];
              const top = vals.length > 1 && !vals.includes(null) && new Set(vals).size > 1 ? Math.max(...(vals as number[])) : null;
              return (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  {cols.map((c, i) => (
                    <td key={i} data-top={(c && rank && top !== null && rank(c.p) === top) || undefined}>
                      {c && cell(c)}
                    </td>
                  ))}
                </tr>
              );
            })}
            <tr>
              <th scope="row">Ficha</th>
              {cols.map((c, i) => (
                <td key={i}>
                  {c && (
                    <button type="button" className="text-btn" onClick={() => (onClose(), onOpen(c.p.slug))}>
                      Abrir ficha
                    </button>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <div className="versus-foot">
        <p className="fine-note">Os desenhos seguem o tamanho da tela. Mais megapixels não garante foto melhor: teste as câmeras no balcão.</p>
        {real.length > 1 && (
          <WhatsAppButton message={`Olá, LeoCell! Estou em dúvida entre ${names}. Qual combina mais comigo?`} className="btn-green">
            Pedir opinião da loja
          </WhatsAppButton>
        )}
      </div>
    </Dialog>
  );
}
