"use client";
import { useState } from "react";
import { Dialog } from "../Dialog";
import { usePanel } from "./Panel";

/** janela com formulário: fechar com mudanças pendentes pede confirmação */
export function FormDialog({
  label,
  dirty,
  stage,
  look = "acessorios",
  save = "Salvar",
  ready = true,
  onSave,
  onClose,
  children,
}: {
  label: string;
  dirty: boolean;
  stage?: React.ReactNode;
  look?: string;
  /** texto do botão */
  save?: string;
  /** falso enquanto falta resolver algo na tela */
  ready?: boolean;
  /** devolve se salvou */
  onSave: () => Promise<boolean>;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const { note } = usePanel();
  const [old] = useState(note);
  const leave = () => (dirty ? setAsking(true) : onClose());
  return (
    <Dialog className={stage ? "sheet" : "sheet sheet-form"} label={label} onClose={leave}>
      {stage && (
        <div className="sheet-stage" data-look={look}>
          {stage}
        </div>
      )}
      <form
        className="sheet-body editor"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          const saved = await onSave();
          setBusy(false);
          if (saved) onClose();
        }}
      >
        <h2>{label}</h2>
        {children}
        <div className="editor-do">
          {note.bad && note !== old && !asking && (
            <p role="alert" className="bad">
              {note.text}
            </p>
          )}
          {asking ? (
            <>
              <p role="alert">Sair sem salvar as mudanças?</p>
              <button type="button" className="btn" onClick={onClose}>
                Sair sem salvar
              </button>
              <button type="button" className="btn btn-green" autoFocus onClick={() => setAsking(false)}>
                Continuar editando
              </button>
            </>
          ) : (
            <button className="btn btn-green" disabled={busy || !ready}>
              {busy ? "Salvando" : save}
            </button>
          )}
        </div>
      </form>
    </Dialog>
  );
}
