"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { similar, slugify, type Kind } from "@/lib/catalog";
import { pickModel } from "@/lib/find";
import { fields, type Attrs } from "@/lib/goods";
import { Failure, type Fit, type Model, type Movement } from "./backend";
import { Chips, PickField, SelectField, Sure } from "./fields";
import { usePanel } from "./Panel";
import { lists, moveNames, signed, when, type StockData } from "./rows";

/** identidade do envio: a mesma até dar certo, para um clique repetido ou uma queda de rede não lançar duas vezes */
export function useOp() {
  const id = useRef("");
  const now = () => (id.current ||= crypto.randomUUID());
  const renew = () => void (id.current = "");
  return { now, renew };
}

export const realPlaces = (stock: StockData) => stock.places.filter((l) => !l.demo && !l.archived);
/** o local escrito vira o local da loja; se ainda não existe, é criado na hora de salvar */
export function usePlace(stock: StockData) {
  const { api } = usePanel();
  const made = useRef<Record<string, number>>({});
  return useCallback(
    async (name: string) => {
      const key = slugify(name);
      if (!key) throw new Failure("Escolha o local da peça.");
      const old = realPlaces(stock).find((l) => slugify(l.name) === key)?.id ?? made.current[key];
      return old ?? (made.current[key] = await api.savePlace(null, name.trim()));
    },
    [api, stock],
  );
}
export const lastPlace = { name: "" };
export function PlaceField({ stock, value, onChange, label = "Local", hint }: { stock: StockData; value: string; onChange: (v: string) => void; label?: string; hint?: string }) {
  const names = realPlaces(stock).map((l) => l.name);
  const fresh = value.trim() && !names.some((n) => slugify(n) === slugify(value));
  return (
    <PickField
      label={label}
      value={value}
      onChange={onChange}
      list={names}
      required
      maxLength={40}
      placeholder="A1"
      hint={fresh ? `Local novo: ${value.trim()} será criado.` : hint}
    />
  );
}

/** acha a ficha pelo nome, pelo código do fabricante ou pelo código de barras da caixa */
export function findModel(text: string, models: Model[]) {
  const key = slugify(text);
  if (!key) return undefined;
  return (
    models.find((m) => slugify(m.name) === key) ??
    (key.length >= 5
      ? models.find(
          (m) => m.codes.some((c) => slugify(c) === key || slugify(c).startsWith(`${key}-`)) || m.model_configs.some((c) => [c.code, c.ean].some((x) => x && slugify(x) === key)),
        )
      : undefined)
  );
}

export function ModelField({
  models,
  value,
  onPick,
  label,
  hint,
  required,
}: {
  models: Model[];
  value: string;
  onPick: (id: string) => void;
  label: string;
  hint?: string;
  required?: boolean;
}) {
  const [text, setText] = useState(() => models.find((m) => m.id === value)?.name ?? "");
  const found = findModel(text, models);
  const many = !found && text.trim() ? pickModel(text, models).ids.length : 0;
  return (
    <PickField
      label={label}
      value={text}
      required={required}
      list={models.map((m) => m.name)}
      placeholder="iPhone 15"
      hint={
        found && slugify(found.name) !== slugify(text) ? `É o ${found.name}.` : !found && text.trim().length > 3 && !many ? "Modelo sem ficha. Cadastre em Fichas técnicas." : hint
      }
      onChange={(t) => {
        setText(t);
        onPick(findModel(t, models)?.id ?? "");
      }}
      onBlur={() => found && setText(found.name)}
    />
  );
}

export const proofs: Record<Fit["proof"], string> = { embalagem: "Está na embalagem", fabricante: "O fabricante informa", conferencia: "A loja testou no aparelho" };
/** uma capa pode servir em mais de um aparelho: continua sendo uma mercadoria só, com um saldo só */
export function FitsField({
  stock,
  value,
  onChange,
  proof,
  onProof,
}: {
  stock: StockData;
  value: Fit[];
  onChange: (v: Fit[]) => void;
  proof: string;
  onProof: (v: Fit["proof"]) => void;
}) {
  const [text, setText] = useState("");
  const id = useId();
  const found = findModel(text, stock.models);
  const has = !!found && value.some((f) => f.model_id === found.id);
  const add = () => {
    if (!found || has) return;
    onChange([...value, { model_id: found.id, proof: (proof || "embalagem") as Fit["proof"], detail: "" }]);
    setText("");
  };
  return (
    <fieldset className="fits">
      <legend>Serve em</legend>
      {value.length > 0 && (
        <ul className="fit-list">
          {value.map((f) => {
            const m = stock.models.find((x) => x.id === f.model_id);
            const change = (c: Partial<Fit>) => onChange(value.map((x) => (x.model_id === f.model_id ? { ...x, ...c } : x)));
            return (
              <li key={f.model_id}>
                <b>{m?.name ?? f.model_id}</b>
                <input
                  aria-label={`Edição ou versão do ${m?.name}, se mudar o encaixe`}
                  placeholder="edição ou versão, se mudar o encaixe"
                  value={f.detail}
                  maxLength={120}
                  onChange={(e) => change({ detail: e.target.value })}
                />
                <button type="button" className="text-btn" onClick={() => onChange(value.filter((x) => x.model_id !== f.model_id))}>
                  Tirar<span className="sr-only"> {m?.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="fit-add">
        <label className="field">
          {value.length ? "Serve também em" : "Modelo do aparelho"}
          <input
            list={id}
            value={text}
            placeholder="iPhone 15"
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
          <datalist id={id}>
            {stock.models.map((m) => (
              <option key={m.id} value={m.name} />
            ))}
          </datalist>
        </label>
        <button type="button" className="btn" disabled={!found || has} onClick={add}>
          Somar modelo
        </button>
      </div>
      {text.trim().length > 3 && !found && <p className="fine-note">Escreva o nome exato da lista. Modelo novo se cadastra em Fichas técnicas.</p>}
      <SelectField
        label="Como o encaixe foi confirmado?"
        value={proof}
        required={value.length > 0}
        onChange={(v) => {
          onProof(v as Fit["proof"]);
          if (v) onChange(value.map((f) => ({ ...f, proof: v as Fit["proof"] })));
        }}
        hint="Tamanho de tela ou nome parecido não confirma encaixe."
      >
        <option value="">Escolha</option>
        {Object.entries(proofs).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </SelectField>
    </fieldset>
  );
}

/** campos próprios da categoria (src/lib/goods.ts) */
export function KindFields({ stock, kind, attrs, onChange, advanced }: { stock: StockData; kind: Kind; attrs: Attrs; onChange: (v: Attrs) => void; advanced?: boolean }) {
  const list = lists(stock);
  const set = (key: string, v: string | string[]) => {
    const next: Attrs = { ...attrs, [key]: v };
    if (!v.length) delete next[key];
    onChange(next);
  };
  const shown = fields[kind].list.filter((f) => !!f.advanced === !!advanced);
  return (
    <>
      <div className="fields">
        {shown
          .filter((f) => !f.many)
          .map((f) =>
            f.fixed ? (
              <SelectField key={f.key} label={f.label} hint={f.hint} value={(attrs[f.key] as string) ?? ""} onChange={(v) => set(f.key, v)}>
                <option value="">Não informar</option>
                {f.options!.map((o) => (
                  <option key={o} value={o}>
                    {o === similar ? "Similar (paralelo)" : o}
                  </option>
                ))}
              </SelectField>
            ) : (
              <PickField
                key={f.key}
                label={f.label}
                hint={f.hint}
                required={f.required}
                list={list.used(kind, f.key)}
                value={(attrs[f.key] as string) ?? ""}
                onChange={(v) => set(f.key, v)}
                maxLength={60}
                placeholder={f.required ? undefined : "opcional"}
              />
            ),
          )}
      </div>
      {shown
        .filter((f) => f.many)
        .map((f) => (
          <Chips key={f.key} legend={f.label} hint={f.hint} list={list.used(kind, f.key)} value={(attrs[f.key] as string[]) ?? []} onChange={(v) => set(f.key, v)} />
        ))}
    </>
  );
}

const designs = [
  ["", "Escolha"],
  ["lisa", "Lisa"],
  ["estampada", "Estampada"],
  ["conferir", "A conferir"],
] as const;
/** desenho e nome da estampa: cada arte é uma variação */
export function DesignFields({ stock, attrs, onChange }: { stock: StockData; attrs: Attrs; onChange: (v: Attrs) => void }) {
  const list = lists(stock);
  return (
    <>
      <SelectField
        label="Desenho"
        required
        value={attrs.design ?? ""}
        onChange={(design) => {
          const { print, printCode, theme, ...rest } = attrs;
          onChange({ ...(design === "estampada" ? { ...rest, print, printCode, theme } : rest), design: (design || undefined) as Attrs["design"] });
        }}
      >
        {designs.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </SelectField>
      {attrs.design === "estampada" && (
        <PickField
          label="Nome da estampa"
          required
          list={list.print}
          value={attrs.print ?? ""}
          onChange={(print) => onChange({ ...attrs, print })}
          maxLength={60}
          placeholder="Floral 02"
        />
      )}
    </>
  );
}

export function History({
  stock,
  of,
  onReturn,
  version,
}: {
  stock: StockData;
  of: { sku: string } | { unit: number };
  onReturn?: (m: Movement, left: number) => void;
  version: unknown;
}) {
  const { api, act } = usePanel();
  const [list, setList] = useState<Movement[] | null>(null);
  const key = JSON.stringify(of);
  useEffect(() => {
    let on = true;
    void act(async () => {
      const l = await api.history(JSON.parse(key));
      if (on) setList(l);
    });
    return () => void (on = false);
    // busca de novo quando o saldo muda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);
  const place = (id: number | null) => stock.places.find((l) => l.id === id)?.name;
  const back = (m: Movement) => (list ?? []).reduce((n, x) => n + (x.sale_id === m.id ? x.qty : 0), 0);
  return (
    <details className="history">
      <summary>Histórico</summary>
      {!list ? (
        <p role="status">Buscando</p>
      ) : !list.length ? (
        <p>Nenhum movimento ainda.</p>
      ) : (
        <ol>
          {list.map((m) => (
            <li key={m.id}>
              <b>
                {moveNames[m.kind] ?? m.kind} <span>{signed(m)}</span>
              </b>
              <small>
                {when(m.at)}, {m.by_email || "sistema"}
                {m.from_location && m.to_location
                  ? `, de ${place(m.from_location)} para ${place(m.to_location)}`
                  : place(m.from_location ?? m.to_location)
                    ? `, ${place(m.from_location ?? m.to_location)}`
                    : ""}
              </small>
              {m.reason && <p>{m.reason}</p>}
              {onReturn && m.kind === "venda" && back(m) < m.qty && (
                <Sure
                  ask="Registrar devolução"
                  sure="Confirmar: 1 peça volta ao estoque"
                  label={`Registrar devolução da venda de ${when(m.at)}`}
                  onYes={() => onReturn(m, m.qty - back(m))}
                />
              )}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}
