import {
  getProductionPlan,
  listProductionItems,
  listProducts,
  listRecipeItems,
  listRecipes,
  listRestockItems,
} from "@/lib/queries";
import { savePlan } from "@/actions/production";
import { addDays, formatDayFr, isoWeekday, safeDay, todayISO } from "@/lib/time";
import { WEEKDAY_LABEL } from "@/lib/types";
import { PlanForm, PlannedProduct, PlannedRecipe } from "./PlanForm";

export const dynamic = "force-dynamic";

export default async function ProductionPlanningPage({
  searchParams,
}: {
  searchParams: Promise<{ jour?: string }>;
}) {
  const params = await searchParams;
  const day = safeDay(params.jour, addDays(todayISO(), 1));

  const [recipes, recipeItems, products, plan] = await Promise.all([
    listRecipes(true),
    listRecipeItems(),
    listProducts(),
    getProductionPlan(day),
  ]);
  const items = plan ? await listProductionItems([plan.id]) : [];
  const restock = plan ? await listRestockItems([plan.id]) : [];

  const planned: Record<string, PlannedRecipe> = {};
  for (const item of items) {
    planned[item.recipe_id] = { times: item.times, status: item.status };
  }

  const plannedProducts: Record<string, PlannedProduct> = {};
  for (const item of restock) {
    plannedProducts[item.product_id] = { quantity: item.quantity, status: item.status };
  }

  const productById = new Map(products.map((product) => [product.id, product]));
  const ingredients: Record<string, string> = {};
  for (const recipe of recipes) {
    ingredients[recipe.id] = recipeItems
      .filter((item) => item.recipe_id === recipe.id)
      .map((item) => {
        const product = productById.get(item.product_id);
        return product ? `${item.quantity} ${product.unit} ${product.name}` : null;
      })
      .filter(Boolean)
      .join(" · ");
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Préparer une journée</h1>
        <p className="text-sm text-slate-500">
          Cochez les recettes à réaliser et les produits à remonter de la réserve, puis
          validez. Tout apparaîtra dans « Production à réaliser » et « Remontée de cave ».
        </p>
      </div>

      <form className="card flex flex-wrap items-end gap-3" method="get">
        <div>
          <label className="label" htmlFor="jour">
            Journée concernée
          </label>
          <input id="jour" type="date" name="jour" className="field" defaultValue={day} />
        </div>
        <button className="btn-ghost" type="submit">
          Afficher
        </button>
        <p className="w-full text-xs text-slate-500">
          {WEEKDAY_LABEL[isoWeekday(day)]} {formatDayFr(day, true)}
          {day === addDays(todayISO(), 1) && " — demain"}
          {day === todayISO() && " — aujourd'hui"}
        </p>
      </form>

      <PlanForm
        day={day}
        recipes={recipes}
        products={products.filter((product) => product.is_active)}
        planned={planned}
        plannedProducts={plannedProducts}
        ingredients={ingredients}
        savePlan={savePlan}
      />
    </div>
  );
}
