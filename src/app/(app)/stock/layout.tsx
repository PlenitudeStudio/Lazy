import { SubNav } from "@/components/SubNav";

const TABS = [
  { href: "/stock", label: "Suivi quotidien" },
  { href: "/stock/inventaire", label: "Inventaire" },
  { href: "/commandes", label: "Commandes" },
];

export const dynamic = "force-dynamic";

export default function StockLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <SubNav tabs={TABS} label="Rubriques du stock" />
      {children}
    </div>
  );
}
