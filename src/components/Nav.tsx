"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SessionUser } from "@/lib/types";

const ICONS: Record<string, React.ReactNode> = {
  planning: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  dispos: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4M9.5 13.5l5 4M14.5 13.5l-5 4" />
    </>
  ),
  todo: <path d="M9 6h11M9 12h11M9 18h11M3.5 6l1.2 1.2L7 5M3.5 12l1.2 1.2L7 11M3.5 18l1.2 1.2L7 17" />,
  stock: (
    <>
      <path d="M3.5 8l8.5-4.5L20.5 8v8L12 20.5 3.5 16z" />
      <path d="M3.5 8L12 12.5 20.5 8M12 12.5v8" />
    </>
  ),
  procedures: (
    <>
      <path d="M5 4.5h10a4 4 0 014 4V20H9a4 4 0 01-4-4z" />
      <path d="M9 9h6M9 13h6" />
    </>
  ),
  admin: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1M18.7 18.7l-2.1-2.1M7.4 7.4L5.3 5.3" />
    </>
  ),
};

const LINKS = [
  { href: "/planning", label: "Planning", icon: "planning", admin: false },
  { href: "/indisponibilites", label: "Mes dispos", icon: "dispos", admin: false },
  { href: "/production", label: "To Do", icon: "todo", admin: false },
  { href: "/stock", label: "Stock", icon: "stock", admin: false },
  { href: "/procedures", label: "Procédures", icon: "procedures", admin: false },
  { href: "/admin", label: "Admin", icon: "admin", admin: true },
];

export function Nav({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const links = LINKS.filter((l) => !l.admin || user.role === "admin");

  return (
    <nav
      aria-label="Navigation principale"
      className="no-print fixed inset-x-0 bottom-0 z-30 border-t-[1.5px] border-brand-600 bg-slate-50 pb-[env(safe-area-inset-bottom)] sm:static sm:border-b-[1.5px] sm:border-t-0 sm:pb-0"
    >
      <div className="mx-auto flex h-[72px] max-w-5xl sm:h-auto">
        {links.map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[11px] sm:flex-row sm:gap-2 sm:py-3 sm:text-sm ${
                active ? "font-bold text-brand-600" : "font-medium text-slate-500 hover:text-slate-800"
              }`}
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={active ? 2 : 1.7}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="shrink-0"
              >
                {ICONS[link.icon]}
              </svg>
              <span className="max-w-full truncate">{link.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
