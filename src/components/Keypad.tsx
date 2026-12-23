"use client";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { useCatalog } from "@/lib/store";
import { WhatsAppButton } from "./WhatsAppButton";

type Service = { name: string; text: string; ask: string; page?: [href: string, label: string] };

const services: Service[] = [
  {
    name: "Smartphones",
    text: "Filtre por marca, preço e armazenamento. Ou diga o que procura e a loja responde.",
    ask: "Quero ver os smartphones disponíveis.",
    page: ["/catalogo", "Ver aparelhos"],
  },
  {
    name: "Acessórios",
    text: "Capa, película, carregador, fone. Informe o modelo do seu aparelho para acertar o encaixe.",
    ask: "Procuro um acessório para o meu aparelho.",
    page: ["/catalogo#acessorios", "Ver acessórios"],
  },
  {
    name: "Comparar",
    text: "Em dúvida entre dois ou três aparelhos? Coloque lado a lado e veja o que muda.",
    ask: "Estou em dúvida entre dois aparelhos. Podem me ajudar a comparar?",
    page: ["/catalogo", "Escolher para comparar"],
  },
  {
    name: "Parcelar",
    text: "Abra a ficha de um aparelho e veja quanto fica por mês, com ou sem entrada.",
    ask: "Quero simular o parcelamento de um aparelho.",
    page: ["/catalogo", "Simular num aparelho"],
  },
  {
    name: "Avaliar usado",
    text: "Conte o modelo, o armazenamento e o estado do seu celular para começar a avaliação.",
    ask: "Quero avaliar meu celular usado.",
    page: ["/avaliar", "Avaliar agora"],
  },
  { name: "Garantia", text: "Tenha o comprovante em mãos e explique o que aconteceu com o aparelho.", ask: "Preciso de ajuda com a garantia do meu aparelho." },
  {
    name: "Estoque",
    text: "Antes de sair de casa, confirme se o aparelho que você quer está na loja.",
    ask: "Quero confirmar se um aparelho está em estoque.",
    page: ["/catalogo", "Ver estoque"],
  },
  { name: "Visitar a loja", text: "Veja o aparelho de perto, teste e tire dúvidas no balcão.", ask: "Quero visitar a loja." },
  { name: "Falar agora", text: "Uma pessoa da loja atende pelo WhatsApp.", ask: "Quero falar com um atendente." },
];

export function Keypad() {
  const root = useRef<HTMLElement>(null);
  const [on, setOn] = useState(4);
  const s = services[on];
  const { status, credit } = useCatalog();
  const terms = s.name === "Parcelar" && status === "live" ? `Até ${credit.max}x${credit.rate === 0 ? " sem juros" : ""}. ` : "";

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
            <p className="display-text">
              {terms}
              {s.text}
            </p>
          </div>
        </div>
        <div className="keypad-do">
          {s.page && (
            <a href={s.page[0]} className="btn btn-green">
              {s.page[1]}
            </a>
          )}
          <WhatsAppButton message={`Olá, LeoCell! ${s.ask}`} className={s.page ? "btn-quiet" : "btn-green"}>
            Perguntar no WhatsApp
          </WhatsAppButton>
        </div>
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
