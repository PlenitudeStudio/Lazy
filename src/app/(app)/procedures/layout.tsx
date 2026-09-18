import Link from "next/link";

export const dynamic = "force-dynamic";

export default function ProceduresLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <nav className="no-print flex flex-wrap gap-2">
        <Link href="/procedures" className="btn-ghost btn-sm">
          Recettes
        </Link>
        <Link href="/procedures/cuisine" className="btn-ghost btn-sm">
          Cuisine
        </Link>
        <Link href="/procedures/service" className="btn-ghost btn-sm">
          Service
        </Link>
      </nav>
      {children}
    </div>
  );
}
