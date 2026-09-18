import Link from "next/link";

export const dynamic = "force-dynamic";

export default function StockLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <nav className="no-print flex flex-wrap gap-2">
        <Link href="/stock" className="btn-ghost btn-sm">
          Suivi quotidien
        </Link>
        <Link href="/stock/inventaire" className="btn-ghost btn-sm">
          Inventaire
        </Link>
        <Link href="/commandes" className="btn-ghost btn-sm">
          Commandes
        </Link>
      </nav>
      {children}
    </div>
  );
}
