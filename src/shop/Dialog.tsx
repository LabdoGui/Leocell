"use client";
import { useEffect, useRef } from "react";

export function Dialog({ className, label, onClose, children }: { className: string; label: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    document.documentElement.dataset.modal = "";
    return () => void delete document.documentElement.dataset.modal;
  }, []);
  return (
    <dialog ref={ref} className={className} aria-label={label} onCancel={(e) => (e.preventDefault(), onClose())} onClick={(e) => e.target === ref.current && onClose()}>
      <button type="button" className="close" onClick={onClose}>
        Fechar
      </button>
      {children}
    </dialog>
  );
}
