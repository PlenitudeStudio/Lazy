import Link from "next/link";
import { listEmployees, listLeaves, listProducts, listRecipes, listSuppliers } from "@/lib/queries";

export const dynamic = "force-dynamic";

export default async function AdminHome() {
  const [employees, products, suppliers, leaves, recipes] = await Promise.all([
    listEmployees(),
    listProducts(),
    listSuppliers(),
    listLeaves(),
    listRecipes(),
  ]);
  const pending = leaves.filter((l) => l.status === "pending").length;

  const cards = [
    { href: "/admin/personnel", title: "Personnel", value: `${employees.filter((e) => e.is_active).length} actifs` },
    { href: "/admin/conges", title: "Demandes de congés", value: pending > 0 ? `${pending} en attente` : "à jour" },
    { href: "/admin/produits", title: "Produits", value: `${products.filter((p) => p.is_active).length} suivis` },
    { href: "/admin/production", title: "Production", value: `${recipes.length} recettes` },
    { href: "/admin/fournisseurs", title: "Fournisseurs", value: `${suppliers.length} enregistrés` },
    { href: "/admin/shifts", title: "Horaires & besoins", value: "services par jour" },
    { href: "/admin/incidents", title: "Incidents techniques", value: "journal et alertes" },
    { href: "/admin/reglages", title: "Réglages", value: "règles de planning" },
  ];

  return (
    <div>
      <h1 className="mb-4 text-2xl font-bold">Administration</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => (
          <Link key={card.href} href={card.href} className="card transition hover:ring-brand-200">
            <div className="font-semibold">{card.title}</div>
            <div className="text-sm text-slate-500">{card.value}</div>
          </Link>
        ))}
      </div>
    </div>
  );
}
