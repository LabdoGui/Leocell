"use client";
import gsap from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";
import { finishes, models } from "@/lib/models";
import { stage, touch } from "@/lib/stage";
import { scrollToY, useDrag } from "@/lib/useDrag";
import { useExperience } from "./Experience";
import { WhatsAppButton } from "./WhatsAppButton";

const TURN = Math.PI * 2;
/** pose do estúdio: o aparelho parte levemente virado (ver choreography.ts) */
const POSE = -0.5;
const FLIP = 1;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Outras partes da página pedem um formato por aqui. */
export const showModel = (i: number) => dispatchEvent(new CustomEvent("leocell:formato", { detail: i }));

/** Estúdio 360°: três formatos, quatro acabamentos, giro livre. */
export function Studio() {
  const { quality, stageTone, setStageTone } = useExperience();
  const full = quality === "full";
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLInputElement>(null);
  const ruled = useRef(0);
  const [model, setModel] = useState(0);
  /** cada formato guarda a cor em que foi deixado, e com ela o ambiente */
  const [picks, setPicks] = useState(models.map((m) => m.finish));
  const [closed, setClosed] = useState(false);
  const [near, setNear] = useState(false);
  const [side, setSide] = useState<"frente" | "verso">("frente");
  const finish = picks[model];

  const wanted = useRef(0);
  const tint = useRef<gsap.core.Tween>(null);
  /** Troca o acabamento. Um clique durante a troca a apressa e entra na fila. */
  const paint = useCallback(
    (i: number) => {
      wanted.current = i;
      if (tint.current?.isActive()) return void tint.current.timeScale(3.5);
      if (stage.finish === i) return;
      stage.finishFrom = stage.finish;
      stage.finish = i;
      stage.tint = 0;
      gsap.delayedCall(still() ? 0 : 0.32, () => stage.room && setStageTone(finishes[stage.finish].tone));
      tint.current = gsap.to(stage, {
        tint: 1,
        duration: still() ? 0.01 : 1.4,
        ease: "power1.inOut",
        onComplete: () => {
          stage.finishFrom = stage.finish;
          tint.current = null;
          if (wanted.current !== stage.finish) paint(wanted.current);
        },
      });
    },
    [setStageTone],
  );

  const swap = useRef<gsap.core.Timeline>(null);
  const pickModel = useCallback(
    (i: number) => {
      touch();
      setModel(i);
      setClosed(false);
      setNear(false);
      setSide("frente");
      gsap.to(stage, { zoom: 0, duration: 0.6, ease: "power2.out", overwrite: "auto" });
      if (stage.model === i && !swap.current?.isActive()) return;
      swap.current?.kill();
      // dá ao menos uma volta e troca o aparelho no instante em que ele está de perfil
      const end = (Math.floor(stage.yaw / TURN) + 2) * TURN;
      const half = (stage.yaw + end) / 2 + POSE - Math.PI / 2;
      const edge = Math.round(half / Math.PI) * Math.PI + Math.PI / 2 - POSE;
      const k = still() ? 0.01 : 1;
      stage.spin = 0;
      swap.current = gsap
        .timeline()
        .to(stage, { yaw: edge, pitch: 0, duration: 0.5 * k, ease: "power2.in" }, 0)
        .fromTo(stage, { burst: 0 }, { burst: 1, duration: 1.5 * k, ease: "none" }, 0.1 * k)
        .call(
          () => {
            stage.model = i;
            stage.fold = i === FLIP ? 1 : 0;
          },
          undefined,
          0.5 * k,
        )
        .to(stage, { yaw: end, duration: 1.1 * k, ease: "power3.out" }, 0.5 * k)
        .to(stage, { fold: 0, duration: 1.2 * k, ease: "power2.inOut" }, 0.85 * k);
    },
    [],
  );

  // a cor escolhida para o formato à mostra manda no ambiente
  useEffect(() => paint(finish), [finish, paint]);

  useEffect(() => {
    const go = (e: Event) => {
      pickModel((e as CustomEvent<number>).detail);
      scrollToY(section.current!.offsetTop + 2);
    };
    addEventListener("leocell:formato", go);
    return () => removeEventListener("leocell:formato", go);
  }, [pickModel]);

  useDrag(pin, full, true);

  // a régua acompanha o giro, menos enquanto a pessoa a está usando
  useEffect(() => {
    if (!full) return;
    const sync = () => {
      const el = ruler.current;
      if (el && performance.now() - ruled.current > 700) el.value = String((((stage.yaw / TURN) % 1) + 1) % 1 * 360);
    };
    gsap.ticker.add(sync);
    return () => gsap.ticker.remove(sync);
  }, [full]);

  const turnTo = (deg: number, duration: number) => {
    touch();
    stage.spin = 0;
    // pelo caminho mais curto
    const d = gsap.utils.wrap(-Math.PI, Math.PI, (deg / 360) * TURN - stage.yaw);
    gsap.to(stage, { yaw: stage.yaw + d, pitch: 0, duration: still() ? 0.01 : duration, ease: "power3.out", overwrite: "auto" });
  };
  const face = (to: "frente" | "verso") => {
    setSide(to);
    if (closed && !full) setClosed(false);
    turnTo(to === "frente" ? 0 : 180, 1.1);
  };
  const fold = () => {
    touch();
    setClosed(!closed);
    gsap.to(stage, { fold: closed ? 0 : 1, duration: still() ? 0.01 : 1.2, ease: "power2.inOut", overwrite: "auto" });
  };
  const zoom = () => {
    touch();
    setNear(!near);
    gsap.to(stage, { zoom: near ? 0 : 1, duration: still() ? 0.01 : 1.1, ease: "power3.inOut", overwrite: "auto" });
  };

  const f = finishes[finish];
  const m = models[model];

  return (
    <section ref={section} id="estudio" className="studio" data-tone="stage" data-stage aria-label="Estúdio 360 graus">
      <div ref={pin} className="pin" data-on={full ? stageTone : f.tone} style={quality === "lite" ? { background: `radial-gradient(90% 100% at 70% 50%, ${f.field.center}, ${f.field.edge})` } : undefined}>
        {quality === "lite" && (
          <div className="studio-still">
            <img src={`/stills/estudio-${m.slug}-${finish}-${closed ? "fechado" : side}.webp`} width={760} height={1000} alt={`Aparelho ilustrativo ${m.name.toLowerCase()}, cor ${f.name.toLowerCase()}, ${closed ? "fechado" : side}`} loading="lazy" />
          </div>
        )}
        <div className="pin-safe">
          <div className="studio-panel">
            <h2 className="title">
              <span>{full ? "Gire." : "Escolha."}</span> <span>Troque a cor.</span>
            </h2>
            <fieldset className="shapes">
              <legend>Formato</legend>
              {models.map((v, i) => (
                <label key={v.slug}>
                  <input type="radio" name="formato" checked={i === model} onChange={() => pickModel(i)} />
                  <span>{v.name}</span>
                </label>
              ))}
            </fieldset>
            <fieldset className="colors">
              <legend>
                Cor <b>{f.name}</b>
              </legend>
              {finishes.map((v, i) => (
                <label key={v.name} title={v.name}>
                  <input type="radio" name="cor" aria-label={v.name} checked={i === finish} onChange={() => (touch(), setPicks(picks.map((p, j) => (j === model ? i : p))))} />
                  <span style={{ background: v.swatch }} />
                </label>
              ))}
            </fieldset>
            <WhatsAppButton message={`Olá, LeoCell! Procuro um aparelho no formato ${m.name.toLowerCase()}, na cor ${f.name.toLowerCase()}.`}>Procurar um assim</WhatsAppButton>
          </div>

          <div className="turntable">
            {full && (
              <input
                ref={ruler}
                type="range"
                min={0}
                max={360}
                step={5}
                defaultValue={0}
                aria-label="Girar o aparelho, em graus"
                onChange={(e) => {
                  ruled.current = performance.now();
                  turnTo(Number(e.target.value), 0.5);
                }}
              />
            )}
            <div className="views">
              <button type="button" onClick={() => face("frente")}>
                Frente
              </button>
              <button type="button" onClick={() => face("verso")}>
                Verso
              </button>
              {full && (
                <button type="button" onClick={zoom}>
                  {near ? "Afastar" : "Aproximar"}
                </button>
              )}
              {model === FLIP && (
                <button type="button" onClick={fold}>
                  {closed ? "Abrir" : "Dobrar"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
