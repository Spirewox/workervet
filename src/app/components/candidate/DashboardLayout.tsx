// DashboardLayout.tsx — sidebar shell inspired by the shadcn dashboard.
import { useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/button";
import {
  LayoutDashboard, Briefcase, LogOut, FileText,
  GraduationCap, Menu, X, Search,
} from "lucide-react";
import { cn } from "../../lib/utils";
import { Logo } from "../Logo";

const NAV = [
  { path: "/dashboard", label: "Overview", icon: LayoutDashboard, exact: true },
  { path: "/dashboard/jobs", label: "Job board", icon: Briefcase },
  { path: "/dashboard/applications", label: "My applications", icon: FileText },
  { path: "/dashboard/training", label: "Training", icon: GraduationCap },
];

export const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (path: string, exact?: boolean) =>
    exact ? location.pathname === path : location.pathname.startsWith(path);

  const go = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const departmentLabel =
    typeof user?.target_department === "string"
      ? user.target_department
      : (user?.target_department as { department_name?: string } | undefined)?.department_name;

  const initials = (user?.full_name || "C")
    .split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();

  const Sidebar = (
    <div className="flex flex-col h-full w-64 gap-5 bg-white border-r border-border px-3 py-5">
      {/* Brand: the logo alone, on the margin */}
      <div className="flex items-start px-3 pt-1 shrink-0">
        <Logo className="h-7" />
        <button onClick={() => setMobileOpen(false)} className="md:hidden ml-auto text-muted-foreground hover:text-foreground-secondary" aria-label="Close menu">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto" aria-label="Candidate">
        <p className="px-3 pb-2 text-label tracking-label font-semibold uppercase text-muted-foreground">Candidate</p>
        <div className="flex flex-col gap-0.5">
          {NAV.map((item) => {
            const active = isActive(item.path, item.exact);
            const Icon = item.icon;
            return (
              <button
                key={item.path}
                onClick={() => go(item.path)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "w-full flex items-center gap-3 min-h-11 px-3 rounded-control text-[15px] font-semibold transition-colors",
                  active
                    ? "bg-accent text-foreground shadow-[inset_3px_0_0_var(--wv-action)]"
                    : "text-foreground-secondary hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="w-5 h-5 shrink-0" strokeWidth={active ? 2.25 : 2} />
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Foot: who is signed in, and the way out */}
      <div className="mt-auto border-t border-border pt-3 px-1 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm shrink-0">
            {initials}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="text-sm font-semibold text-foreground truncate">{user?.full_name || "Candidate"}</p>
            <p className="text-xs text-muted-foreground truncate">{departmentLabel || "Candidate"}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 text-muted-foreground hover:text-foreground"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background/60">
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 z-30">
        {Sidebar}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-commit/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 z-50 animate-in slide-in-from-left duration-200">
            {Sidebar}
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="md:pl-64 min-w-0">
        {/* Top bar */}
        <header className="h-16 bg-white/80 backdrop-blur-xl border-b border-border sticky top-0 z-20 flex items-center gap-3 px-4 sm:px-6">
          <button onClick={() => setMobileOpen(true)} className="md:hidden text-muted-foreground hover:text-foreground" aria-label="Open menu">
            <Menu className="w-5 h-5" />
          </button>
          <Logo className="h-6 md:hidden" />
          <div className="relative flex-1 max-w-sm hidden sm:block">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input
              placeholder="Search..."
              className="w-full pl-9 pr-3 h-9 rounded-lg bg-muted border border-transparent focus:bg-card focus:border-primary focus:ring-2 focus:ring-ring/20 text-sm outline-none transition-all"
            />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="text-right hidden sm:block leading-tight">
              <p className="text-sm font-semibold text-foreground">{user?.full_name || "Candidate"}</p>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{departmentLabel || "Candidate"}</p>
            </div>
            <div className="w-9 h-9 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm">
              {initials}
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          <Outlet />
          <p className="flex items-center justify-between gap-4 border-t border-border pt-3 text-label tracking-label uppercase font-semibold text-muted-foreground">
            <span>Candidate dashboard</span>
            <span>Sample data</span>
          </p>
        </main>
      </div>
    </div>
  );
};
