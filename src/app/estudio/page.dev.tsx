"use client";
import dynamic from "next/dynamic";
import { useState } from "react";

const Studio = dynamic(() => import("@/three/Studio"), { ssr: false });

/** Só em desenvolvimento: fotografa a cena para a versão leve e para a vitrine. */
export default function Page() {
  const [ready, setReady] = useState(false);
  return (
    <div data-shot={ready ? "ok" : "wait"} style={{ position: "fixed", inset: 0, background: "transparent" }}>
      <style>{"html,body{background:transparent!important}"}</style>
      <Studio onReady={() => setReady(true)} />
    </div>
  );
}
