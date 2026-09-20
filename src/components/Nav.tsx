"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SessionUser } from "@/lib/types";

const LINKS = [
  { href: "/planning", label: "Planning", icon: "🗓", admin: false },
  { href: "/indisponibilites", label: "Mes dispos", icon: "🙋", admin: false },
  { href: "/production", label: "To Do List", icon: "✅", admin: false },
  { href: "/stock", label: "Stock", icon: "📦", admin: false },
  { href: "/procedures", label: "Procédures", icon: "📋", admin: false },
  { href: "/admin", label: "Admin", icon: "⚙️", admin: true },
];

export function Nav({ user }: { user: SessionUser }) {
  const pathname = usePathname();
  const links = LINKS.filter((l) => !l.admin || user.role === "admin");

  return (
    <nav className="no-print sticky bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur sm:static sm:border-b sm:border-t-0">
      <div className="mx-auto flex max-w-5xl">
        {links.map((link) => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex flex-1 flex-col items-center gap-0.5 px-1 py-2.5 text-[10px] font-semibold sm:flex-row sm:justify-center sm:gap-2 sm:px-2 sm:text-sm ${
                active ? "text-brand-600" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span aria-hidden className="text-lg sm:text-base">
                {link.icon}
              </span>
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
