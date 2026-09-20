import Link from "next/link";

export const dynamic = "force-dynamic";

export default function ProductionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <nav className="no-print flex flex-wrap gap-2">
        <Link href="/production" className="btn-ghost btn-sm">
          Préparer une journée
        </Link>
        <Link href="/production/a-realiser" className="btn-ghost btn-sm">
          Production à réaliser
        </Link>
        <Link href="/production/remontee" className="btn-ghost btn-sm">
          Remontée de cave
        </Link>
      </nav>
      {children}
    </div>
  );
}
