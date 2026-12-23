"use client";
import gsap from "gsap";
import { useEffect, useRef } from "react";
import { finishes, models } from "@/lib/models";
import { stage } from "@/lib/stage";
import { useDrag } from "@/lib/useDrag";
import { FLIP, TURN, useStudio } from "@/lib/useStudio";
import { useExperience } from "./Experience";
import { WhatsAppButton } from "./WhatsAppButton";

/** Estúdio 360°: três formatos, quatro acabamentos, giro livre. */
export function Studio() {
  const { quality } = useExperience();
  const full = quality === "full";
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLInputElement>(null);
  const ruled = useRef(0);
  const { model, finish, closed, near, side, pickModel, pickFinish, turnTo, face, fold, zoom } = useStudio(full);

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

  const f = finishes[finish];
  const m = models[model];

  return (
    <section ref={section} id="estudio" className="studio" data-bar="" data-stage aria-label="Estúdio 360 graus">
      <div ref={pin} className="pin" style={quality === "lite" ? { background: `radial-gradient(90% 100% at 70% 50%, ${f.field.center}, ${f.field.edge})` } : undefined}>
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
                  <input type="radio" name="cor" aria-label={v.name} checked={i === finish} onChange={() => pickFinish(i)} />
                  <span style={{ background: v.swatch }} />
                </label>
              ))}
            </fieldset>
            <WhatsAppButton message={`Olá, LeoCell! Procuro um aparelho no formato ${m.name.toLowerCase()}, na cor ${f.name.toLowerCase()}.`} className="btn-green">Procurar um assim</WhatsAppButton>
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
