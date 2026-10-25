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
      <header className="no-print">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 pb-2 pt-4">
          <span className="wordmark whitespace-nowrap text-2xl">Lazy Suzy</span>
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm text-slate-600">
              {session.role === "admin" ? "Gérant" : session.name}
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
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 pb-28 sm:pb-8">{children}</main>
    </div>
  );
}
