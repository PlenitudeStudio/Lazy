import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

const TABS = [
  { href: "/admin/personnel", label: "Personnel" },
  { href: "/admin/shifts", label: "Horaires & besoins" },
  { href: "/admin/conges", label: "Congés" },
  { href: "/admin/production", label: "Production" },
  { href: "/admin/produits", label: "Produits" },
  { href: "/admin/fournisseurs", label: "Fournisseurs" },
  { href: "/admin/incidents", label: "Incidents" },
  { href: "/admin/reglages", label: "Réglages" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (session?.role !== "admin") redirect("/planning");

  return (
    <div className="space-y-4">
      <nav className="no-print flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link key={tab.href} href={tab.href} className="btn-ghost btn-sm">
            {tab.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
