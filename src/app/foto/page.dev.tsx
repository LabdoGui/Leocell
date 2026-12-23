"use client";
import dynamic from "next/dynamic";
import { useState } from "react";

const Photo = dynamic(() => import("@/three/Photo"), { ssr: false });

/** Só em desenvolvimento: fotografa a cena para a versão leve e para a vitrine. */
export default function Page() {
  const [ready, setReady] = useState(false);
  return (
    <div data-shot={ready ? "ok" : "wait"} style={{ position: "fixed", inset: 0, background: "transparent" }}>
      <style>{"html,body{background:transparent!important}"}</style>
      <Photo onReady={() => setReady(true)} />
    </div>
  );
}
