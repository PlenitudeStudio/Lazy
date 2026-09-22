/** Petits utilitaires de lecture des formulaires HTML. */

export function str(form: FormData, key: string, fallback = ""): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : fallback;
}

export function num(form: FormData, key: string, fallback = 0): number {
  const value = str(form, key).replace(",", ".");
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function int(form: FormData, key: string, fallback = 0): number {
  return Math.round(num(form, key, fallback));
}

export function bool(form: FormData, key: string): boolean {
  const value = form.get(key);
  return value === "on" || value === "true" || value === "1";
}

export function list(form: FormData, key: string): string[] {
  return form.getAll(key).filter((v): v is string => typeof v === "string");
}

export function intList(form: FormData, key: string): number[] {
  return list(form, key)
    .map((v) => Number.parseInt(v, 10))
    .filter((v) => Number.isFinite(v));
}

export type ActionState =
  | { error?: string; message?: string; /** Réussite, mais avec un avertissement. */ warning?: string }
  | null;

/**
 * Transforme une exception en message affichable dans le formulaire : sans
 * cela, la moindre erreur serveur remplace la page par l'écran générique
 * « Application error » de Next.js, sans explication pour l'utilisateur.
 */
export function failure(error: unknown): ActionState {
  const message = error instanceof Error ? error.message : String(error ?? "");
  return { error: message.trim() || "Une erreur est survenue, réessayez." };
}
