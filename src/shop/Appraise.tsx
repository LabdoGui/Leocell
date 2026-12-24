"use client";
import { useState } from "react";
import { brands, storage } from "@/lib/catalog";
import { useCatalog } from "@/lib/store";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { Device, drawn } from "./Device";
import { ShopFooter } from "./ShopFooter";
import { ShopHeader } from "./ShopHeader";

const screens = ["Perfeita", "Com riscos", "Trincada", "Não acende"] as const;
const damage = { Perfeita: undefined, "Com riscos": "scratch", Trincada: "crack", "Não acende": "dead" } as const;
const batteries = ["Dura o dia todo", "Descarrega rápido", "Já foi trocada", "Não sei"];
const faults = ["Câmera", "Som ou microfone", "Botões", "Digital ou rosto", "Já molhou", "Já foi aberto"];
const extras = ["Caixa", "Carregador", "Nota fiscal"];
const other = "Outro modelo";

export function Appraise() {
  const { phones } = useCatalog();
  const [brand, setBrand] = useState("Apple");
  const [model, setModel] = useState("");
  const [typed, setTyped] = useState("");
  const [gb, setGb] = useState("");
  const [screen, setScreen] = useState<(typeof screens)[number]>("Perfeita");
  const [battery, setBattery] = useState("");
  const [bad, setBad] = useState<string[]>([]);
  const [box, setBox] = useState<string[]>([]);
  const [goal, setGoal] = useState("Vender");
  const [want, setWant] = useState("");

  const known = phones.filter((p) => p.brand === brand);
  const free = !known.length || model === other;
  const name = free ? typed.trim() : model;
  const p = phones.find((p) => p.name === model);
  // só as capacidades que o modelo teve; sem ficha, a lista comum
  const sizes = p?.capacities.length ? [...new Set([...p.capacities, ...p.variants.map((v) => v.gb)])].sort((a, b) => a - b) : [64, 128, 256, 512, 1024];
  const flip = (l: string[], v: string) => (l.includes(v) ? l.filter((x) => x !== v) : [...l, v]);

  const message = [
    "Olá, LeoCell! Quero avaliar meu celular usado.",
    `Aparelho: ${brand === "Outra" ? "" : `${brand} `}${name}${gb ? `, ${gb}` : ""}`,
    `Tela: ${screen.toLowerCase()}`,
    battery && `Bateria: ${battery.toLowerCase()}`,
    `Problemas: ${bad.length ? bad.join(", ").toLowerCase() : "nenhum"}`,
    `Acompanha: ${box.length ? box.join(", ").toLowerCase() : "só o aparelho"}`,
    goal === "Vender" ? "Quero vender." : `Quero dar de entrada${want ? ` no ${want}` : " em outro aparelho"}.`,
  ]
    .filter(Boolean)
    .join("\n");

  const radios = (legend: string, list: readonly string[], value: string, set: (v: never) => void) => (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips">
        {list.map((x) => (
          <label key={x} className="chip">
            <input type="radio" name={legend} checked={value === x} onChange={() => set(x as never)} />
            <span>{x}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
  const checks = (legend: string, list: string[], value: string[], set: (v: string[]) => void) => (
    <fieldset>
      <legend>{legend}</legend>
      <div className="chips">
        {list.map((x) => (
          <label key={x} className="chip">
            <input type="checkbox" checked={value.includes(x)} onChange={() => set(flip(value, x))} />
            <span>{x}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <div className="shop" data-look="samsung">
      <div className="wash" data-look="samsung" />
      <ShopHeader page="avaliar" />
      <main className="appraise">
        <div className="appraise-side">
          <h1 className="title">
            <span>Entregue</span> <span>o usado.</span>
          </h1>
          <div className="appraise-stage">
            <Device {...(p ? drawn(p) : { glyph: "?", sub: name.slice(0, 14), tier: "base", inches: 6.4 })} damage={damage[screen]} />
          </div>
        </div>
        <form className="appraise-form" onSubmit={(e) => e.preventDefault()}>
          {radios("Marca", [...brands, "Outra"], brand, ((v: string) => (setBrand(v), setModel(""), setTyped(""))) as never)}
          {known.length > 0 && (
            <label className="field">
              Modelo
              <select value={model} onChange={(e) => (setModel(e.target.value), setGb(""))}>
                <option value="">Escolha o modelo</option>
                {known.map((p) => (
                  <option key={p.slug}>{p.name}</option>
                ))}
                <option>{other}</option>
              </select>
            </label>
          )}
          {free && (
            <label className="field">
              Qual aparelho?
              <input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={60} placeholder="Ex.: Galaxy S21" autoComplete="off" />
            </label>
          )}
          {radios("Armazenamento", [...sizes.map(storage), "Não sei"], gb, setGb as never)}
          {radios("Como está a tela?", screens, screen, setScreen as never)}
          {radios("E a bateria?", batteries, battery, setBattery as never)}
          {checks("Marque o que não funciona ou já aconteceu", faults, bad, setBad)}
          {checks("O que vai junto?", extras, box, setBox)}
          {radios("O que você quer fazer?", ["Vender", "Dar de entrada"], goal, setGoal as never)}
          {goal !== "Vender" && (
            <label className="field">
              Em qual aparelho?
              <select value={want} onChange={(e) => setWant(e.target.value)}>
                <option value="">Ainda não sei</option>
                {phones.map((p) => (
                  <option key={p.slug}>{p.name}</option>
                ))}
              </select>
            </label>
          )}
          <div className="appraise-send">
            {name ? (
              <WhatsAppButton message={message} className="btn-green">
                Enviar para avaliação
              </WhatsAppButton>
            ) : (
              <p className="need">Informe o modelo para enviar.</p>
            )}
            <p className="fine-note">
              Abre o WhatsApp com tudo escrito. Mande junto uma foto da frente e uma do verso: a loja responde com o valor. Antes de entregar o aparelho, salve seus arquivos e saia
              da sua conta Apple ou Google.
            </p>
          </div>
        </form>
      </main>
      <ShopFooter />
    </div>
  );
}
