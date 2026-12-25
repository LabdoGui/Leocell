"use client";
import { useState } from "react";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { money } from "@/lib/catalog";
import { BONUS, plans, support, total } from "@/lib/plans";
import { ShopFooter } from "./ShopFooter";
import { ShopHeader } from "./ShopHeader";
import { Sim } from "./Sim";

const numbers = ["Trazer o meu", "Quero um novo"] as const;

export function Plans() {
  const [number, setNumber] = useState<(typeof numbers)[number]>(numbers[0]);
  const bring = number === numbers[0];

  return (
    <div className="shop" data-look="acessorios">
      <div className="wash" data-look="acessorios" />
      <ShopHeader page="planos" />
      <main>
        <div className="shop-top plans-top">
          <h1 className="title">
            <span>Fale</span> <span>à vontade.</span>
          </h1>
          <fieldset>
            <legend>Qual número você vai usar?</legend>
            <div className="chips">
              {numbers.map((x) => (
                <label key={x} className="chip">
                  <input type="radio" name="numero" checked={number === x} onChange={() => setNumber(x)} />
                  <span>{x}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <ul className="plans">
          {plans.map((p) => (
            <li key={p.id} id={p.id}>
              <Sim gb={total(p, bring)} tier={p.tier} />
              <div className="plan-what">
                <h2>
                  Leo Cell <b>{p.name}</b>
                </h2>
                <p>
                  <b>{total(p, bring)} GB</b> de internet{bring && `: ${p.gb}\u00a0GB do plano e ${BONUS}\u00a0GB por trazer o número`}
                </p>
              </div>
              <p className="plan-price">{money(p.price)}</p>
              <ul className="plan-has">
                <li>Ligações ilimitadas</li>
                <li>WhatsApp ilimitado</li>
                <li>Skeelo {p.skeelo}, de livros digitais</li>
                {p.waze && <li>Waze ilimitado</li>}
              </ul>
              <WhatsAppButton
                message={`Olá, LeoCell! Quero o plano Leo Cell ${p.name}, de ${total(p, bring)} GB, por ${money(p.price)}. ${bring ? "Vou trazer meu número de outra operadora." : "Quero um número novo."}`}
                className="btn-green"
              >
                Quero o {p.name}
              </WhatsAppButton>
            </li>
          ))}
        </ul>

        <section className="plans-all">
          <h2>Em todos os planos</h2>
          <dl>
            <div>
              <dt>WhatsApp ilimitado</dt>
              <dd>Áudios e mensagens de texto não gastam a sua internet.</dd>
            </div>
            <div>
              <dt>Internet que acumula</dt>
              <dd>O que sobrar fica para o próximo mês.</dd>
            </div>
            <div>
              <dt>Maior cobertura do Brasil</dt>
              <dd>Sinal 4G e 5G.</dd>
            </div>
            <div>
              <dt>Atendimento mais rápido do Brasil</dt>
              <dd>
                24 horas, pelo <a href={`tel:${support.replace(/\D/g, "")}`}>{support}</a>.
              </dd>
            </div>
          </dl>
          <p className="fine-note">Antes de fechar, pergunte à loja sobre o sinal na sua cidade e as condições do plano.</p>
        </section>
      </main>
      <ShopFooter />
    </div>
  );
}
