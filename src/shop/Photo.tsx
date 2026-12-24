"use client";
import { useState } from "react";
import { photoUrl } from "@/lib/site";

/** foto da mercadoria; enquanto não há foto, ou se ela não abrir, fica o desenho */
export function Photo({ path, alt, children, eager }: { path?: string; alt: string; children: React.ReactNode; eager?: boolean }) {
  const [broken, setBroken] = useState("");
  if (!path || broken === path) return children;
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="photo" src={photoUrl(path)} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBroken(path)} />;
}

/** palco da ficha: a foto escolhida em cima e as outras embaixo */
export function Photos({ paths, alt, children }: { paths: string[]; alt: string; children: React.ReactNode }) {
  const [picked, setPicked] = useState("");
  const now = paths.includes(picked) ? picked : paths[0];
  return (
    <>
      <Photo path={now} alt={alt} eager>
        {children}
      </Photo>
      {paths.length > 1 && (
        <div className="thumbs">
          {paths.map((p, i) => (
            <button key={p} type="button" aria-label={`Foto ${i + 1} de ${paths.length}`} aria-pressed={p === now} onClick={() => setPicked(p)}>
              <Photo path={p} alt="">
                <span />
              </Photo>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
