"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { ActionState } from "@/lib/form";
import { useCloseModal } from "./Modal";

type Action = (prev: ActionState, form: FormData) => Promise<ActionState>;

/**
 * React réinitialise un formulaire dès que son action se termine : en cas
 * d'erreur on remet donc ce que la personne avait saisi, pour qu'elle n'ait
 * pas à tout retaper.
 */
function restore(form: HTMLFormElement, data: FormData) {
  for (const element of Array.from(form.elements)) {
    const field = element as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    if (!field.name) continue;
    if (field instanceof HTMLInputElement && (field.type === "checkbox" || field.type === "radio")) {
      field.checked = data.getAll(field.name).includes(field.value);
      continue;
    }
    const value = data.get(field.name);
    if (typeof value === "string") field.value = value;
  }
}

export function ActionForm({
  action,
  children,
  className,
  quiet = false,
  closeOnSuccess = false,
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  quiet?: boolean;
  /** Referme la fenêtre superposée dès que l'enregistrement a réussi. */
  closeOnSuccess?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const submitted = useRef<FormData | null>(null);
  const closeModal = useCloseModal();

  const [state, formAction] = useActionState(async (prev: ActionState, data: FormData) => {
    submitted.current = data;
    return action(prev, data);
  }, null);

  useEffect(() => {
    if (state?.error && formRef.current && submitted.current) {
      restore(formRef.current, submitted.current);
      return;
    }
    if ((state?.message || state?.warning) && closeOnSuccess && closeModal) closeModal();
  }, [state, closeOnSuccess, closeModal]);

  return (
    <form ref={formRef} action={formAction} className={className}>
      {children}
      {!quiet && state?.error && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      {!quiet && state?.warning && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {state.warning}
        </p>
      )}
      {!quiet && state?.message && (
        <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.message}
        </p>
      )}
    </form>
  );
}

/**
 * Bouton d'envoi. Avec `confirm`, la confirmation se fait en deux temps dans la
 * page : les fenêtres de confirmation du navigateur annulent l'envoi du
 * formulaire sur certains mobiles, le bouton restait alors sans effet.
 */
export function SubmitButton({
  children,
  className = "btn-primary",
  confirm,
}: {
  children: React.ReactNode;
  className?: string;
  confirm?: string;
}) {
  const { pending } = useFormStatus();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed || pending) return;
    const timer = setTimeout(() => setArmed(false), 8000);
    return () => clearTimeout(timer);
  }, [armed, pending]);

  if (!confirm) {
    return (
      <button type="submit" className={className} disabled={pending}>
        {pending ? "…" : children}
      </button>
    );
  }

  if (!armed) {
    return (
      <button type="button" className={className} onClick={() => setArmed(true)}>
        {children}
      </button>
    );
  }

  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="w-full text-xs text-slate-600 sm:w-auto">{confirm}</span>
      <button type="submit" className="btn-danger" disabled={pending}>
        {pending ? "…" : "Confirmer"}
      </button>
      <button type="button" className="btn-ghost" onClick={() => setArmed(false)} disabled={pending}>
        Annuler
      </button>
    </span>
  );
}
