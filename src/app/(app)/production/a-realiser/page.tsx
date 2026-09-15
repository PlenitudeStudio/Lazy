import Link from "next/link";
import {
  listProductionItems,
  listProductionPlans,
  listProducts,
  listRecipeItems,
  listRecipes,
} from "@/lib/queries";
import { clearPlanDay, markProduced, removePlanItem, updatePlanItem } from "@/actions/production";
import { formatDayFr, isoWeekday, todayISO } from "@/lib/time";
import { WEEKDAY_LABEL } from "@/lib/types";
import { ProduceForm, TodoItem } from "./ProduceForm";

export const dynamic = "force-dynamic";

export default async function ProductionTodoPage() {
  const [plans, recipes, recipeItems, products] = await Promise.all([
    listProductionPlans(),
    listRecipes(),
    listRecipeItems(),
    listProducts(),
  ]);
  const items = await listProductionItems(plans.map((plan) => plan.id));

  const recipeById = new Map(recipes.map((recipe) => [recipe.id, recipe]));
  const productById = new Map(products.map((product) => [product.id, product]));

  const describe = (recipeId: string, times: number) =>
    recipeItems
      .filter((item) => item.recipe_id === recipeId)
      .map((item) => {
        const product = productById.get(item.product_id);
        if (!product) return null;
        const quantity = Math.round(item.quantity * times * 1000) / 1000;
        return `${quantity} ${product.unit} ${product.name}`;
      })
      .filter(Boolean)
      .join(" · ");

  const days = plans
    .map((plan) => {
      const own = items.filter((item) => item.plan_id === plan.id);
      return {
        plan,
        todo: own
          .filter((item) => item.status === "todo")
          .map(
            (item): TodoItem => ({
              id: item.id,
              recipe_name: recipeById.get(item.recipe_id)?.name ?? "Recette supprimée",
              times: item.times,
              ingredients: describe(item.recipe_id, item.times),
            }),
          )
          .sort((a, b) => a.recipe_name.localeCompare(b.recipe_name, "fr")),
        done: own.filter((item) => item.status === "done"),
      };
    })
    .filter((entry) => entry.todo.length > 0 || entry.done.length > 0);

  const pending = days.filter((entry) => entry.todo.length > 0);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Production à réaliser</h1>
        <p className="text-sm text-slate-500">
          Cochez ce qui a été préparé puis validez : les ingrédients sont retirés du stock.
        </p>
      </div>

      {pending.length === 0 && (
        <div className="card text-sm text-slate-500">
          Rien à produire pour l&apos;instant.{" "}
          <Link href="/production" className="font-semibold text-brand-600">
            Préparer une journée
          </Link>
          .
        </div>
      )}

      {days.map(({ plan, todo, done }) => (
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
          {plan.created_by && (
            <p className="mb-2 text-xs text-slate-500">Liste établie par {plan.created_by}</p>
          )}

          <ProduceForm
            planId={plan.id}
            day={plan.day}
            items={todo}
            markProduced={markProduced}
            removePlanItem={removePlanItem}
            updatePlanItem={updatePlanItem}
            clearPlanDay={clearPlanDay}
          />

          {done.length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Déjà réalisé ({done.length})
              </h3>
              <ul className="mt-1 space-y-1 text-sm text-slate-500">
                {done.map((item) => (
                  <li key={item.id}>
                    {recipeById.get(item.recipe_id)?.name ?? "Recette supprimée"}
                    {item.times !== 1 && ` × ${item.times}`}
                    {item.done_by && ` — ${item.done_by}`}
                    {item.done_at &&
                      ` le ${new Date(item.done_at).toLocaleString("fr-FR", {
                        day: "2-digit",
                        month: "2-digit",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}`}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}
