import * as THREE from "three";
import { mascotColors } from "@/brand/Logo";
import { LOGO_VIEWBOX, logoPaths } from "@/brand/logo-paths";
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

const finish = (c: HTMLCanvasElement, srgb = true) => {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

const mascotFill = Object.keys(mascotColors) as (keyof typeof mascotColors)[];
const paintMascot = (g: CanvasRenderingContext2D) =>
  mascotFill.forEach((m) => {
    g.fillStyle = mascotColors[m];
    g.fill(new Path2D(logoPaths[m]), "evenodd");
  });
function mascot(g: CanvasRenderingContext2D, x: number, y: number, height: number) {
  const k = height / 288;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  g.translate(-284, -4);
  paintMascot(g);
  g.restore();
}

/** Tela do dobrável: 5-3-6 em letras enormes, cortadas pela dobra. */
export function flipScreen() {
  const [c, g] = canvas(640, 1420);
  const font = displayFont();
  g.fillStyle = "#97d846";
  g.fillRect(0, 0, 640, 1420);
  g.fillStyle = "#11130f";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  g.font = `800 640px ${font}`;
  ["5", "3", "6"].forEach((d, i) => g.fillText(d, 320 + (i - 1) * 26, 500 + i * 432));
  g.fillStyle = "#97d846";
  g.beginPath();
  g.roundRect(215, 1380, 210, 9, 5);
  g.fill();
  return finish(c);
}

/** Tela do compacto: o mascote sai correndo do quadro. */
export function compactScreen() {
  const [c, g] = canvas(640, 1260);
  const font = displayFont();
  const sky = g.createLinearGradient(0, 0, 640, 1260);
  sky.addColorStop(0, "#20251f");
  sky.addColorStop(1, "#070907");
  g.fillStyle = sky;
  g.fillRect(0, 0, 640, 1260);
  const glow = g.createRadialGradient(330, 860, 20, 330, 860, 560);
  glow.addColorStop(0, "#9be04a");
  glow.addColorStop(0.45, "rgba(90,150,30,.75)");
  glow.addColorStop(1, "rgba(60,110,18,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, 640, 1260);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.font = `600 210px ${font}`;
  g.fillText("5:36", 320, 370);
  mascot(g, 86, 470, 800);
  g.fillStyle = "rgba(255,255,255,.8)";
  g.beginPath();
  g.roundRect(215, 1218, 210, 9, 5);
  g.fill();
  return finish(c);
}

/** Tela externa do dobrável fechado. */
export function coverScreen() {
  const [c, g] = canvas(640, 560);
  const font = displayFont();
  g.fillStyle = "#050605";
  g.fillRect(0, 0, 640, 560);
  g.fillStyle = "#97d846";
  g.textBaseline = "alphabetic";
  g.font = `600 214px ${font}`;
  g.fillText("5:36", 44, 500);
  return finish(c);
}

/** Placa: trilhas, ilhas e furos sobre verniz quase preto. */
export function boardPrint(seed = 5) {
  const [c, g] = canvas(1024, 512);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  g.fillStyle = "#0c130c";
  g.fillRect(0, 0, 1024, 512);
  g.lineCap = "round";
  for (let i = 0; i < 90; i++) {
    let x = rnd() * 1024;
    let y = rnd() * 512;
    g.strokeStyle = rnd() > 0.75 ? "#5f9d26" : "#26401a";
    g.lineWidth = 1.5 + rnd() * 2.5;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 4; j++) {
      const l = 20 + rnd() * 90;
      const d = Math.floor(rnd() * 8) * (Math.PI / 4);
      g.lineTo((x += Math.cos(d) * l), (y += Math.sin(d) * l));
    }
    g.stroke();
    g.fillStyle = "#c9a75a";
    g.beginPath();
    g.arc(x, y, 3 + rnd() * 3, 0, 7);
    g.fill();
  }
  g.fillStyle = "#c9a75a";
  for (let i = 0; i < 26; i++) g.fillRect(40 + i * 14, 486, 8, 18);
  for (let i = 0; i < 18; i++) g.fillRect(700 + i * 14, 8, 8, 18);
  return finish(c);
}

/** Face usinada da estrutura, em tons de cinza que multiplicam o metal. */
export function platePrint() {
  const [c, g] = canvas(512, 1024);
  g.fillStyle = "#b9beb9";
  g.fillRect(0, 0, 512, 1024);
  const pocket = (x: number, y: number, w: number, h: number, r: number) => {
    g.fillStyle = "#6e746f";
    g.strokeStyle = "#e9ede8";
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
    g.stroke();
  };
  pocket(44, 60, 424, 150, 60);
  pocket(44, 236, 424, 190, 26);
  pocket(44, 452, 424, 410, 26);
  pocket(44, 886, 180, 84, 22);
  pocket(248, 886, 220, 84, 22);
  g.fillStyle = "#3b403c";
  [30, 482].forEach((x) =>
    [40, 224, 440, 874, 988].forEach((y) => {
      g.beginPath();
      g.arc(x, y, 9, 0, 7);
      g.fill();
    }),
  );
  g.strokeStyle = "#8d938e";
  g.lineWidth = 2;
  for (let i = 0; i < 13; i++) {
    g.beginPath();
    g.moveTo(60 + i * 32, 470);
    g.lineTo(60 + i * 32, 844);
    g.stroke();
  }
  return finish(c);
}

/** Rótulo da bateria. Sem capacidade: a peça é ilustrativa. */
export function batteryPrint() {
  const [c, g] = canvas(1024, 1120);
  const font = displayFont();
  g.fillStyle = "#f3f5f1";
  g.fillRect(0, 0, 1024, 1120);
  g.fillStyle = "#121412";
  g.fillRect(0, 0, 1024, 120);
  g.fillStyle = "#97d846";
  g.fillRect(0, 120, 1024, 26);
  g.save();
  g.translate(110, 330);
  const k = 804 / LOGO_VIEWBOX.w;
  g.scale(k, k);
  g.fillStyle = "#11130f";
  [logoPaths.leo, logoPaths.cell, logoPaths.telecom].forEach((d) => g.fill(new Path2D(d), "evenodd"));
  paintMascot(g);
  g.restore();
  g.fillStyle = "#11130f";
  g.font = `500 54px ${font}`;
  g.fillText("Bateria", 110, 960);
  g.font = `250 54px ${font}`;
  g.fillText("peça ilustrativa", 110, 1026);
  return finish(c);
}
