"use client";
import { useId, useState } from "react";
import { lineOf, makers, similar } from "@/lib/catalog";
import { options, tidy } from "@/lib/find";
import { Photo } from "../Photo";
import { Failure } from "./backend";
import { usePanel } from "./Panel";

export const typed = (v: number) => v.toLocaleString("pt-BR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 });
/** aceita 2.499,90, 2499,9 e 2499.90 */
export const parse = (s: string) => {
  const t = s.replace(/[^\d.,]/g, "");
  if (!t) return NaN;
  return Number(!t.includes(",") && /\.\d{1,2}$/.test(t) ? t.replace(/\.(?=.*\.)/g, "") : t.replace(/\./g, "").replace(",", "."));
};
export const validPrice = (v: number) => v > 0 && v < 1e6;
const cents = (v: number) => Math.round(v * 100) / 100;

/** célula que grava ao sair do campo ou no Enter; valor inválido volta ao anterior */
export function Cell({ value, label, className, money, onSave }: { value: number; label: string; className: string; money?: boolean; onSave: (v: number) => void }) {
  const [text, setText] = useState<string | null>(null);
  const done = () => {
    const v = text === null ? NaN : parse(text);
    setText(null);
    if (money ? validPrice(v) : v >= 0 && v <= 9999) {
      const next = money ? cents(v) : Math.round(v);
      if (next !== value) onSave(next);
    }
  };
  return (
    <input
      className={className}
      inputMode={money ? "decimal" : "numeric"}
      aria-label={label}
      value={text ?? typed(value)}
      onChange={(e) => setText(e.target.value)}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setText(null);
      }}
    />
  );
}

type Num = {
  label: string;
  value: number | null;
  onChange: (v: number | null) => void;
  min?: number;
  max: number;
  /** aceita vírgula; "price" mostra sempre os centavos */
  decimal?: boolean | "price";
  required?: boolean;
  hint?: string;
  placeholder?: string;
};
/** número em formulário: avisa no próprio campo quando sai do intervalo */
export function NumberField({ label, value, onChange, min = 0, max, decimal, required, hint, placeholder }: Num) {
  const [text, setText] = useState(value === null ? "" : decimal === "price" ? typed(value) : value.toLocaleString("pt-BR"));
  const read = (el: HTMLInputElement) => {
    const v = parse(el.value);
    const bad = el.value.trim() ? !(v >= min && v <= max) || (!decimal && !Number.isInteger(v)) : false;
    el.setCustomValidity(bad ? `Use um número de ${typed(min)} a ${typed(max)}.` : "");
    setText(el.value);
    onChange(el.value.trim() === "" || Number.isNaN(v) ? null : cents(v));
  };
  return (
    <Labelled label={label} hint={hint}>
      {(id) => (
        <input
          inputMode={decimal ? "decimal" : "numeric"}
          value={text}
          required={required}
          placeholder={placeholder}
          onChange={(e) => read(e.currentTarget)}
          autoComplete="off"
          aria-describedby={id}
        />
      )}
    </Labelled>
  );
}

/** a dica fica fora do nome do campo: leitores de tela leem uma coisa de cada vez */
function Labelled({ label, hint, children }: { label: string; hint?: string; children: (hintId?: string) => React.ReactNode }) {
  const id = useId();
  return (
    <div className="field">
      <label>
        {label}
        {children(hint ? id : undefined)}
      </label>
      {hint && <small id={id}>{hint}</small>}
    </div>
  );
}

export function TextField({
  label,
  hint,
  value,
  onChange,
  ...rest
}: { label: string; hint?: string; value: string; onChange: (v: string) => void } & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  return (
    <Labelled label={label} hint={hint}>
      {(id) => <input value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={id} {...rest} />}
    </Labelled>
  );
}

/** botão que pede confirmação no próprio lugar */
export function Sure({ ask, sure, onYes, className = "text-btn", label }: { ask: string; sure: string; onYes: () => void; className?: string; label?: string }) {
  const [on, setOn] = useState(false);
  return (
    <button
      type="button"
      className={className}
      data-sure={on || undefined}
      aria-label={on ? undefined : label}
      onBlur={() => setOn(false)}
      onClick={() => (on ? (setOn(false), onYes()) : setOn(true))}
    >
      {on ? sure : ask}
    </button>
  );
}

/** texto com lista: escolhe, procura ou escreve uma opção nova; "classica" vira "Clássica" sozinho */
export function PickField({
  list,
  value,
  onChange,
  ...rest
}: { label: string; hint?: string; value: string; list: string[]; onChange: (v: string) => void } & Omit<React.ComponentProps<"input">, "value" | "onChange" | "list">) {
  const id = useId();
  return (
    <>
      <TextField {...rest} value={value} list={id} autoComplete="off" onChange={onChange} onBlur={() => value.trim() && onChange(tidy(value, list))} />
      <datalist id={id}>
        {list.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </>
  );
}

export function SelectField({
  label,
  hint,
  value,
  onChange,
  children,
  ...rest
}: { label: string; hint?: string; value: string; onChange: (v: string) => void } & Omit<React.ComponentProps<"select">, "value" | "onChange">) {
  return (
    <Labelled label={label} hint={hint}>
      {(id) => (
        <select value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={id} {...rest}>
          {children}
        </select>
      )}
    </Labelled>
  );
}

const known = makers.flatMap(([, names]) => names);
const alsoCalled: Record<string, string> = {
  Xiaomi: "Redmi e Poco",
  Motorola: "Moto",
  Samsung: "Galaxy",
  Apple: "iPhone",
  Google: "Pixel",
  Jovi: "vivo no Brasil",
  vivo: "importado",
  Multi: "Multilaser",
};
const other = "outra";
/** marca do aparelho: a lista inteira à vista, o paralelo à parte, e espaço para escrever uma que falte */
export function BrandField({ value, own, onChange, parallel }: { value: string; own: string[]; onChange: (v: string) => void; parallel?: boolean }) {
  const [typing, setTyping] = useState(false);
  const mine = options([], own).filter((b) => b !== similar && !known.includes(b));
  const names = [...known, ...mine];
  const settle = () => {
    const name = tidy(value, [...names, similar, ...Object.keys(lineOf)]);
    const brand = lineOf[name] ?? name;
    if (brand !== value) onChange(brand);
    if (names.includes(brand) || brand === similar) setTyping(false);
  };
  const row = (b: string) => (
    <option key={b} value={b}>
      {alsoCalled[b] ? `${b} (${alsoCalled[b]})` : b}
    </option>
  );
  return (
    <>
      <SelectField
        label="Marca"
        value={typing ? other : value}
        required
        onChange={(b) => (setTyping(b === other), onChange(b === other ? "" : b))}
        hint={value === similar && !typing ? "Fica numa seção própria do site. Não use a marca imitada no nome, e confira o selo da Anatel." : undefined}
      >
        <option value="">Escolha a marca</option>
        <optgroup label={makers[0][0]}>{makers[0][1].map(row)}</optgroup>
        {parallel && (
          <optgroup label="Não é de marca original">
            <option value={similar}>Similar (paralelo)</option>
          </optgroup>
        )}
        {mine.length > 0 && <optgroup label="Escritas pela loja">{mine.map(row)}</optgroup>}
        <optgroup label={makers[1][0]}>{makers[1][1].map(row)}</optgroup>
        <option value={other}>Outra marca (escrever)</option>
      </SelectField>
      {typing && <TextField label="Nome da marca" value={value} onChange={onChange} onBlur={settle} required maxLength={40} autoComplete="off" autoFocus />}
    </>
  );
}

export function AreaField({ label, hint, value, onChange, max }: { label: string; hint?: string; value: string; onChange: (v: string) => void; max: number }) {
  return (
    <Labelled label={label} hint={hint}>
      {(id) => <textarea rows={2} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} aria-describedby={id} />}
    </Labelled>
  );
}

export function Chips({ legend, hint, list, value, onChange }: { legend: string; hint?: string; list: string[]; value: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips">
        {list.map((o) => (
          <label key={o} className="chip">
            <input type="checkbox" checked={value.includes(o)} onChange={() => onChange(value.includes(o) ? value.filter((x) => x !== o) : [...value, o])} />
            <span>{o}</span>
          </label>
        ))}
      </div>
      {hint && <p className="fine-note">{hint}</p>}
    </fieldset>
  );
}

export function Radios<T extends string>({
  legend,
  name,
  value,
  list,
  onPick,
}: {
  legend: string;
  name: string;
  value: T;
  list: readonly (readonly [T, string])[];
  onPick: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips">
        {list.map(([v, text]) => (
          <label key={v} className="chip">
            <input type="radio" name={name} checked={value === v} onChange={() => onPick(v)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** diminui a foto aqui mesmo: fica leve e perde a localização que o celular grava nela */
async function shrink(file: File) {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, 1400 / Math.max(image.width, image.height));
  const c = document.createElement("canvas");
  c.width = Math.round(image.width * k);
  c.height = Math.round(image.height * k);
  c.getContext("2d")!.drawImage(image, 0, 0, c.width, c.height);
  image.close();
  const blob = (type: string) => new Promise<Blob | null>((done) => c.toBlob(done, type, 0.82));
  const webp = await blob("image/webp");
  // navegador que não grava webp devolve outro formato
  return webp?.type === "image/webp" ? webp : (await blob("image/jpeg"))!;
}

export function PhotosField({ label, hint, value, onChange, max = 8 }: { label: string; hint?: string; value: string[]; onChange: (v: string[]) => void; max?: number }) {
  const { api, act } = usePanel();
  const [busy, setBusy] = useState(false);
  const add = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    const sent: string[] = [];
    await act(async () => {
      for (const f of [...files].slice(0, max - value.length)) {
        const small = await shrink(f).catch(() => {
          throw new Failure("Não deu para abrir essa foto. Use JPG, PNG ou WebP.");
        });
        sent.push(await api.upload(small));
      }
    });
    if (sent.length) onChange([...value, ...sent]);
    setBusy(false);
  };
  return (
    <div className="photos-field">
      <p>{label}</p>
      <ul>
        {value.map((path, i) => (
          <li key={path}>
            <Photo path={path} alt={`Foto ${i + 1}`}>
              <span>sem foto</span>
            </Photo>
            <button type="button" className="text-btn" onClick={() => onChange(value.filter((x) => x !== path))}>
              Tirar<span className="sr-only"> foto {i + 1}</span>
            </button>
          </li>
        ))}
        {value.length < max && (
          <li>
            <label className="btn" aria-busy={busy}>
              {busy ? "Enviando" : "Pôr foto"}
              <input type="file" accept="image/*" multiple className="sr-only" disabled={busy} onChange={(e) => (void add(e.target.files), (e.target.value = ""))} />
            </label>
          </li>
        )}
      </ul>
      {hint && <p className="fine-note">{hint}</p>}
    </div>
  );
}
