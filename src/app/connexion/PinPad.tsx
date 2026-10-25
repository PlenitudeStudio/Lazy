"use client";

import { SubmitButton } from "@/components/ActionForm";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/**
 * Pavé numérique de saisie d'un code. Les points montrent combien de chiffres
 * sont saisis (4 pour un salarié ; jusqu'à `maxLength` pour le gérant).
 */
export function PinPad({
  value,
  onChange,
  maxLength,
  dots,
  disabled = false,
  hint,
}: {
  value: string;
  onChange: (next: string) => void;
  maxLength: number;
  /** Nombre de points affichés ; par défaut, un par chiffre saisi. */
  dots?: number;
  disabled?: boolean;
  hint: string;
}) {
  const press = (digit: string) => {
    if (value.length < maxLength) onChange(value + digit);
  };
  const shown = dots ?? Math.max(value.length, 1);
  const keyClass =
    "h-[52px] rounded-2xl bg-slate-50 font-display text-[22px] font-bold ring-1 ring-inset ring-slate-200 active:bg-slate-200";

  return (
    <div className={`space-y-4 transition ${disabled ? "pointer-events-none opacity-40" : ""}`}>
      <div className="flex flex-col items-center gap-2.5">
        <p className="text-sm text-slate-500">{hint}</p>
        <div
          role="img"
          aria-label={`${value.length} chiffre(s) saisi(s)`}
          className="flex min-h-[14px] flex-wrap justify-center gap-3.5"
        >
          {Array.from({ length: shown }, (_, index) => (
            <span
              key={index}
              className={`h-3.5 w-3.5 rounded-full border-[1.5px] border-brand-600 ${
                index < value.length ? "bg-brand-600" : ""
              }`}
            />
          ))}
        </div>
      </div>

      <div className="mx-auto grid w-[264px] grid-cols-3 gap-2.5">
        {KEYS.map((key) => (
          <button key={key} type="button" onClick={() => press(key)} disabled={disabled} className={keyClass}>
            {key}
          </button>
        ))}
        <button
          type="button"
          onClick={() => onChange(value.slice(0, -1))}
          disabled={disabled}
          aria-label="Effacer le dernier chiffre"
          className="flex h-[52px] items-center justify-center rounded-2xl text-brand-600 active:bg-slate-200"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 5H9l-6 7 6 7h12z" />
            <path d="M17 9l-5 6M12 9l5 6" />
          </svg>
        </button>
        <button type="button" onClick={() => press("0")} disabled={disabled} className={keyClass}>
          0
        </button>
        <SubmitButton className="flex h-[52px] items-center justify-center rounded-2xl bg-brand-600 text-white disabled:opacity-50">
          <span className="sr-only">Se connecter</span>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </SubmitButton>
      </div>
    </div>
  );
}
