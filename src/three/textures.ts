import * as THREE from "three";
import { worlds } from "@/lib/worlds";

const PAD: [string, string][] = [
  ["1", ""],
  ["2", "ABC"],
  ["3", "DEF"],
  ["4", "GHI"],
  ["5", "JKL"],
  ["6", "MNO"],
  ["7", "PQRS"],
  ["8", "TUV"],
  ["9", "WXYZ"],
  ["*", ""],
  ["0", ""],
  ["#", ""],
];
export const padLetters = Object.fromEntries(PAD);

export function displayFont() {
  return getComputedStyle(document.documentElement).getPropertyValue("--font-outfit").trim() || "sans-serif";
}

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}

/** Impressão de uma tecla em branco sobre transparente; a cor vem do material. */
export function keyPrint(digit: string) {
  const [c, g] = canvas(512, 320);
  const font = displayFont();
  const letters = padLetters[digit] ?? "";
  g.fillStyle = "#fff";
  g.textBaseline = "middle";
  g.font = `600 ${letters ? 210 : 230}px ${font}`;
  const dw = g.measureText(digit).width;
  g.font = `500 74px ${font}`;
  g.letterSpacing = "6px";
  const lw = letters ? g.measureText(letters).width + 26 : 0;
  const x = (512 - dw - lw) / 2;
  g.fillText(letters, x + dw + 26, 196);
  g.letterSpacing = "0px";
  g.font = `600 ${letters ? 210 : 230}px ${font}`;
  g.fillText(digit, x, 168);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Tela do aparelho: um discador que vai completando 5-3-6. */
export function dialerScreen() {
  const W = 640;
  const H = 1376;
  const [c, g] = canvas(W, H);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const code = worlds.map((w) => w.digit);
  const draw = (count: number) => {
    const font = displayFont();
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#1a2a0e");
    sky.addColorStop(0.42, "#0a0d09");
    sky.addColorStop(1, "#060706");
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W / 2, 120, 10, W / 2, 120, 520);
    glow.addColorStop(0, "rgba(151,216,70,.55)");
    glow.addColorStop(1, "rgba(151,216,70,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, W, 700);

    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    code.forEach((d, i) => {
      const on = i < count;
      const x = W / 2 + (i - 1) * 138;
      g.fillStyle = on ? "#fff" : "rgba(255,255,255,.2)";
      g.font = `${on ? 600 : 200} 190px ${font}`;
      g.fillText(d, x, 372);
      g.font = `500 44px ${font}`;
      g.fillStyle = on ? "#97d846" : "rgba(255,255,255,.2)";
      g.fillText("LEO"[i], x, 440);
    });

    const cw = 172;
    const ch = 132;
    const gap = 18;
    const left = (W - cw * 3 - gap * 2) / 2;
    PAD.forEach(([d, l], i) => {
      const x = left + (i % 3) * (cw + gap);
      const y = 560 + Math.floor(i / 3) * (ch + gap);
      const lit = count > 0 && d === code[count - 1];
      const used = code.slice(0, count).includes(d);
      g.fillStyle = lit ? "#97d846" : used ? "#dff0c8" : "#f4f6f1";
      g.beginPath();
      g.roundRect(x, y, cw, ch, 44);
      g.fill();
      g.fillStyle = "#11130f";
      g.font = `600 66px ${font}`;
      g.fillText(d, x + cw / 2, y + (l ? 78 : 90));
      g.font = `500 24px ${font}`;
      g.fillText(l, x + cw / 2, y + 110);
    });
    g.fillStyle = "rgba(255,255,255,.55)";
    g.beginPath();
    g.roundRect(W / 2 - 105, H - 40, 210, 9, 5);
    g.fill();
    tex.needsUpdate = true;
  };
  return { tex, draw };
}
