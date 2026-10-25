import { SubNav } from "@/components/SubNav";

const TABS = [
  { href: "/production", label: "Préparer une journée" },
  { href: "/production/a-realiser", label: "Production à réaliser" },
  { href: "/production/remontee", label: "Remontée de cave" },
];

export const dynamic = "force-dynamic";

export default function ProductionLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <SubNav tabs={TABS} label="Rubriques de la To Do List" />
      {children}
    </div>
  );
}
