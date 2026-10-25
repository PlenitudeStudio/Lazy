import { MIN_RETENTION_DAYS, getSettings } from "@/lib/queries";
import { saveSettings } from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Réglages</h1>
        <p className="text-sm text-slate-500">Règles appliquées par le générateur de planning.</p>
      </div>

      <ActionForm action={saveSettings} className="card space-y-4">
        <div>
          <label className="label">Nom de l&apos;établissement</label>
          <input name="restaurant_name" className="field" defaultValue={settings.restaurant_name} />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Jours de repos minimum par semaine</label>
            <input
              name="min_rest_days_per_week"
              type="number"
              min="0"
              max="6"
              className="field"
              defaultValue={settings.min_rest_days_per_week}
            />
          </div>
          <div>
            <label className="label">Jours travaillés consécutifs maximum</label>
            <input
              name="max_consecutive_days"
              type="number"
              min="1"
              max="7"
              className="field"
              defaultValue={settings.max_consecutive_days}
            />
          </div>
          <div>
            <label className="label">Durée minimale d&apos;un service (heures)</label>
            <input
              name="min_shift_hours"
              type="number"
              step="0.25"
              min="0.5"
              className="field"
              defaultValue={settings.min_shift_hours}
            />
          </div>
          <div>
            <label className="label">Personnel maximum par service</label>
            <input
              name="max_staff_per_service"
              type="number"
              min="2"
              className="field"
              defaultValue={settings.max_staff_per_service}
            />
          </div>
          <div>
            <label className="label">Coupures maximum par semaine et par personne</label>
            <input
              name="max_split_shifts_week"
              type="number"
              min="0"
              className="field"
              defaultValue={settings.max_split_shifts_week}
            />
          </div>
          <div>
            <label className="label" htmlFor="retention_days">
              Conservation des plannings (jours)
            </label>
            <input
              id="retention_days"
              name="retention_days"
              type="number"
              min={MIN_RETENTION_DAYS}
              className="field"
              defaultValue={Math.max(MIN_RETENTION_DAYS, settings.retention_days)}
            />
            <p className="mt-1 text-xs text-slate-500">
              1 an minimum : le Code du travail impose de garder le décompte des heures.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              name="allow_split_shifts"
              defaultChecked={settings.allow_split_shifts}
              className="h-4 w-4"
            />
            Autoriser les coupures (midi et soir le même jour)
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              name="prefer_consecutive_rest"
              defaultChecked={settings.prefer_consecutive_rest}
              className="h-4 w-4"
            />
            Chercher à regrouper les jours de repos
          </label>
          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              name="enforce_rest_11h"
              defaultChecked={settings.enforce_rest_11h}
              className="h-4 w-4"
            />
            Imposer 11 h de repos entre deux journées (fermeture tardive puis ouverture)
          </label>
        </div>

        <SubmitButton>Enregistrer</SubmitButton>
      </ActionForm>

      <p className="text-xs text-slate-500">
        Le mot de passe administrateur se change dans les variables d&apos;environnement de
        l&apos;hébergeur (ADMIN_PASSWORD), puis l&apos;application redémarre automatiquement.
      </p>
    </div>
  );
}
