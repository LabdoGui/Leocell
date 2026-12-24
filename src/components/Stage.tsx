"use client";
import dynamic from "next/dynamic";
import { useEffect, useLayoutEffect, useState } from "react";
import { createPortal } from "react-dom";
import { stage } from "@/lib/stage";
import { useDisplayFont } from "@/lib/useDisplayFont";
import { useExperience } from "./Experience";

const Scene = dynamic(() => import("@/three/Scene"), { ssr: false });

/** Uma única cena 3D para a página toda, para não carregar o aparelho duas vezes. `covered`: algo a esconde por inteiro. */
export function Stage({ covered = false }: { covered?: boolean }) {
  const { quality, stageOpen } = useExperience();
  return quality === "full" && stageOpen ? <Host covered={covered} /> : null;
}

function Host({ covered }: { covered: boolean }) {
  const { setQuality, markReady } = useExperience();
  const font = useDisplayFont();
  const [visible, setVisible] = useState(true);
  const [host] = useState(() => {
    const el = document.createElement("div");
    el.className = "stage";
    return el;
  });

  // o mesmo canvas muda de encaixe conforme a sala; a rolagem dele é a da própria seção
  useLayoutEffect(() => {
    stage.place = () => document.querySelector(`[data-slot="${stage.room}"]`)?.append(host);
    stage.place();
    return () => {
      stage.place = null;
      host.remove();
    };
  }, [host]);

  // fora da tela, a cena para de desenhar
  useEffect(() => {
    const seen = new Set<Element>();
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      setVisible(seen.size > 0);
    });
    document.querySelectorAll("[data-stage]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return createPortal(font && <Scene active={visible && !covered} onReady={markReady} onTooSlow={() => setQuality("lite")} />, host);
}
