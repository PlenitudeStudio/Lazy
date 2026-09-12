"use client";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { ActionState } from "@/lib/form";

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
}: {
  action: Action;
  children: React.ReactNode;
  className?: string;
  quiet?: boolean;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const submitted = useRef<FormData | null>(null);

  const [state, formAction] = useActionState(async (prev: ActionState, data: FormData) => {
    submitted.current = data;
    return action(prev, data);
  }, null);

  useEffect(() => {
    if (state?.error && formRef.current && submitted.current) {
      restore(formRef.current, submitted.current);
    }
  }, [state]);

  return (
    <form ref={formRef} action={formAction} className={className}>
      {children}
      {!quiet && state?.error && (
        <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>
      )}
      {!quiet && state?.message && (
        <p className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.message}
        </p>
      )}
    </form>
  );
}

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
  return (
    <button
      type="submit"
      className={className}
      disabled={pending}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {pending ? "…" : children}
    </button>
  );
}
