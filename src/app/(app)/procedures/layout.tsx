import { SubNav } from "@/components/SubNav";

const TABS = [
  { href: "/procedures", label: "Recettes" },
  { href: "/procedures/cuisine", label: "Cuisine" },
  { href: "/procedures/service", label: "Service" },
];

export const dynamic = "force-dynamic";

export default function ProceduresLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <SubNav tabs={TABS} label="Rubriques des procédures" />
      {children}
    </div>
  );
}
