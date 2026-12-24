// DashboardLayout.tsx — sidebar shell inspired by the shadcn dashboard.
import { useState } from "react";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Button } from "../ui/button";
import { ActionMenu } from "../brand/ActionMenu";
import { Icon, LogOut, Menu, Search, X } from "../brand/icons";
import { NavHandle, NavList, useNavCollapsed, type NavGroup } from "../brand/SideNav";
import { FetchLine } from "../brand/Loader";
import { Logo, LogoMark } from "../Logo";
import { useMyInvitations } from "../../hooks/useInvitations";
import { isOn } from "../../lib/features";
import { useDepartments } from "../../hooks/useSettings";
import { CandidateNotifications } from "./CandidateNotifications";

const navFor = (pendingInvites: number): NavGroup[] => [
  {
    label: "Candidate",
    items: [
      { path: "/dashboard", label: "Overview", icon: "dashboard" },
      { path: "/dashboard/jobs", label: "Job board", icon: "jobs" },
      { path: "/dashboard/applications", label: "My applications", icon: "document" },
      // Spec 6: invitations from the hiring team, with the count still to answer.
      { path: "/dashboard/invitations", label: "Invitations", icon: "invitation", badge: pendingInvites },
      ...(isOn("training") ? [{ path: "/dashboard/training", label: "Training", icon: "course" }] : []),
      { path: "/dashboard/profile", label: "My profile", icon: "profile" },
    ],
  },
];

export const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const [collapsed, toggleCollapsed] = useNavCollapsed();
  const { data: invitations } = useMyInvitations(!!user?._id);
  const NAV = navFor(invitations?.pending ?? 0);
  const [query, setQuery] = useState("");

  // The longest link that starts the address, so a page inside a section
  // keeps that section's link active.
  const active = NAV.flatMap((g) => g.items)
    .filter((i) => location.pathname === i.path || location.pathname.startsWith(`${i.path}/`))
    .sort((x, y) => y.path.length - x.path.length)[0]?.path ?? null;

  const go = (path: string) => {
    navigate(path);
    setMobileOpen(false);
  };

  // Candidate-app logout only (auth/candidate/logout): an admin session in the same browser stays.
  const handleLogout = () => {
    void logout();
  };

  // The target department may arrive as an id, a name or the whole record.
  const { data: departments } = useDepartments();
  const target = user?.target_department as string | { _id?: string; department_name?: string } | undefined;
  const departmentLabel = typeof target === "string"
    ? departments?.find((d) => d._id === target)?.department_name ?? (/^[a-f\d]{24}$/i.test(target) ? undefined : target)
    : target?.department_name;

  const initials = (user?.full_name || "C")
    .split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();

  // The drawer on a phone is always open to its full width.
  const sidebar = (folded: boolean) => (
    <div className="flex flex-col h-full w-full gap-5 bg-white border-r border-border px-3 py-5">
      {/* Brand: the logo alone, on the margin; the icon when the column is folded */}
      <div className="flex items-start px-3 pt-1 h-8 shrink-0 overflow-hidden">
        {folded ? <LogoMark className="h-6 shrink-0" /> : <Logo className="h-7" />}
        <button onClick={() => setMobileOpen(false)} className="lg:hidden ml-auto text-muted-foreground hover:text-foreground-secondary" aria-label="Close menu">
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <NavList label="Candidate" groups={NAV} active={active} collapsed={folded} onGo={go} />
      </div>

      {/* Foot: who is signed in, and the way out */}
      <div className="mt-auto border-t border-border pt-3 shrink-0">
        <div className={`flex gap-3 ${folded ? "flex-col items-center" : "items-center px-1"}`}>
          <div className="w-9 h-9 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm shrink-0">
            {initials}
          </div>
          {!folded && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-sm font-semibold text-foreground truncate">{user?.full_name || "Candidate"}</p>
              <p className="text-xs text-muted-foreground truncate">{departmentLabel || "Candidate"}</p>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 text-muted-foreground hover:text-foreground"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
          >
            <LogOut className="w-5 h-5" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="wv-frame min-h-screen bg-background/60" data-collapsed={collapsed || undefined}>
      <FetchLine />
      {/* Desktop sidebar */}
      <aside className="wv-frame__side hidden lg:block fixed inset-y-0 left-0 z-30">
        {sidebar(collapsed)}
        <NavHandle collapsed={collapsed} onToggle={toggleCollapsed} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-commit/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="absolute inset-y-0 left-0 z-50 w-64 animate-in slide-in-from-left duration-200">
            {sidebar(false)}
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className="wv-frame__main min-w-0">
        {/* Top bar */}
        <header className="h-16 bg-white/80 backdrop-blur-xl border-b border-border sticky top-0 z-20 flex items-center gap-3 px-4 sm:px-6">
          <button onClick={() => setMobileOpen(true)} className="lg:hidden text-muted-foreground hover:text-foreground" aria-label="Open menu">
            <Menu className="w-5 h-5" />
          </button>
          <Logo className="h-6 lg:hidden" />
          <form
            role="search"
            className="relative flex-1 max-w-sm hidden sm:block"
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/dashboard/jobs${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ""}`);
            }}
          >
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search jobs"
              placeholder="Search jobs"
              className="w-full pl-9 pr-3 h-10 rounded-control bg-muted border border-transparent focus:bg-card focus:border-primary focus:ring-2 focus:ring-ring/20 text-sm outline-none transition-all"
            />
          </form>
          <div className="ml-auto flex items-center gap-3">
            <ActionMenu
              className="wv-account"
              label="Your account"
              head={<><strong>{user?.full_name || "Candidate"}</strong>{user?.email}</>}
              actions={[
                { label: "My profile", icon: "profile", hint: "CV, LinkedIn and experience", onSelect: () => go("/dashboard/profile") },
                { label: "My applications", icon: "document", onSelect: () => go("/dashboard/applications") },
                { label: "Invitations", icon: "invitation", onSelect: () => go("/dashboard/invitations") },
                { label: "Log out", icon: "signout", apart: true, onSelect: handleLogout },
              ]}
            >
              <span className="hidden sm:block leading-tight">
                <span className="block text-sm font-semibold">{user?.full_name || "Candidate"}</span>
                <span className="block text-[10px] uppercase tracking-wider text-muted-foreground">{departmentLabel || "Candidate"}</span>
              </span>
              <span className="w-9 h-9 rounded-full bg-accent text-primary flex items-center justify-center font-semibold text-sm">{initials}</span>
              <Icon name="down" filled={false} className="wv-drop__chevron w-4 h-4" />
            </ActionMenu>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {/* Spec 7 S6: one sticky notification stack under the top bar, on every candidate page. */}
          <CandidateNotifications />
          <Outlet />
        </main>
      </div>
    </div>
  );
};
