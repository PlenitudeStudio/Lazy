"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

/** Permet à un formulaire de refermer la fenêtre qui le contient. */
const ModalContext = createContext<(() => void) | null>(null);

export function useCloseModal() {
  return useContext(ModalContext);
}

/** Bouton qui ouvre une fenêtre modale (utilisée pour les formulaires d'édition). */
export function Modal({
  label,
  title,
  children,
  buttonClassName = "btn-ghost btn-sm",
}: {
  label: React.ReactNode;
  title: string;
  children: React.ReactNode;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);

    // Sans cela, faire défiler la fenêtre fait glisser la page qui est derrière
    // (comportement par défaut des navigateurs mobiles).
    const { body } = document;
    const scrollY = window.scrollY;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKey);
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.width = previous.width;
      body.style.overflow = previous.overflow;
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  return (
    <>
      <button type="button" className={buttonClassName} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex touch-none items-end justify-center overscroll-contain bg-slate-900/40 p-0 sm:items-center sm:p-4"
          onMouseDown={(event) => {
            if (!ref.current?.contains(event.target as Node)) setOpen(false);
          }}
        >
          <div
            ref={ref}
            className="max-h-[90vh] w-full max-w-lg touch-pan-y overflow-y-auto overscroll-contain rounded-t-2xl bg-white p-5 pb-8 shadow-xl sm:rounded-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold">{title}</h2>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
              >
                ✕
              </button>
            </div>
            <ModalContext.Provider value={close}>{children}</ModalContext.Provider>
          </div>
        </div>
      )}
    </>
  );
}
