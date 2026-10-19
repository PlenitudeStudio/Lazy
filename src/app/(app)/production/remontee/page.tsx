import Link from "next/link";
import {
  listProductionPlans,
  listProducts,
  listRestockItems,
} from "@/lib/queries";
import {
  clearRestockDay,
  markRestocked,
  removeRestockItem,
  updateRestockItem,
} from "@/actions/production";
import { formatDayFr, isoWeekday, todayISO } from "@/lib/time";
import { WEEKDAY_LABEL } from "@/lib/types";
import { RestockForm, RestockLine } from "./RestockForm";

export const dynamic = "force-dynamic";

export default async function RestockPage() {
  const [plans, products] = await Promise.all([listProductionPlans(), listProducts()]);
  const items = await listRestockItems(plans.map((plan) => plan.id));
  const productById = new Map(products.map((product) => [product.id, product]));

  const days = plans
    .map((plan) => {
      const own = items.filter((item) => item.plan_id === plan.id);
      return {
        plan,
        todo: own
          .filter((item) => item.status === "todo")
          .map((item): RestockLine => {
            const product = productById.get(item.product_id);
            return {
              id: item.id,
              product_name: product?.name ?? "Produit supprimé",
              quantity: item.quantity,
              unit: product?.unit ?? "",
              category: product?.category ?? null,
              available: product?.quantity ?? 0,
            };
          })
          .sort(
            (a, b) =>
              (a.category ?? "").localeCompare(b.category ?? "", "fr") ||
              a.product_name.localeCompare(b.product_name, "fr"),
          ),
      };
    })
    .filter((entry) => entry.todo.length > 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Remontée de cave</h1>
        <p className="text-sm text-slate-500">
          Ce qui doit être remonté de la réserve. Cochez ce qui est monté puis validez : les
          quantités sont alors retirées du stock.
        </p>
      </div>

      {days.length === 0 && (
        <div className="card text-sm text-slate-500">
          Rien à remonter pour l&apos;instant.{" "}
          <Link href="/production" className="font-semibold text-brand-600">
            Préparer une journée
          </Link>
          .
        </div>
      )}

      {days.map(({ plan, todo }) => (
        <section key={plan.id} className="card">
          <h2 className="mb-1 font-semibold">
            {WEEKDAY_LABEL[isoWeekday(plan.day)]} {formatDayFr(plan.day, true)}
            {plan.day === todayISO() && (
              <span className="ml-2 chip bg-brand-50 text-brand-700">aujourd&apos;hui</span>
            )}
            {plan.day < todayISO() && todo.length > 0 && (
              <span className="ml-2 chip bg-amber-100 text-amber-800">en retard</span>
            )}
          </h2>

          <RestockForm
            planId={plan.id}
            day={plan.day}
            items={todo}
            markRestocked={markRestocked}
            updateRestockItem={updateRestockItem}
            removeRestockItem={removeRestockItem}
            clearRestockDay={clearRestockDay}
          />
        </section>
      ))}
    </div>
  );
}
