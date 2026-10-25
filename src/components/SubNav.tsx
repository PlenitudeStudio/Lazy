"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Onglets d'une rubrique (Stock, To Do, Procédures, Admin…). L'onglet actif
 * est celui dont l'adresse correspond le mieux à la page affichée.
 */
export function SubNav({ tabs, label }: { tabs: { href: string; label: string }[]; label: string }) {
  const pathname = usePathname();
  const active = tabs
    .filter((tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;

  return (
    <nav aria-label={label} className="no-print -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <div className="flex w-max gap-2">
        {tabs.map((tab) => {
          const current = tab.href === active;
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={current ? "page" : undefined}
              className={`inline-flex min-h-[40px] items-center whitespace-nowrap rounded-full px-4 text-sm font-bold ring-[1.5px] ring-inset ring-brand-600 transition ${
                current ? "bg-brand-600 text-white" : "text-brand-600 hover:bg-brand-50"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
