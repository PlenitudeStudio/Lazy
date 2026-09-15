"use server";

import { redirect } from "next/navigation";
import {
  clearPinFailures,
  createSession,
  destroySession,
  pinLockRemaining,
  recordPinFailure,
  verifyAdminPassword,
  verifyPin,
} from "@/lib/auth";
import { getEmployee } from "@/lib/queries";
import { ActionState, str } from "@/lib/form";

export async function loginAdmin(_prev: ActionState, form: FormData): Promise<ActionState> {
  const password = str(form, "password");
  if (!password) return { error: "Saisissez le mot de passe." };
  if (!process.env.ADMIN_PASSWORD) {
    return { error: "Mot de passe administrateur non configuré (variable ADMIN_PASSWORD)." };
  }
  if (!verifyAdminPassword(password)) return { error: "Mot de passe incorrect." };
  await createSession({ role: "admin", name: "Administrateur" });
  redirect("/planning");
}

export async function loginEmployee(_prev: ActionState, form: FormData): Promise<ActionState> {
  const employeeId = str(form, "employee_id");
  const pin = str(form, "pin");
  if (!employeeId) return { error: "Choisissez votre prénom." };
  if (!/^\d{4}$/.test(pin)) return { error: "Le code doit contenir 4 chiffres." };

  const employee = await getEmployee(employeeId);
  if (!employee || !employee.is_active) return { error: "Compte introuvable." };
  if (!employee.pin_hash) {
    return { error: "Aucun code défini : demandez à l'administrateur de vous en créer un." };
  }

  const locked = await pinLockRemaining(employee.id);
  if (locked > 0) {
    return { error: `Trop de tentatives. Réessayez dans ${locked} minute(s).` };
  }

  if (!verifyPin(pin, employee.pin_hash)) {
    await recordPinFailure(employee.id);
    const blocked = await pinLockRemaining(employee.id);
    return blocked > 0
      ? { error: `Trop de tentatives. Réessayez dans ${blocked} minute(s).` }
      : { error: "Code incorrect." };
  }

  await clearPinFailures(employee.id);
  await createSession({ role: "employee", id: employee.id, name: employee.first_name });
  redirect("/planning");
}

export async function logout(): Promise<void> {
  await destroySession();
  redirect("/connexion");
}
