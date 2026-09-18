import { getSession } from "@/lib/auth";
import { listProcedures } from "@/lib/queries";
import { buildSections, DOMAIN_LABEL, ProcedureDomain } from "@/lib/procedures";
import {
  addProcedureSection,
  deleteProcedureSection,
  saveProcedure,
} from "@/actions/procedures";
import { AddSectionForm, ProcedureEditor } from "./ProcedureEditor";

/** Affichage commun aux procédures cuisine et service. */
export async function DomainProcedures({ domain }: { domain: ProcedureDomain }) {
  const session = await getSession();
  const isAdmin = session?.role === "admin";
  const sections = buildSections(domain, await listProcedures());
  const written = sections.filter((section) => section.content.trim()).length;

  return (
    <div className="space-y-4">
      <div>
        <div>
          <h1 className="text-2xl font-bold">{DOMAIN_LABEL[domain]}</h1>
          <p className="text-sm text-slate-500">
            {isAdmin
              ? "Décrivez chaque moment de la journée : l'équipe n'aura plus qu'à lire."
              : "La marche à suivre pour chaque moment de la journée."}
          </p>
        </div>
      </div>

      {written === 0 && (
        <div className="card border-l-4 border-amber-400 text-sm">
          {isAdmin
            ? "Aucune procédure rédigée pour l'instant : utilisez « Rédiger » sur chaque section."
            : "Les procédures ne sont pas encore rédigées. Revenez plus tard."}
        </div>
      )}

      {sections.map((section) => (
        <section key={section.section} className="card">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">
              {section.title}
              {section.custom && (
                <span className="ml-2 chip bg-slate-100 text-slate-500">section ajoutée</span>
              )}
            </h2>
            {isAdmin && (
              <ProcedureEditor
                domain={domain}
                section={section.section}
                title={section.title}
                content={section.content}
                custom={section.custom}
                saveProcedure={saveProcedure}
                deleteProcedureSection={deleteProcedureSection}
              />
            )}
          </div>

          {section.content.trim() ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {section.content}
            </p>
          ) : (
            <p className="text-sm italic text-slate-400">Pas encore renseignée.</p>
          )}

          {section.updated_by && section.content.trim() && (
            <p className="mt-2 text-xs text-slate-400">
              Mise à jour par {section.updated_by}
              {section.updated_at &&
                ` le ${new Date(section.updated_at).toLocaleDateString("fr-FR", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}`}
            </p>
          )}
        </section>
      ))}

      {isAdmin && <AddSectionForm domain={domain} addProcedureSection={addProcedureSection} />}
    </div>
  );
}
