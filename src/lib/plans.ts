/** Planos de celular da LeoCell, como no cartaz da loja (25/12/2026). Mudou o cartaz, mude aqui. */
export type Plan = {
  id: string;
  name: string;
  /** internet do plano, sem o bônus de quem traz o número */
  gb: number;
  price: number;
  skeelo: "Light" | "Regular";
  waze: boolean;
  /** acabamento do chip desenhado, o mesmo dos aparelhos */
  tier: "base" | "plus" | "pro" | "max";
};

export const plans: Plan[] = [
  { id: "lite", name: "Lite", gb: 7, price: 47.99, skeelo: "Light", waze: false, tier: "base" },
  { id: "pro", name: "Pro", gb: 15, price: 64.99, skeelo: "Regular", waze: true, tier: "plus" },
  { id: "master", name: "Master", gb: 30, price: 79.99, skeelo: "Regular", waze: true, tier: "max" },
  { id: "infinity", name: "Infinity", gb: 50, price: 99.99, skeelo: "Regular", waze: true, tier: "pro" },
];

/** GB a mais para quem traz o número de outra operadora */
export const BONUS = 5;
export const support = "0800 010 0900";

export const total = (p: Plan, bring: boolean) => p.gb + (bring ? BONUS : 0);
