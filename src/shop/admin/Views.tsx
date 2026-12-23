"use client";
import { useEffect, useState } from "react";
import type { Ranked } from "./backend";
import { usePanel } from "./Panel";

const periods = [
  [7, "7 dias"],
  [30, "30 dias"],
  [90, "90 dias"],
] as const;

export function Views() {
  const { api, data, act } = usePanel();
  const [days, setDays] = useState<number>(30);
  const [list, setList] = useState<Ranked[] | null>(null);
  useEffect(() => {
    let on = true;
    void act(async () => {
      const r = await api.views(days);
      if (on) setList(r);
    });
    return () => void (on = false);
  }, [api, act, days]);

  const rows = (list ?? []).flatMap((r) => {
    const p = data.products.find((p) => p.id === r.product_id);
    return p ? [{ ...r, p, stock: p.variants.reduce((n, v) => n + (v.active ? v.stock : 0), 0), on: p.variants.some((v) => v.active) }] : [];
  });
  const top = rows[0]?.total ?? 1;
  const sum = rows.reduce((n, r) => n + r.total, 0);

  return (
    <>
      <div className="chips group-chips" role="group" aria-label="Período">
        {periods.map(([n, label]) => (
          <label key={n} className="chip">
            <input type="radio" name="periodo" checked={n === days} onChange={() => setDays(n)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
      {list && rows.length === 0 ? (
        <p className="nothing">Ninguém abriu uma ficha neste período. Cada cliente que abre um produto no catálogo soma aqui, uma vez por visita.</p>
      ) : (
        <>
          <p className="views-sum" aria-live="polite">
            {list ? `${sum.toLocaleString("pt-BR")} ${sum === 1 ? "ficha aberta" : "fichas abertas"} nos últimos ${days} dias` : "Contando"}
          </p>
          <table className="ranking">
            <thead className="sr-only">
              <tr>
                <th scope="col">Produto</th>
                <th scope="col">Vezes que a ficha foi aberta</th>
                <th scope="col">Situação</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.product_id} title={`${r.p.name}: ${((r.total / sum) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% das fichas abertas`}>
                  <th scope="row">{r.p.name}</th>
                  <td className="bar">
                    <i style={{ "--w": r.total / top } as React.CSSProperties} />
                    <span>{r.total.toLocaleString("pt-BR")}</span>
                  </td>
                  <td>{!r.on ? <span className="flag">Fora do site</span> : r.stock === 0 ? <span className="flag">Sem estoque</span> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}
