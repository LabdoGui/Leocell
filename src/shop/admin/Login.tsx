"use client";
import { useState } from "react";
import { Failure, type Backend, type Me } from "./backend";
import { TextField } from "./fields";
import { texts } from "./texts";

export function Login({ api, onIn, note }: { api: Backend; onIn: (me: Me) => void; note: string }) {
  const [first, setFirst] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [seen, setSeen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(note);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      onIn(await (first ? api.redeem(code, email, password) : api.signIn(email, password)));
    } catch (e) {
      setError(e instanceof Failure ? e.message : texts.network);
      setBusy(false);
    }
  };

  return (
    <form className="login" onSubmit={send}>
      <h1 className="title">
        <span>Área</span> <span>da loja.</span>
      </h1>
      {first && (
        <TextField
          label="Código de acesso"
          hint="São 16 letras e números. Vale uma vez e só para o seu e-mail."
          value={code}
          onChange={setCode}
          required
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
        />
      )}
      <TextField label="E-mail" type="email" value={email} onChange={setEmail} required autoComplete="username" />
      <TextField
        label={first ? "Crie uma senha" : "Senha"}
        hint={first ? "No mínimo 10 caracteres." : undefined}
        type={seen ? "text" : "password"}
        value={password}
        onChange={setPassword}
        required
        minLength={first ? 10 : undefined}
        autoComplete={first ? "new-password" : "current-password"}
      />
      <label className="check">
        <input type="checkbox" className="switch" checked={seen} onChange={() => setSeen(!seen)} />
        Mostrar a senha
      </label>
      <p role="alert" className="said">
        {error}
      </p>
      <button className="btn btn-green" disabled={busy}>
        {busy ? "Conferindo" : first ? "Criar senha e entrar" : "Entrar"}
      </button>
      <button type="button" className="text-btn" onClick={() => (setFirst(!first), setError(""))}>
        {first ? "Já tenho senha" : "Primeiro acesso ou esqueci a senha"}
      </button>
    </form>
  );
}
