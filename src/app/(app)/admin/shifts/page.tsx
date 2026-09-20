import { getNeeds, getTemplates } from "@/lib/queries";
import { saveDayTemplates } from "@/actions/admin";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { ROLES, ROLE_LABEL, Service, WEEKDAY_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function ShiftsPage() {
  const [templates, needs] = await Promise.all([getTemplates(), getNeeds()]);

  const template = (weekday: number, service: Service) =>
    templates.find((t) => t.weekday === weekday && t.service === service);
  const quantity = (weekday: number, service: Service, role: string) =>
    needs.find((n) => n.weekday === weekday && n.service === service && n.role === role)?.quantity ?? 0;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Horaires &amp; besoins</h1>
        <p className="text-sm text-slate-500">
          Heures d&apos;ouverture de chaque service et nombre de personnes par poste. « Arrivée
          anticipée » sert par exemple à la livraison du mercredi.
        </p>
      </div>

      <ActionForm action={saveDayTemplates} className="space-y-3 pb-2">
        {[1, 2, 3, 4, 5, 6, 7].map((weekday) => (
          <section key={weekday} className="card">
            <h2 className="mb-3 font-semibold">{WEEKDAY_LABEL[weekday]}</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {(["midi", "soir"] as Service[]).map((service) => {
                const current = template(weekday, service);
                const prefix = `${weekday}_${service}`;
                return (
                  <fieldset key={service} className="rounded-xl border border-slate-200 p-3">
                    <legend className="px-1">
                      <label className="flex items-center gap-2 text-sm font-semibold capitalize">
                        <input
                          type="checkbox"
                          name={`${prefix}_open`}
                          defaultChecked={current?.is_open ?? true}
                          className="h-4 w-4"
                        />
                        {service}
                      </label>
                    </legend>
                    {/* les champs d'heure ont une largeur minimale imposée par le
                        navigateur : à trois par ligne ils se chevauchaient sur mobile */}
                    <div className="grid grid-cols-2 gap-2">
                      <div className="min-w-0">
                        <label className="label">Début</label>
                        <input
                          type="time"
                          name={`${prefix}_start`}
                          className="field min-w-0 px-2"
                          defaultValue={current?.start_time ?? "10:00"}
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="label">Fin</label>
                        <input
                          type="time"
                          name={`${prefix}_end`}
                          className="field min-w-0 px-2"
                          defaultValue={current?.end_time ?? "14:30"}
                        />
                      </div>
                      <div className="col-span-2 min-w-0 sm:col-span-1">
                        <label className="label">Arrivée anticipée</label>
                        <input
                          type="time"
                          name={`${prefix}_early`}
                          className="field min-w-0 px-2"
                          defaultValue={current?.early_start ?? ""}
                        />
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {ROLES.map((role) => (
                        <div key={role} className="min-w-0">
                          <label className="label">{ROLE_LABEL[role]}</label>
                          <input
                            type="number"
                            min="0"
                            max="5"
                            name={`${prefix}_${role}`}
                            className="field min-w-0 px-2"
                            defaultValue={quantity(weekday, service, role)}
                          />
                        </div>
                      ))}
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </section>
        ))}

        {/* barre d'action ancrée : sans fond opaque, le bouton flottait
            au-dessus des champs et les masquait */}
        <div className="action-bar">
          <SubmitButton className="btn-primary w-full">
            Enregistrer les horaires et les besoins
          </SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
