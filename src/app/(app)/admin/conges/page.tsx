import { listEmployees, listLeaves } from "@/lib/queries";
import { decideLeave } from "@/actions/admin";
import { cancelLeave } from "@/actions/employee";
import { ActionForm, SubmitButton } from "@/components/ActionForm";
import { formatDayFr } from "@/lib/time";
import { LeaveRequest } from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  approved: "Validé",
  rejected: "Refusé",
};

function LeaveRow({
  leave,
  name,
}: {
  leave: LeaveRequest;
  name: string;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div>
        <div className="font-semibold">{name}</div>
        <div className="text-sm text-slate-500">
          {formatDayFr(leave.start_day)} → {formatDayFr(leave.end_day, true)}
          {leave.note && ` · ${leave.note}`}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {leave.status !== "approved" && (
          <ActionForm action={decideLeave} quiet>
            <input type="hidden" name="id" value={leave.id} />
            <input type="hidden" name="status" value="approved" />
            <SubmitButton className="btn-primary btn-sm">Valider</SubmitButton>
          </ActionForm>
        )}
        {leave.status !== "rejected" && (
          <ActionForm action={decideLeave} quiet>
            <input type="hidden" name="id" value={leave.id} />
            <input type="hidden" name="status" value="rejected" />
            <SubmitButton className="btn-ghost btn-sm">Refuser</SubmitButton>
          </ActionForm>
        )}
        <ActionForm action={cancelLeave} quiet>
          <input type="hidden" name="id" value={leave.id} />
          <SubmitButton className="btn-danger btn-sm" confirm="Supprimer cette demande ?">
            Supprimer
          </SubmitButton>
        </ActionForm>
      </div>
    </li>
  );
}

export default async function LeavesPage() {
  const [leaves, employees] = await Promise.all([listLeaves(), listEmployees()]);
  const names = new Map(employees.map((e) => [e.id, e.first_name]));
  const groups: { status: string; items: LeaveRequest[] }[] = [
    { status: "pending", items: leaves.filter((l) => l.status === "pending") },
    { status: "approved", items: leaves.filter((l) => l.status === "approved") },
    { status: "rejected", items: leaves.filter((l) => l.status === "rejected") },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Demandes de congés payés</h1>
        <p className="text-sm text-slate-500">
          Seuls les congés validés bloquent la génération du planning.
        </p>
      </div>

      {groups.map((group) => (
        <section key={group.status} className="card">
          <h2 className="mb-1 font-semibold">
            {STATUS_LABEL[group.status]} ({group.items.length})
          </h2>
          <ul className="divide-y divide-slate-100">
            {group.items.map((leave) => (
              <LeaveRow key={leave.id} leave={leave} name={names.get(leave.employee_id) ?? "—"} />
            ))}
            {group.items.length === 0 && (
              <li className="py-2 text-sm text-slate-500">Aucune demande.</li>
            )}
          </ul>
        </section>
      ))}
    </div>
  );
}
