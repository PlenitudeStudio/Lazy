import Link from "next/link";
import { listProducts, listRecipeItems, listRecipes } from "@/lib/queries";
import { deleteRecipe, saveRecipe } from "@/actions/production";
import { RecipeForm } from "./RecipeForm";

export const dynamic = "force-dynamic";

export default async function AdminProductionPage() {
  const [recipes, items, products] = await Promise.all([
    listRecipes(),
    listRecipeItems(),
    listProducts(),
  ]);
  const activeProducts = products.filter((product) => product.is_active);
  const productName = new Map(products.map((product) => [product.id, product]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Production</h1>
          <p className="text-sm text-slate-500">
            Recettes du restaurant et quantités de produits consommées à chaque réalisation.
          </p>
        </div>
        <RecipeForm
          items={[]}
          products={activeProducts}
          saveRecipe={saveRecipe}
          deleteRecipe={deleteRecipe}
          label="+ Ajouter une recette"
          buttonClassName="btn-primary"
        />
      </div>

      {products.length === 0 && (
        <div className="card border-l-4 border-amber-400 text-sm">
          Aucun produit en stock pour l&apos;instant : commencez par les créer dans{" "}
          <Link href="/admin/produits" className="font-semibold text-brand-600">
            Admin → Produits
          </Link>
          , ils deviendront les ingrédients de vos recettes.
        </div>
      )}

      <div className="card">
        <ul className="divide-y divide-slate-100">
          {recipes.map((recipe) => {
            const own = items.filter((item) => item.recipe_id === recipe.id);
            return (
              <li key={recipe.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{recipe.name}</span>
                    {recipe.category && (
                      <span className="chip bg-slate-100 text-slate-600">{recipe.category}</span>
                    )}
                    {!recipe.is_active && (
                      <span className="chip bg-slate-200 text-slate-600">inactive</span>
                    )}
                    {own.length === 0 && (
                      <span className="chip bg-amber-100 text-amber-800">sans ingrédient</span>
                    )}
                  </div>
                  <ul className="mt-1 text-xs text-slate-500">
                    {own.map((item) => {
                      const product = productName.get(item.product_id);
                      return (
                        <li key={item.id}>
                          {item.quantity} {product?.unit ?? ""} — {product?.name ?? "produit supprimé"}
                        </li>
                      );
                    })}
                  </ul>
                  {recipe.note && (
                    <p className="mt-1 text-xs italic text-slate-500">{recipe.note}</p>
                  )}
                </div>
                <RecipeForm
                  recipe={recipe}
                  items={own}
                  products={activeProducts}
                  saveRecipe={saveRecipe}
                  deleteRecipe={deleteRecipe}
                  label="Modifier"
                  buttonClassName="btn-ghost btn-sm"
                />
              </li>
            );
          })}
          {recipes.length === 0 && (
            <li className="py-3 text-sm text-slate-500">
              Aucune recette. Créez-en une : la cuisine pourra ensuite la programmer.
            </li>
          )}
        </ul>
      </div>

      <p className="text-xs text-slate-500">
        La cuisine programme et valide ses productions dans l&apos;onglet{" "}
        <Link href="/production" className="font-semibold text-brand-600">
          Production
        </Link>
        . Le stock est déduit au moment où une recette est déclarée réalisée.
      </p>
    </div>
  );
}
