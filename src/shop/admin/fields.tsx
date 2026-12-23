"use client";
import { useId, useState } from "react";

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
