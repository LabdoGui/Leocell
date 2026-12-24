"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { VariantRow } from "@/lib/product";
import { hasDb } from "@/lib/store";
import { ShopHeader } from "../ShopHeader";
import { Failure, type Backend, type Data, type Me } from "./backend";
import { Login } from "./Login";
import { Models } from "./Models";
import { Offers } from "./Offers";
import { Products } from "./Products";
import { Settings } from "./Settings";
import { Stock } from "./Stock";
import { texts } from "./texts";
import { Views } from "./Views";
import { Warranties } from "./Warranties";

type Ctx = {
  api: Backend;
  me: Me;
  data: Data;
  /** faz, avisa o resultado e, se falhar, busca de novo o que está no banco */
  act: (job: () => Promise<unknown>, done?: string) => Promise<boolean>;
  say: (text: string, bad?: boolean) => void;
  refresh: () => Promise<void>;
  /** muda na tela antes da resposta do banco */
  patch: (skus: string[], change: Partial<VariantRow>) => void;
  /** último aviso: as janelas repetem o erro dentro delas, porque cobrem o rodapé */
  note: { text: string; bad: boolean };
};
const PanelContext = createContext<Ctx | null>(null);
export const usePanel = () => useContext(PanelContext)!;

const views = {
  estoque: ["Estoque", Stock],
  produtos: ["Produtos", Products],
  fichas: ["Fichas técnicas", Models],
  ofertas: ["Ofertas", Offers],
  garantias: ["Garantias", Warranties],
  vistos: ["Mais vistos", Views],
  ajustes: ["Ajustes", Settings],
} as const;
type View = keyof typeof views;
const isView = (s: string): s is View => s in views;

export function Panel() {
  const [api, setApi] = useState<Backend | null>(null);
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [data, setData] = useState<Data | null>(null);
  const [view, setView] = useState<View>(hasDb ? "estoque" : "produtos");
  const [note, setNote] = useState({ text: "", bad: false });
  const [failed, setFailed] = useState("");
  const asked = useRef(0);

  const start = useCallback(async () => {
    setFailed("");
    try {
      const b = hasDb ? (await import("./remote")).remote() : (await import("./local")).local;
      const who = await b.me();
      setApi(b);
      setMe(who);
    } catch (e) {
      setFailed(e instanceof Failure ? e.message : texts.network);
    }
  }, []);
  useEffect(() => void start(), [start]);

  const say = useCallback((text: string, bad = false) => setNote({ text, bad }), []);
  useEffect(() => {
    if (!note.text || note.bad) return;
    const t = setTimeout(() => setNote({ text: "", bad: false }), 5000);
    return () => clearTimeout(t);
  }, [note]);

  const refresh = useCallback(async () => {
    if (!api) return;
    asked.current = Date.now();
    setData(await api.load());
  }, [api]);
  const first = useCallback(() => {
    setFailed("");
    refresh().catch((e) => {
      setFailed(e instanceof Failure ? e.message : texts.network);
      if (e instanceof Failure && e.out) setMe(null);
    });
  }, [refresh]);
  useEffect(() => {
    if (me) first();
    else setData(null);
  }, [me, first]);

  // painel aberto o dia todo no balcão: ao voltar para a aba, traz o que os outros mudaram
  useEffect(() => {
    const back = () => {
      if (document.visibilityState === "visible" && me && Date.now() - asked.current > 20_000) refresh().catch(() => {});
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [me, refresh]);

  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1);
      if (isView(h)) setView(h);
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  const act = useCallback(
    async (job: () => Promise<unknown>, done?: string) => {
      try {
        await job();
        if (done) say(done);
        return true;
      } catch (e) {
        const f = e instanceof Failure ? e : new Failure(texts.other);
        say(f.message, true);
        if (f.out) setMe(null);
        else refresh().catch(() => {});
        return false;
      }
    },
    [refresh, say],
  );
  const patch = useCallback((skus: string[], change: Partial<VariantRow>) => {
    const swap = <P extends { variants: { sku: string }[] }>(p: P): P =>
      p.variants.some((v) => skus.includes(v.sku)) ? { ...p, variants: p.variants.map((v) => (skus.includes(v.sku) ? { ...v, ...change } : v)) } : p;
    setData((d) => d && { ...d, products: d.products.map(swap), stock: d.stock && { ...d.stock, products: d.stock.products.map(swap) } });
  }, []);

  const [title, Screen] = views[view];
  return (
    <div className="shop manage" data-look="acessorios">
      <div className="wash" data-look="acessorios" />
      <ShopHeader page="gerenciar" />
      <main>
        {failed ? (
          <div className="none">
            <p>{failed}</p>
            <button type="button" className="btn" onClick={api ? first : start}>
              Tentar de novo
            </button>
          </div>
        ) : me === null && api ? (
          <Login api={api} onIn={setMe} note={note.bad ? note.text : ""} />
        ) : !me || !api || !data ? (
          <p role="status">Abrindo a área da loja</p>
        ) : (
          <PanelContext value={{ api, me, data, act, say, refresh, patch, note }}>
            <div className="panel-who">
              {api.demo ? (
                <p>
                  <b>Demonstração.</b> O que você mudar aqui aparece no catálogo só neste navegador.
                </p>
              ) : (
                <>
                  <p>{me.email}</p>
                  <button type="button" className="text-btn" onClick={() => api.signOut().finally(() => setMe(null))}>
                    Sair
                  </button>
                </>
              )}
            </div>
            <nav className="tabs" aria-label="Área da loja">
              {(Object.keys(views) as View[]).map((v) => (
                <a key={v} href={`#${v}`} className="tab" aria-current={v === view ? "page" : undefined}>
                  {views[v][0]}
                </a>
              ))}
            </nav>
            <h1 className="title">{title}</h1>
            <Screen />
          </PanelContext>
        )}
      </main>
      {me && (
        <p className="toast" role={note.bad ? "alert" : "status"} data-bad={note.bad || undefined} data-on={!!note.text}>
          {note.text}
          {note.bad && (
            <button type="button" onClick={() => say("")}>
              Entendi
            </button>
          )}
        </p>
      )}
    </div>
  );
}
