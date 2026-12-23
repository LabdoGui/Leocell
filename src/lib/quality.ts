export type Quality = "full" | "lite";
const KEY = "leocell:versao";

export function readChoice(): Quality | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "full" || v === "lite" ? v : null;
  } catch {
    return null;
  }
}

export function saveChoice(q: Quality) {
  try {
    localStorage.setItem(KEY, q);
  } catch {}
}

/** Decide entre a cena 3D e a versão leve, feita de imagens da própria cena. */
export function detectQuality(): Quality {
  const forced = new URLSearchParams(location.search).get("versao");
  if (forced === "3d") return "full";
  if (forced === "leve") return "lite";
  const choice = readChoice();
  if (choice) return choice;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return "lite";
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData || (nav.deviceMemory && nav.deviceMemory <= 2)) return "lite";
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return "lite";
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return "lite";
  } catch {
    return "lite";
  }
  return "full";
}
