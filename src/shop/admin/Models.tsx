"use client";
import { useMemo, useState } from "react";
import { brands, slugify, storage } from "@/lib/catalog";
import { matches, words } from "@/lib/find";
import { groups, labels, specText, units, type SpecKey, type Specs } from "@/lib/specs";
import type { Config, Model } from "./backend";
import { AreaField, NumberField, PickField, TextField } from "./fields";
import { FormDialog } from "./FormDialog";
import { usePanel } from "./Panel";
import { findModel } from "./parts";

/** ficha conferida nos sites dos fabricantes (public/fichas.json, npm run fichas) */
type Sheet = Omit<Model, "model_configs" | "model_evidence" | "note"> & {
  note?: string;
  configs: Pick<Config, "gb" | "ram" | "color" | "code" | "ean">[];
  sources: { name: string; url: string; on: string }[];
  pending: Record<string, string>;
};
let cache: Promise<Sheet[]> | null = null;
/** baixa uma vez por visita: abrir formulário não consulta a internet */
const sheets = () =>
  (cache ??= fetch("/fichas.json")
    .then((r) => (r.ok ? (r.json() as Promise<Sheet[]>) : Promise.reject(new Error(String(r.status)))))
    .catch((e) => {
      cache = null;
      throw e;
    }));

const keysOf = groups.flatMap(([, k]) => k);
/** tela externa só conta em dobrável */
const wantedKeys = (m: Pick<Model, "specs">) => keysOf.filter((k) => !k.startsWith("cover") || m.specs.coverInches !== undefined || m.specs.coverScreen !== undefined);
const share = (m: Pick<Model, "specs">) => {
  const k = wantedKeys(m);
  return Math.round((k.filter((x) => m.specs[x] !== undefined).length / k.length) * 100);
};
type Diff = { model: string; field: string; now: unknown; next: unknown };

export function Models() {
  const { api, data, act, say, refresh } = usePanel();
  const models = useMemo(() => data.stock?.models ?? [], [data.stock]);
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("");
  const [open, setOpen] = useState<Model | "new" | null>(null);
  const [diffs, setDiffs] = useState<Diff[] | null>(null);
  const [busy, setBusy] = useState(false);
  if (!data.stock) return <p className="nothing">As fichas técnicas ficam no banco de dados da loja. No site elas aparecem na página de cada aparelho.</p>;

  const shown = models.filter((m) => (!brand || m.brand === brand) && matches(`${m.brand} ${m.name} ${m.codes.join(" ")} ${m.region}`, words(query)));
  const pending = (m: Model) => Object.keys(m.model_evidence?.pending ?? {}).length;
  const all = [...new Set([...brands, ...models.map((m) => m.brand)])].filter((b) => models.some((m) => m.brand === b));
  const update = async () => {
    setBusy(true);
    let r: Awaited<ReturnType<typeof api.loadModels>> | null = null;
    const ok = await act(async () => {
      r = await api.loadModels(await sheets());
      await refresh();
    });
    setBusy(false);
    if (!ok || !r) return;
    const { added, filled, diffs } = r as Awaited<ReturnType<typeof api.loadModels>>;
    setDiffs(diffs);
    if (!diffs.length) say(added || filled ? `Entraram ${added} fichas novas e ${filled} campos que faltavam.` : "As fichas já estão iguais às verificadas.");
  };

  return (
    <>
      <div className="manage-bar">
        <div className="search">
          <label htmlFor="busca">Procurar por modelo ou código do fabricante</label>
          <input id="busca" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="iPhone 15, SM-A176B" autoComplete="off" />
        </div>
        <div className="manage-do">
          <button type="button" className="btn btn-green" onClick={() => setOpen("new")}>
            Cadastrar ficha
          </button>
          <button type="button" className="btn" disabled={busy} onClick={update}>
            {busy ? "Comparando" : "Comparar com as verificadas"}
          </button>
        </div>
      </div>
      <div className="chips group-chips" role="group" aria-label="Marca">
        {["", ...all].map((b) => {
          const own = models.filter((m) => !b || m.brand === b);
          return (
            <label key={b} className="chip">
              <input type="radio" name="marca" checked={brand === b} onChange={() => setBrand(b)} />
              <span>
                {b || "Todas"}, {own.length ? Math.round(own.reduce((n, m) => n + share(m), 0) / own.length) : 0}% preenchido
              </span>
            </label>
          );
        })}
      </div>
      {shown.length === 0 ? (
        <p className="nothing">Nenhuma ficha com essa busca.</p>
      ) : (
        <ul className="records model-list">
          {shown.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => setOpen(m)}>
                <b>{m.name}</b>
                <small>
                  {m.capacities.map(storage).join(", ") || "sem capacidade confirmada"}
                  {m.codes.length > 0 && ` · ${m.codes.join(", ")}`}
                </small>
              </button>
              <span className="coverage" style={{ "--n": share(m) } as React.CSSProperties}>
                {share(m)}%<small>{pending(m) ? `${pending(m)} a conferir` : "completa"}</small>
              </span>
            </li>
          ))}
        </ul>
      )}
      {open && <ModelForm key={open === "new" ? "new" : open.id} model={open === "new" ? null : open} models={models} onClose={() => setOpen(null)} />}
      {diffs && diffs.length > 0 && <Diffs diffs={diffs} models={models} onClose={() => setDiffs(null)} />}
    </>
  );
}

/** nada do que a loja validou é trocado sem ver o antes e o depois */
function Diffs({ diffs, models, onClose }: { diffs: Diff[]; models: Model[]; onClose: () => void }) {
  const { api, act, refresh } = usePanel();
  const [take, setTake] = useState<string[]>([]);
  const key = (d: Diff) => `${d.model}/${d.field}`;
  const text = (d: Diff, v: unknown) => specText(d.field as SpecKey, v as string | number);
  return (
    <FormDialog
      label={`${diffs.length} ${diffs.length === 1 ? "diferença" : "diferenças"}`}
      save={take.length ? `Trocar ${take.length}` : "Manter tudo como está"}
      dirty={take.length > 0}
      onClose={onClose}
      onSave={async () =>
        !take.length ||
        act(async () => {
          for (const id of new Set(diffs.filter((d) => take.includes(key(d))).map((d) => d.model))) {
            const m = models.find((x) => x.id === id)!;
            const specs = { ...m.specs, ...Object.fromEntries(diffs.filter((d) => d.model === id && take.includes(key(d))).map((d) => [d.field, d.next])) };
            await api.saveModel({ ...plain(m), specs, source: "Ficha verificada do fabricante" });
          }
          await refresh();
        }, "Fichas atualizadas.")
      }
    >
      <p>A ficha verificada diz uma coisa e a da loja diz outra. Marque só o que quer trocar.</p>
      <ul className="review">
        {diffs.map((d) => (
          <li key={key(d)}>
            <label className="check">
              <input type="checkbox" checked={take.includes(key(d))} onChange={(e) => setTake(e.target.checked ? [...take, key(d)] : take.filter((x) => x !== key(d)))} />
              <span>
                <b>
                  {models.find((m) => m.id === d.model)?.name}, {labels[d.field as SpecKey]?.toLowerCase()}
                </b>
                <br />
                Na loja: {text(d, d.now)}
                <br />
                Verificada: {text(d, d.next)}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </FormDialog>
  );
}

const plain = (m: Model) => ({
  id: m.id,
  brand: m.brand,
  name: m.name,
  region: m.region,
  note: m.note,
  codes: m.codes,
  capacities: m.capacities,
  colors: m.colors,
  specs: m.specs,
  sources: m.model_evidence?.sources ?? [],
  pending: m.model_evidence?.pending ?? {},
});
const listOf = (s: string) => [
  ...new Set(
    s
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
const sizes = [32, 64, 128, 256, 512, 1024, 2048];

function ModelForm({ model, models, onClose }: { model: Model | null; models: Model[]; onClose: () => void }) {
  const { api, act, say, refresh } = usePanel();
  const [m, setM] = useState(() =>
    model
      ? plain(model)
      : ({ id: "", brand: "", name: "", region: "BR", note: "", codes: [], capacities: [], colors: [], specs: {}, sources: [], pending: {} } as ReturnType<typeof plain>),
  );
  const [codes, setCodes] = useState(m.codes.join(", "));
  const [colors, setColors] = useState(m.colors.join(", "));
  const [configs, setConfigs] = useState<Sheet["configs"]>([]);
  const [source, setSource] = useState("");
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [found, setFound] = useState<Sheet | null | undefined>(undefined);
  const set = (c: Partial<typeof m>) => (setDirty(true), setM((x) => ({ ...x, ...c })));
  const setSpec = (k: SpecKey, v: string | number | null) => {
    const { [k]: _, ...rest } = m.specs;
    const { [k]: __, ...left } = m.pending;
    // preencher tira a pendência; esvaziar deixa o campo ausente, nunca zero
    set(v === null || v === "" ? { specs: rest } : { specs: { ...rest, [k]: v }, pending: left });
  };
  const verified = async () => {
    try {
      const key = m.name || codes;
      const list = await sheets();
      const hit = findModel(
        key,
        list.map((s) => ({ ...s, note: s.note ?? "", model_evidence: null, model_configs: s.configs.map((c) => ({ ...c, model_id: s.id, source: "fabricante" as const })) })),
      );
      const s = list.find((x) => x.id === hit?.id) ?? null;
      setFound(s);
      if (!s) return;
      if (!model && models.some((x) => x.id === s.id)) return say(`${s.name} já tem ficha. Procure na lista.`, true);
      const conflicts = Object.entries(s.specs).filter(([k, v]) => m.specs[k as SpecKey] !== undefined && m.specs[k as SpecKey] !== v);
      set({
        ...(model ? {} : { id: s.id, brand: s.brand, name: s.name, region: s.region, note: s.note ?? "" }),
        capacities: [...new Set([...m.capacities, ...s.capacities])].sort((a, b) => a - b),
        // só preenche o que falta: o que a loja escreveu fica
        specs: { ...s.specs, ...m.specs } as Specs,
        sources: s.sources,
        pending: Object.fromEntries(Object.entries(s.pending).filter(([k]) => m.specs[k as SpecKey] === undefined)),
      });
      setCodes([...new Set([...listOf(codes), ...s.codes])].join(", "));
      setColors([...new Set([...listOf(colors), ...s.colors])].join(", "));
      setConfigs(s.configs);
      setVersion((v) => v + 1);
      say(conflicts.length ? `Preenchido. ${conflicts.length} campos da loja eram diferentes e ficaram como estavam.` : "Preenchido com a ficha verificada. Confira e salve.");
    } catch {
      say("Não deu para abrir as fichas verificadas. Tente de novo.", true);
    }
  };
  const changed = !!model && JSON.stringify(m.specs) !== JSON.stringify(model.specs);
  const official = !model && found !== undefined && found !== null;

  return (
    <FormDialog
      label={model ? model.name : "Ficha nova"}
      dirty={dirty}
      onClose={onClose}
      onSave={() =>
        act(async () => {
          await api.saveModel({
            ...m,
            id: model?.id ?? (m.id || slugify(m.name)),
            name: m.name.trim(),
            codes: listOf(codes),
            colors: listOf(colors),
            configs: configs.map((c) => ({ ...c, source: "fabricante" })),
            is_new: !model,
            source: source || (official ? "Ficha verificada do fabricante" : ""),
            official,
          });
          await refresh();
        }, `Ficha ${m.name.trim()} salva.`)
      }
    >
      <div className="fields">
        <PickField label="Marca" list={[...brands]} value={m.brand} onChange={(brand) => set({ brand })} required maxLength={40} />
        <TextField
          label="Modelo exato"
          value={m.name}
          onChange={(name) => set({ name })}
          required
          maxLength={80}
          readOnly={!!model}
          placeholder="Galaxy A17 5G"
          autoComplete="off"
        />
        <TextField
          label="Códigos do fabricante"
          value={codes}
          onChange={(v) => (setDirty(true), setCodes(v))}
          placeholder="SM-A176B/DS"
          hint="Separe por vírgula."
          autoComplete="off"
        />
        <PickField label="País ou região" list={["BR", "Global", "US"]} value={m.region} onChange={(region) => set({ region })} required maxLength={20} />
      </div>
      <button type="button" className="btn" disabled={!m.name.trim() && !codes.trim()} onClick={verified}>
        Preencher com ficha verificada
      </button>
      {found === null && <p className="gone">Este modelo não está entre as fichas verificadas. Preencha pela caixa ou pelo site do fabricante e diga a fonte.</p>}

      <fieldset>
        <legend>Capacidades de fábrica</legend>
        <div className="chips">
          {[...new Set([...sizes, ...m.capacities])]
            .sort((a, b) => a - b)
            .map((g) => (
              <label key={g} className="chip">
                <input
                  type="checkbox"
                  checked={m.capacities.includes(g)}
                  onChange={(e) => set({ capacities: e.target.checked ? [...m.capacities, g].sort((a, b) => a - b) : m.capacities.filter((x) => x !== g) })}
                />
                <span>{storage(g)}</span>
              </label>
            ))}
        </div>
      </fieldset>
      <TextField label="Cores oficiais" value={colors} onChange={(v) => (setDirty(true), setColors(v))} hint="Separe por vírgula." autoComplete="off" />

      {groups.map(([title, keys]) => (
        <details key={title} className="more" open={!!model || undefined}>
          <summary>
            {title}, {keys.filter((k) => m.specs[k] !== undefined).length} de {keys.length}
          </summary>
          <div className="fields" key={version}>
            {keys.map((k) => {
              const why =
                m.specs[k] === undefined
                  ? m.pending[k]
                  : model?.model_evidence?.fields[k]
                    ? `${model.model_evidence.fields[k].source}, por ${model.model_evidence.fields[k].by}`
                    : undefined;
              const v = m.specs[k];
              return k in units ? (
                <NumberField
                  key={k}
                  label={labels[k]}
                  value={typeof v === "number" ? v : null}
                  onChange={(x) => setSpec(k, x)}
                  max={99999}
                  decimal
                  placeholder="a conferir"
                  hint={why}
                />
              ) : (
                <TextField
                  key={k}
                  label={labels[k]}
                  value={String(v ?? "")}
                  onChange={(x) => setSpec(k, x)}
                  maxLength={400}
                  placeholder="a conferir"
                  hint={why}
                  autoComplete="off"
                />
              );
            })}
          </div>
        </details>
      ))}
      <AreaField label="Observação da ficha" value={m.note} onChange={(note) => set({ note })} max={400} />
      {(changed || (!model && !official)) && (
        <TextField
          label="De onde veio este dado?"
          value={source}
          onChange={setSource}
          required
          maxLength={120}
          placeholder="caixa do aparelho, site do fabricante"
          hint="Fica registrado com o seu nome e a data."
        />
      )}
      {m.sources.length > 0 && (
        <p className="fine-note">
          Fontes:{" "}
          {m.sources.map((s, i) => (
            <span key={s.url}>
              {i > 0 && ", "}
              <a href={s.url} target="_blank" rel="noopener noreferrer">
                {s.name}
              </a>{" "}
              ({s.on.split("-").reverse().join("/")})
            </span>
          ))}
        </p>
      )}
      {model && model.model_configs.length > 0 && (
        <details className="more">
          <summary>Combinações confirmadas ({model.model_configs.length})</summary>
          <ul className="levels">
            {model.model_configs.map((c, i) => (
              <li key={i}>
                <span>{[storage(c.gb), c.ram && `${c.ram} GB de RAM`, c.color ?? "cor a confirmar"].filter(Boolean).join(" · ")}</span>
                <small>{c.source === "loja" ? "conferida pela loja" : (c.code ?? "fabricante")}</small>
              </li>
            ))}
          </ul>
        </details>
      )}
    </FormDialog>
  );
}
