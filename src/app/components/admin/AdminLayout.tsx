// AdminLayout.tsx — shell for the /admin surface.
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Logo } from '../Logo';
import { Button } from "../ui/button";
import { LayoutDashboard, Users, Briefcase, ListChecks, Settings, LogOut, ShieldCheck, UserIcon } from "../brand/icons";
import { cn } from "../../lib/utils";

const NAV = [
  { label: "Overview", to: "/admin", icon: LayoutDashboard, match: (p: string) => p === "/admin" },
  { label: "Candidates", to: "/admin/candidates", icon: Users, match: (p: string) => p.startsWith("/admin/candidates") },
  { label: "Jobs", to: "/admin/jobs", icon: Briefcase, match: (p: string) => p.startsWith("/admin/jobs") },
  { label: "Questions", to: "/admin/questions", icon: ListChecks, match: (p: string) => p.startsWith("/admin/questions") },
  { label: "Settings", to: "/admin/settings", icon: Settings, match: (p: string) => p.startsWith("/admin/settings") },
];

export const AdminLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return (
    <div className="min-h-screen bg-background/50">
      <header className="bg-white border-b border-border sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex justify-between items-center">
          <div className="flex items-center gap-8">
            <div className="flex items-center space-x-2">
              <Logo className="h-6" />
              <span className="ml-1 text-[10px] uppercase tracking-wider font-semibold text-muted-foreground border border-border-strong rounded px-1.5 py-0.5">
                Admin
              </span>
            </div>

            <nav className="hidden md:flex space-x-1">
              {NAV.map(({ label, to, icon: Icon, match }) => {
                const active = match(pathname);
                return (
                  <button
                    key={to}
                    onClick={() => navigate(to)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "px-3 py-2 rounded-md text-sm font-medium flex items-center gap-2",
                      active
                        ? "bg-muted text-foreground"
                        : "text-muted-foreground hover:text-foreground hover:bg-background"
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-3 px-3 py-1.5 bg-muted/50 rounded-full border border-border/60">
              <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                <UserIcon className="w-4 h-4 text-foreground-secondary" />
              </div>
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-sm font-semibold text-foreground leading-none">
                  {user?.full_name}
                </span>
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  Administrator
                </span>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={logout}>
              <LogOut className="w-4 h-4 mr-2" /> Logout
            </Button>
          </div>
        </div>

        {/* Mobile tabs */}
        <nav className="md:hidden border-t border-border flex">
          {NAV.map(({ label, to, icon: Icon, match }) => {
            const active = match(pathname);
            return (
              <button
                key={to}
                onClick={() => navigate(to)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex-1 py-3 text-sm font-medium flex items-center justify-center gap-2 border-b-2",
                  active ? "border-commit text-foreground" : "border-transparent text-muted-foreground"
                )}
              >
                <Icon className="w-4 h-4" /> {label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <Outlet />
      </main>
    </div>
  );
};
