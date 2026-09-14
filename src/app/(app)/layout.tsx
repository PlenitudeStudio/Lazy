import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { logout } from "@/actions/auth";
import { Nav } from "@/components/Nav";
import { StaleGuard } from "@/components/StaleGuard";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/connexion");

  return (
    <div className="flex min-h-screen flex-col">
      <StaleGuard />
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <span className="text-lg font-black tracking-tight text-brand-700">Lazy Suzy</span>
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-500">
              {session.name}
              {session.role === "admin" && (
                <span className="ml-2 chip bg-brand-50 text-brand-700">admin</span>
              )}
            </span>
            <form action={logout}>
              <button className="btn-ghost btn-sm" type="submit">
                Quitter
              </button>
            </form>
          </div>
        </div>
      </header>
      <Nav user={session} />
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-24 sm:pb-8">{children}</main>
    </div>
  );
}
