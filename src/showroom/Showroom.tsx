"use client";
import gsap from "gsap";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExperienceProvider, useExperience } from "@/components/Experience";
import { Stage } from "@/components/Stage";
import { INSIDE_HOLDS, parts } from "@/lib/inside";
import { Kiosk } from "@/lib/kiosk";
import { finishes, models } from "@/lib/models";
import { stage } from "@/lib/stage";
import { hasDb, newVisit, reload, useCatalog } from "@/lib/store";
import { useDrag } from "@/lib/useDrag";
import { FLIP, useStudio } from "@/lib/useStudio";
import { HOLDS, seek, worlds } from "@/lib/worlds";
import { Catalog } from "@/shop/Catalog";
import { AppraisePanel, GoodsPanel, PhonesPanel, StorePanel } from "./panels";
import { chooseGoods, choosePhones, playlist, type Step } from "./playlist";
import { useAwake, useFull } from "./screen";

/** segundos sem toque até a apresentação seguir sozinha */
const WAIT = { touch: 40, pause: 120, browse: 90 };
/** aviso antes de fechar o que a pessoa estava vendo */
const WARN = 20;
/** os preços da tela acompanham o painel da loja */
const REFRESH = 5 * 60_000;
/** de tempos em tempos a página se renova, para receber a versão nova do site */
const RENEW = 6 * 3600_000;
const VEIL = 450;

const scenic = (s: Step) => s.kind === "mundo" || s.kind === "parte" || s.kind === "estudio";
const text = [
  "Smartphones e acessórios para escolher com calma, aqui na tela ou no balcão.",
  "Conte qual aparelho você tem hoje e como ele está. A loja responde com o valor.",
  "Segure, gire, compare. Peça o aparelho no balcão.",
];

export function Showroom() {
  return (
    <Kiosk value={true}>
      <ExperienceProvider>
        <Show />
      </ExperienceProvider>
    </Kiosk>
  );
}

function Show() {
  const { quality, intro, replayIntro } = useExperience();
  const { status, demo, credit, phones, accessories } = useCatalog();
  const live = status === "live";
  const full3d = quality === "full";
  const screen = useFull();
  useAwake();

  const [round, setRound] = useState(0);
  // sem o banco, só entram as cenas que não falam de preço
  const picked = useMemo(() => (live ? choosePhones(phones, round) : []), [live, phones, round]);
  const goods = useMemo(() => (live ? chooseGoods(accessories, round) : []), [live, accessories, round]);
  const steps = useMemo(() => playlist(picked, goods), [picked, goods]);

  /** `n` muda também quando a mesma parada recomeça */
  const [pos, setPos] = useState({ id: steps[0].id, key: 0, n: 0 });
  // a parada saiu da lista (produto esgotado): volta ao começo da tecla dela
  const step = steps.find((s) => s.id === pos.id) ?? steps.find((s) => s.key === pos.key)!;
  const [held, setHeld] = useState<"touch" | "pause" | null>(null);
  const [browse, setBrowse] = useState(false);
  const [left, setLeft] = useState(0);
  const [idle, setIdle] = useState(false);
  const [veil, setVeil] = useState(false);
  const [covered, setCovered] = useState(false);

  const scene = useRef<HTMLDivElement>(null);
  const dial = useRef<HTMLDivElement>(null);
  const studio = useStudio(full3d);
  useDrag(scene, full3d && scenic(step), step.kind === "estudio");

  /* ---------- a volta ---------- */
  const to = (s: Step) => setPos((p) => ({ id: s.id, key: s.key, n: p.n + 1 }));
  const go = (by: 1 | -1, byHand = false) => {
    const i = steps.indexOf(step) + by;
    if (byHand) setHeld("touch");
    if (steps[i]) return to(steps[i]);
    if (by < 0) return to(steps[steps.length - 1]);
    setRound(round + 1);
    // sozinha, cada volta reabre com o mascote
    if (!byHand) {
      stage.room = 0;
      stage.scroll = 0;
      replayIntro();
    }
    to(steps[0]);
  };
  const act = useRef({ go, studio });
  useEffect(() => {
    act.current = { go, studio };
  });

  // o relógio da parada; a borda da tecla mostra quanto falta do capítulo
  const clock = useRef<gsap.core.Tween>(null);
  const stopped = held !== null || browse;
  const chapter = steps.filter((s) => s.key === step.key);
  const total = chapter.reduce((n, s) => n + s.secs, 0);
  const before = chapter.slice(0, chapter.indexOf(step)).reduce((n, s) => n + s.secs, 0);
  useEffect(() => {
    if (intro) return;
    const c = { t: 0 };
    // o estúdio se apresenta sozinho: cor, dobra e formato
    const cues: [number, () => void][] =
      step.kind !== "estudio"
        ? []
        : [
            [3, () => act.current.studio.pickFinish(2)],
            [6.5, () => act.current.studio.pickModel(FLIP)],
            [9.5, () => act.current.studio.fold()],
            [11.5, () => act.current.studio.fold()],
            [13.5, () => act.current.studio.pickFinish(3)],
            [16.5, () => act.current.studio.pickModel(2)],
            [20, () => act.current.studio.pickFinish(1)],
          ];
    clock.current = gsap.to(c, {
      t: step.secs,
      duration: step.secs,
      ease: "none",
      onUpdate: () => {
        dial.current?.style.setProperty("--p", ((before + c.t) / total).toFixed(3));
        while (cues.length && c.t >= cues[0][0]) cues.shift()![1]();
      },
      onComplete: () => act.current.go(1),
    });
    return () => void clock.current?.kill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id, pos.n, intro]);
  useEffect(() => void clock.current?.paused(stopped), [stopped, step.id, pos.n, intro]);

  /* ---------- a cena ---------- */
  const last = useRef<Step>(step);
  useEffect(() => {
    const was = last.current;
    last.current = step;
    if (!scenic(step)) {
      // o painel cobre tudo: a cena para de desenhar até a próxima
      const t = setTimeout(() => setCovered(true), 1200);
      return () => clearTimeout(t);
    }
    setCovered(false);
    const world = step.kind === "mundo";
    const room = world ? 0 : 1;
    const at = world ? step.key : step.kind === "parte" ? step.i + 1 : INSIDE_HOLDS.length - 1;
    const holds = world ? HOLDS : INSIDE_HOLDS;
    const play = () => {
      const from = world ? "scroll" : "inside";
      if (stage.room !== room) {
        stage.room = room;
        stage[from] = seek(Math.max(0, at - 1), holds);
      }
      if (step.kind === "estudio") act.current.studio.pickModel(0);
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      gsap.to(stage, { [from]: seek(at, holds), duration: still ? 0.01 : 2.4, ease: "power2.inOut", overwrite: "auto" });
    };
    if (stage.room === room || !scenic(was)) return play();
    // duas cenas de salas diferentes: a troca acontece no escuro
    setVeil(true);
    const t = setTimeout(() => {
      play();
      setVeil(false);
    }, VEIL);
    return () => {
      clearTimeout(t);
      setVeil(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id, pos.n]);

  /* ---------- quem está na frente da tela ---------- */
  const touched = useRef(0);
  const back = useCallback(() => {
    setBrowse(false);
    setHeld(null);
    setLeft(0);
    newVisit();
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {}
  }, []);
  useEffect(() => {
    const here = () => {
      touched.current = performance.now();
      setIdle(false);
      setLeft(0);
    };
    here();
    const events = ["pointerdown", "pointermove", "keydown", "wheel", "input"] as const;
    events.forEach((e) => addEventListener(e, here, { capture: true, passive: true }));
    return () => events.forEach((e) => removeEventListener(e, here, { capture: true }));
  }, []);
  useEffect(() => {
    const t = setInterval(() => {
      const quiet = (performance.now() - touched.current) / 1000;
      setIdle(quiet > 5);
      const limit = browse ? WAIT.browse : held ? WAIT[held] : Infinity;
      if (quiet >= limit) back();
      else setLeft(browse && limit - quiet <= WARN ? Math.ceil(limit - quiet) : 0);
    }, 1000);
    return () => clearInterval(t);
  }, [browse, held, back]);

  const { can, full, toggle } = screen;
  // o navegador só abre a tela cheia a partir de um toque: o primeiro já serve
  const asked = useRef(false);
  useEffect(() => {
    if (!can || full) return;
    const first = (e: Event) => {
      if (asked.current || (e.target as HTMLElement).closest?.("[data-full]") || (e as KeyboardEvent).key === "Escape") return;
      asked.current = true;
      toggle();
    };
    addEventListener("click", first);
    addEventListener("keydown", first);
    return () => {
      removeEventListener("click", first);
      removeEventListener("keydown", first);
    };
  }, [can, full, toggle]);

  // controle remoto e teclado: setas passam, espaço pausa, 5-3-6 disca
  useEffect(() => {
    if (browse || intro) return;
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).matches("input")) return;
      const w = worlds.findIndex((w) => w.digit === e.key);
      if (w >= 0) to(steps.find((s) => s.key === w)!);
      else if (e.key === "ArrowRight") act.current.go(1, true);
      else if (e.key === "ArrowLeft") act.current.go(-1, true);
      else if (e.key === " " && !(e.target as HTMLElement).closest("button")) setHeld((h) => (h ? null : "pause"));
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [browse, intro, steps]);

  /* ---------- o dia inteiro ligada ---------- */
  useEffect(() => {
    if (!hasDb) return;
    const t = setInterval(() => void reload(), status === "offline" ? 30_000 : REFRESH);
    return () => clearInterval(t);
  }, [status]);
  useEffect(() => {
    // recarregar derrubaria a tela cheia aberta por toque; pelo atalho, ela continua
    if (!round || performance.now() < RENEW || document.fullscreenElement) return;
    fetch(location.pathname, { method: "HEAD", cache: "no-store" }).then(
      (r) => r.ok && location.reload(),
      () => {},
    );
  }, [round]);

  const see = (slug = "") => {
    try {
      history.replaceState(null, "", slug ? `#${slug}` : location.pathname + location.search);
    } catch {}
    setBrowse(true);
  };

  /* ---------- deslizar o dedo: nos painéis e, sem 3D, também nas cenas ---------- */
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const panels = {
    onPointerDown: (e: React.PointerEvent) => void ((swipe.current = { x: e.clientX, y: e.clientY }), (swiped.current = false)),
    onPointerUp: (e: React.PointerEvent) => {
      const s = swipe.current;
      swipe.current = null;
      if (!s || Math.abs(e.clientX - s.x) < 60 || Math.abs(e.clientX - s.x) < Math.abs(e.clientY - s.y) * 1.4) return;
      swiped.current = true;
      go(e.clientX < s.x ? 1 : -1, true);
    },
    // o dedo que deslizou não abre a ficha
    onClickCapture: (e: React.MouseEvent) => swiped.current && (e.stopPropagation(), e.preventDefault(), (swiped.current = false)),
  };

  const shelf = picked.map((s) => phones.find((p) => p.slug === s)!);
  const [shown, setShown] = useState("");
  if (step.kind === "aparelho" && shown !== step.slug) setShown(step.slug);
  const [part, setPart] = useState(0);
  if (step.kind === "parte" && part !== step.i) setPart(step.i);
  const inStudio = step.kind === "estudio";
  const m = models[studio.model];
  const back3d = finishes[studio.finish].field;

  return (
    <div className="sr" data-idle={(idle && !browse) || undefined}>
      <main className="sr-show" inert={browse}>
        <h1 className="sr-only">Showroom LeoCell Telecom</h1>
        <div
          ref={scene}
          className="sr-scene"
          data-slot="0"
          data-stage
          onPointerDown={(e) => {
            setHeld((h) => h ?? "touch");
            if (!full3d) panels.onPointerDown(e);
          }}
          onPointerUp={full3d ? undefined : panels.onPointerUp}
          style={!full3d && inStudio ? { background: `radial-gradient(90% 100% at 70% 50%, ${back3d.center}, ${back3d.edge})` } : undefined}
        >
          {quality === "lite" && (
            <>
              {worlds.map((w, i) => (
                <Still key={w.digit} name={`mundo-${i}`} on={step.kind === "mundo" && step.key === i} />
              ))}
              {parts.map((p, i) => (
                <Still key={p.name} name={`dentro-${i + 1}`} on={step.kind === "parte" && step.i === i} />
              ))}
              {inStudio && <img className="sr-still" src={`/stills/estudio-${m.slug}-${studio.finish}-${studio.closed ? "fechado" : studio.side}.webp`} alt="" />}
            </>
          )}
        </div>
        <Stage covered={covered} />
        {full3d && step.kind === "parte" && (
          <div key={step.id} ref={(el) => void (stage.tag = el)} className="tag sr-tag" data-on aria-hidden>
            <span>{parts[step.i].name}</span>
          </div>
        )}

        {worlds.map((w, i) => (
          <Words key={w.digit} on={step.kind === "mundo" && step.key === i} title={w.title} tight={i === 2}>
            <p>{text[i]}</p>
          </Words>
        ))}
        <Words key={`parte-${part}`} on={step.kind === "parte"} title={["Confira", `${parts[part].the}.`]}>
          <p>{parts[part].tip}</p>
          <p className="sr-fine">Aparelho e peças ilustrativos.</p>
        </Words>
        <Words on={inStudio} title={["Gire.", "Troque a cor."]}>
          <div className="studio sr-studio" onPointerDown={() => setHeld((h) => h ?? "touch")}>
            <fieldset className="shapes">
              <legend>Formato</legend>
              {models.map((v, i) => (
                <label key={v.slug}>
                  <input type="radio" name="formato" checked={i === studio.model} onChange={() => (setHeld("touch"), studio.pickModel(i))} />
                  <span>{v.name}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="colors">
              <legend>
                Cor <b>{finishes[studio.finish].name}</b>
              </legend>
              {finishes.map((v, i) => (
                <label key={v.name} title={v.name}>
                  <input type="radio" name="cor" aria-label={v.name} checked={i === studio.finish} onChange={() => (setHeld("touch"), studio.pickFinish(i))} />
                  <span style={{ background: v.swatch }} />
                </label>
              ))}
            </fieldset>
            <p className="sr-fine">Aparelho ilustrativo.</p>
          </div>
        </Words>

        <div {...panels}>
          <PhonesPanel on={step.kind === "aparelho"} phones={shelf} slug={shown} credit={credit} demo={demo} onOpen={see} />
          <AppraisePanel on={step.kind === "avaliar"} />
          <GoodsPanel on={step.kind === "acessorios"} goods={goods.map((s) => accessories.find((a) => a.slug === s)!)} demo={demo} onOpen={see} />
          <StorePanel on={step.kind === "loja"} />
        </div>
        <div className="sr-veil" data-on={veil} />

        <div className="sr-bar">
          <nav ref={dial} className="dial sr-dial" aria-label="Disque LEO">
            {worlds.map((w, i) => (
              <button
                key={w.digit}
                type="button"
                onClick={() => to(steps.find((s) => s.key === i)!)}
                aria-current={i === step.key || undefined}
                aria-label={`Tecla ${w.digit}: ${w.name}`}
              >
                <b>{w.digit}</b>
                <span aria-hidden>
                  {w.letters.split("").map((l, j) => (
                    <i key={l} data-hit={j === w.hit}>
                      {l}
                    </i>
                  ))}
                </span>
              </button>
            ))}
          </nav>
          <div className="sr-do">
            {can && !full && (
              <button type="button" className="btn" data-full onClick={toggle}>
                Tela cheia
              </button>
            )}
            <button type="button" className="btn" onClick={() => setHeld(held ? null : "pause")}>
              {held ? "Continuar" : "Pausar"}
            </button>
            <button type="button" className="btn btn-green" onClick={() => see()}>
              Ver tudo
            </button>
          </div>
        </div>
      </main>

      {browse && (
        <div className="sr-browse">
          <button type="button" className="btn sr-back" onClick={back}>
            Voltar à vitrine
          </button>
          <Catalog />
        </div>
      )}
      <Leaving secs={left} />
    </div>
  );
}

const Still = ({ name, on }: { name: string; on: boolean }) => (
  <picture className="still" data-on={on}>
    <source media="(max-aspect-ratio: 17/20)" srcSet={`/stills/${name}-alto.webp`} />
    <img src={`/stills/${name}-largo.webp`} alt="" />
  </picture>
);

function Words({ on, title, tight, children }: { on: boolean; title: string[]; tight?: boolean; children: React.ReactNode }) {
  return (
    <div className="slide sr-words" data-pos={on ? "on" : "before"} data-tight={tight || undefined} inert={!on}>
      <h2>
        {title.map((l) => (
          <span key={l} className="line">
            <span>{l}</span>
          </span>
        ))}
      </h2>
      <div className="slide-foot">{children}</div>
    </div>
  );
}

/** Aviso de que a tela vai voltar à vitrine. Usa a camada do topo para aparecer também sobre a ficha aberta. */
function Leaving({ secs }: { secs: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const on = secs > 0;
  useEffect(() => {
    const el = ref.current!;
    if (on) el.showPopover?.();
    else if (el.matches(":popover-open")) el.hidePopover();
  }, [on]);
  return (
    <div ref={ref} popover="manual" className="sr-leaving" role="status">
      {on && (
        <>
          <b>Ainda está aí?</b> Toque na tela para continuar. A vitrine volta em {secs} s.
        </>
      )}
    </div>
  );
}
