import Link from "next/link";
import { getSession } from "@/lib/auth";
import { listProducts, listRecipeItems, listRecipes } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function RecipesPage() {
  const session = await getSession();
  const isAdmin = session?.role === "admin";
  const [recipes, items, products] = await Promise.all([
    listRecipes(true),
    listRecipeItems(),
    listProducts(),
  ]);
  const productById = new Map(products.map((product) => [product.id, product]));

  const categories = Array.from(
    new Set(recipes.map((recipe) => recipe.category?.trim() || "Sans catégorie")),
  ).sort((a, b) => a.localeCompare(b, "fr"));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Recettes</h1>
        <p className="text-sm text-slate-500">
          Les ingrédients et la marche à suivre de chaque recette du restaurant.
        </p>
      </div>

      {recipes.length === 0 && (
        <div className="card text-sm text-slate-500">
          Aucune recette pour l&apos;instant.
          {isAdmin && (
            <>
              {" "}
              <Link href="/admin/production" className="font-semibold text-brand-600">
                En créer une
              </Link>
              .
            </>
          )}
        </div>
      )}

      {categories.map((category) => {
        const own = recipes.filter(
          (recipe) => (recipe.category?.trim() || "Sans catégorie") === category,
        );
        if (own.length === 0) return null;
        return (
          <section key={category} className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              {category}
            </h2>
            {own.map((recipe) => {
              const ingredients = items.filter((item) => item.recipe_id === recipe.id);
              return (
                <article key={recipe.id} className="card">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-bold">{recipe.name}</h3>
                    {isAdmin && (
                      <Link href="/admin/production" className="btn-ghost btn-sm no-print">
                        Modifier
                      </Link>
                    )}
                  </div>

                  {recipe.note && (
                    <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
                      {recipe.note}
                    </p>
                  )}

                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Ingrédients
                  </h4>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm text-slate-700">
                    {ingredients.map((item) => {
                      const product = productById.get(item.product_id);
                      return (
                        <li key={item.id}>
                          <span className="font-medium tabular-nums">{item.quantity}</span>{" "}
                          {product?.unit ?? ""} — {product?.name ?? "produit supprimé"}
                        </li>
                      );
                    })}
                    {ingredients.length === 0 && (
                      <li className="list-none pl-0 italic text-slate-400">
                        Aucun ingrédient renseigné.
                      </li>
                    )}
                  </ul>

                  <h4 className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Réalisation
                  </h4>
                  {recipe.steps?.trim() ? (
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                      {recipe.steps}
                    </p>
                  ) : (
                    <p className="mt-1 text-sm italic text-slate-400">
                      Pas encore rédigée{isAdmin ? " (Admin → Production)" : ""}.
                    </p>
                  )}
                </article>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
