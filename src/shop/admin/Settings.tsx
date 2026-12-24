"use client";
import { useEffect, useState } from "react";
import { demo } from "@/lib/demo";
import type { Data, Member } from "./backend";
import { NumberField, Sure, TextField } from "./fields";
import { usePanel } from "./Panel";

export function Settings() {
  const { api, me, data, act, refresh, say } = usePanel();
  const [max, setMax] = useState<number | null>(data.settings.installments);
  const [rate, setRate] = useState(data.settings.interest);
  const [real, setReal] = useState(false);
  const fake = demoLeft(data.stock);
  const save = (change: Parameters<typeof api.setSettings>[0], done: string) =>
    act(async () => {
      await api.setSettings(change);
      await refresh();
    }, done);

  return (
    <div className="boxes">
      <form
        className="box"
        onSubmit={(e) => {
          e.preventDefault();
          void save({ installments: max!, interest: rate }, "Parcelamento salvo.");
        }}
      >
        <h2>Parcelamento</h2>
        <NumberField label="Máximo de parcelas" value={max} onChange={setMax} min={1} max={48} required />
        <NumberField
          label="Juros ao mês (%)"
          value={rate}
          onChange={setRate}
          max={20}
          decimal
          placeholder="não informado"
          hint={rate === 0 ? "0 aparece como “sem juros”." : rate === null ? "Vazio, o site avisa que a loja informa a taxa." : undefined}
        />
        <button className="btn">Salvar parcelamento</button>
      </form>

      <section className="box">
        <h2>Aviso de demonstração</h2>
        {data.settings.demo ? (
          <>
            <p>O catálogo avisa que os preços são de referência e o estoque é fictício. Tire o aviso depois de conferir todos os preços e estoques.</p>
            {fake > 0 && <p>Antes, resolva as {fake} peças de demonstração que ainda estão no estoque: conte cada item ou zere todas de uma vez.</p>}
            <label className="check">
              <input type="checkbox" className="switch" checked={real} disabled={fake > 0} onChange={() => setReal(!real)} />
              Conferi preços e estoques
            </label>
            <button type="button" className="btn" disabled={!real || fake > 0} onClick={() => save({ demo: false }, "Aviso retirado do site.")}>
              Tirar o aviso
            </button>
          </>
        ) : (
          <>
            <p>O site mostra preços e estoques como valores reais da loja.</p>
            <button type="button" className="btn" onClick={() => save({ demo: true }, "Aviso de volta ao site.")}>
              Voltar a avisar
            </button>
          </>
        )}
      </section>

      {data.stock && me.owner && <DemoStock left={fake} />}

      <section className="box">
        <h2>Showroom</h2>
        <p>Apresentação automática para a TV e o tablet da loja: ofertas, aparelhos em estoque, acessórios e cenas 3D. Os preços acompanham este painel.</p>
        <p>Abra no aparelho que vai ficar na loja e toque na tela uma vez para usar a tela cheia.</p>
        <a href="/showroom" className="btn">
          Abrir o showroom
        </a>
      </section>

      {api.demo ? (
        <section className="box">
          <h2>Recomeçar</h2>
          <p>Apaga o que você mudou neste navegador e volta ao catálogo inicial. No site com banco de dados, aqui fica a lista de quem pode entrar.</p>
          <Sure className="btn" ask="Desfazer tudo" sure="Confirmar: desfazer tudo" onYes={() => (demo.reset(), refresh(), say("Tudo voltou ao catálogo inicial."))} />
        </section>
      ) : (
        me.owner && <Team />
      )}
    </div>
  );
}

/** peças fictícias, da montagem do site, que ainda contam no estoque */
function demoLeft(stock: Data["stock"]) {
  const demo = new Set(stock?.places.filter((l) => l.demo).map((l) => l.id));
  const lines = stock?.products.flatMap((p) => p.variants) ?? [];
  return lines.reduce((n, v) => n + v.stock_levels.reduce((k, l) => k + (demo.has(l.location_id) ? l.qty : 0), 0) + (v.to_classify?.demo ? v.to_classify.qty : 0), 0);
}

/** saldo fictício separado do real: sai de uma vez, e o histórico mostra o que saiu */
function DemoStock({ left }: { left: number }) {
  const { api, act, refresh } = usePanel();
  return (
    <section className="box">
      <h2>Saldo de demonstração</h2>
      {left > 0 ? (
        <>
          <p>{left} peças do estoque são fictícias, da montagem do site. Em cada item, a primeira entrada ou contagem real já tira a parte fictícia dele.</p>
          <p>Zerar tudo tira do site o que ainda não foi contado. O que tem entrada real não muda.</p>
          <Sure
            className="btn"
            ask="Zerar saldo de demonstração"
            sure={`Confirmar: zerar ${left} peças fictícias`}
            onYes={() =>
              act(async () => {
                await api.clearDemo();
                await refresh();
              }, "Saldo de demonstração zerado.")
            }
          />
        </>
      ) : (
        <p>Não há mais saldo fictício no estoque.</p>
      )}
    </section>
  );
}

/** só o dono vê: quem entra no painel */
function Team() {
  const { api, me, act, say } = usePanel();
  const [team, setTeam] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [made, setMade] = useState<{ code: string; email: string } | null>(null);
  const load = () => act(async () => setTeam(await api.team()));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => void load(), []);
  const note =
    made && `Acesso à área da loja LeoCell: abra ${location.origin}/gerenciar, toque em "Primeiro acesso" e use o código ${made.code} com o e-mail ${made.email}. Vale por 7 dias.`;

  return (
    <section className="box">
      <h2>Quem pode entrar</h2>
      <ul className="team">
        {team.map((m) => (
          <li key={m.user_id}>
            <span>
              {m.email}
              {m.owner && <small>dono</small>}
            </span>
            {!m.owner && (
              <label className="check">
                <input
                  type="checkbox"
                  className="switch"
                  checked={m.costs}
                  onChange={(e) =>
                    act(
                      async () => {
                        await api.setCosts(m.user_id, e.target.checked);
                        await load();
                      },
                      e.target.checked ? `${m.email} agora vê os custos.` : `${m.email} não vê mais os custos.`,
                    )
                  }
                />
                Vê custos<span className="sr-only">: {m.email}</span>
              </label>
            )}
            {!m.owner && (
              <Sure
                ask="Remover"
                sure="Confirmar: remover"
                label={`Remover ${m.email}`}
                onYes={() =>
                  act(async () => {
                    await api.remove(m.user_id);
                    await load();
                  }, `${m.email} não entra mais.`)
                }
              />
            )}
          </li>
        ))}
      </ul>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void act(async () => {
            setMade({ code: await api.invite(email), email: email.trim().toLowerCase() });
            setEmail("");
          });
        }}
      >
        <TextField
          label="E-mail de quem vai entrar"
          type="email"
          value={email}
          onChange={setEmail}
          required
          autoComplete="off"
          hint="Para trocar uma senha esquecida, gere um código para o mesmo e-mail."
        />
        <button className="btn">Gerar código de acesso</button>
      </form>
      {made && note && (
        <div className="code" role="status">
          <b>{made.code}</b>
          <p>Para {made.email}. Vale uma vez, por 7 dias. Ele só aparece agora.</p>
          <div>
            <a className="btn btn-green" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(note)}`}>
              Enviar pelo WhatsApp
            </a>
            <button
              type="button"
              className="btn"
              onClick={() =>
                navigator.clipboard.writeText(note).then(
                  () => say("Convite copiado."),
                  () => say("O navegador não deixou copiar. Anote o código.", true),
                )
              }
            >
              Copiar convite
            </button>
          </div>
        </div>
      )}
      {me.owner && team.length === 1 && <p>Só você entra hoje.</p>}
    </section>
  );
}
