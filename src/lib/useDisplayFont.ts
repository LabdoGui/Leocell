"use client";
import { useEffect, useState } from "react";

/** As texturas das teclas e da tela são desenhadas em canvas: a fonte precisa chegar antes. */
export function useDisplayFont() {
  const [ready, set] = useState(false);
  useEffect(() => {
    let on = true;
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-outfit").trim();
    const load = Promise.all([200, 500, 600, 700].map((w) => document.fonts.load(`${w} 40px ${family}`))).catch(() => []);
    Promise.race([load, new Promise((r) => setTimeout(r, 3000))]).then(() => on && set(true));
    return () => void (on = false);
  }, []);
  return ready;
}
