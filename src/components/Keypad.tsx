"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { WhatsAppButton } from "./WhatsAppButton";

const services = [
  { name: "Smartphones", text: "Diga a marca, o armazenamento e quanto pretende gastar. A loja responde com o que tem.", ask: "Quero ver os smartphones disponíveis." },
  { name: "Acessórios", text: "Capa, película, carregador, fone. Informe o modelo do seu aparelho para acertar o encaixe.", ask: "Procuro um acessório para o meu aparelho." },
  { name: "Comparar", text: "Em dúvida entre dois aparelhos? Mande os dois nomes e veja as diferenças que importam.", ask: "Estou em dúvida entre dois aparelhos. Podem me ajudar a comparar?" },
  { name: "Parcelar", text: "Peça uma simulação com a entrada e o número de parcelas que cabem no seu mês.", ask: "Quero simular o parcelamento de um aparelho." },
  { name: "Avaliar usado", text: "Conte o modelo, o armazenamento e o estado do seu celular para começar a avaliação.", ask: "Quero avaliar meu celular usado." },
  { name: "Garantia", text: "Tenha o comprovante em mãos e explique o que aconteceu com o aparelho.", ask: "Preciso de ajuda com a garantia do meu aparelho." },
  { name: "Estoque", text: "Antes de sair de casa, confirme se o aparelho que você quer está na loja.", ask: "Quero confirmar se um aparelho está em estoque." },
  { name: "Visitar a loja", text: "Veja o aparelho de perto, teste e tire dúvidas no balcão.", ask: "Quero visitar a loja." },
  { name: "Falar agora", text: "Uma pessoa da loja atende pelo WhatsApp.", ask: "Quero falar com um atendente." },
];

export function Keypad() {
  const root = useRef<HTMLElement>(null);
  const [on, setOn] = useState(4);
  const s = services[on];

  // com a seção na tela, as teclas 1 a 9 do teclado físico também discam
  useEffect(() => {
    let seen = false;
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.4 });
    io.observe(root.current!);
    const key = (e: KeyboardEvent) => {
      if (!seen || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^[1-9]$/.test(e.key)) setOn(Number(e.key) - 1);
    };
    addEventListener("keydown", key);
    return () => {
      io.disconnect();
      removeEventListener("keydown", key);
    };
  }, []);

  useGSAP(
    () => {
      gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".key", {
          y: 90,
          rotationX: -55,
          opacity: 0,
          duration: 0.9,
          ease: "back.out(1.5)",
          stagger: { each: 0.05, from: "center", grid: [3, 3] },
          clearProps: "transform,opacity",
          scrollTrigger: { trigger: ".pad", start: "top 82%" },
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="teclado" className="keypad" data-tone="paper" data-bar="#0c0f0b">
      <div className="keypad-side">
        <h2 className="title">
          <span>Disque o que</span> <span>você precisa.</span>
        </h2>
        <div className="display" aria-live="polite">
          <div key={on} className="display-in">
            <p className="display-name">{s.name}</p>
            <p className="display-text">{s.text}</p>
          </div>
        </div>
        <WhatsAppButton message={`Olá, LeoCell! ${s.ask}`} className="btn-green">
          Perguntar no WhatsApp
        </WhatsAppButton>
      </div>
      <div className="pad" role="group" aria-label="Serviços da loja">
        {services.map((v, i) => (
          <button key={v.name} type="button" className="key" aria-pressed={i === on} onClick={() => setOn(i)}>
            <b aria-hidden>{i + 1}</b>
            <span>{v.name}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
