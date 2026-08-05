import { useAuth } from "@/_core/hooks/useAuth";
import { cn } from "@/lib/utils";
import {
  Activity,
  Building2,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  Grid3X3,
  Layers,
  LayoutDashboard,
  LogOut,
  Map,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "./ui/button";
import { Avatar, AvatarFallback } from "./ui/avatar";

type NavItem = {
  href: string;
  label: string;
  icon: React.ElementType;
  adminOnly?: boolean;
};

const navItems: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/sponsors", label: "Sponsors", icon: Building2 },
  { href: "/pipeline", label: "Pipeline Stages", icon: Layers, adminOnly: true },
  { href: "/event-settings", label: "Event Settings", icon: Calendar, adminOnly: true },
  { href: "/venue", label: "Venue Map", icon: Map },
  { href: "/resources", label: "Resources", icon: FileText },
  { href: "/users", label: "Users", icon: Users, adminOnly: true },
  { href: "/master-grid", label: "Master Grid", icon: Grid3X3 },
  { href: "/activity", label: "Activity Log", icon: Activity },
];

export default function AdminLayout({ children, noPad }: { children: React.ReactNode; noPad?: boolean }) {
  const [collapsed, setCollapsed] = useState(false);
  const [location] = useLocation();
  const { user, logout } = useAuth();

  const initials = (user?.name ?? "A")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside
        className={cn(
          "flex flex-col bg-sidebar border-r border-sidebar-border shrink-0",
          collapsed ? "w-14" : "w-56"
        )}
        style={{ transition: "width 180ms cubic-bezier(0.23, 1, 0.32, 1)" }}
      >
        {/* Logo / Header */}
        <div className="flex items-center h-14 px-3 border-b border-sidebar-border shrink-0">
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-sidebar-foreground truncate">VidSummit 2026</p>
              <p className="text-xs text-muted-foreground truncate">Sponsor Hub</p>
            </div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0 h-7 w-7 text-muted-foreground hover:text-sidebar-foreground hover:bg-sidebar-accent"
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
          </Button>
        </div>

        {/* Nav — plain div, no Radix ScrollArea */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden py-2">
          <nav className="space-y-0.5 px-2">
            {navItems
              .filter((item) => !item.adminOnly || user?.role === "admin")
              .map(({ href, label, icon: Icon }) => {
                const active =
                  location === href || (href !== "/" && location.startsWith(href));
                return (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      "flex items-center gap-3 px-2 py-2 rounded-md text-sm font-medium no-underline",
                      active
                        ? "bg-sidebar-primary text-sidebar-primary-foreground"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </Link>
                );
              })}
          </nav>
        </div>

        {/* User footer */}
        <div className="shrink-0 border-t border-sidebar-border p-2">
          <div className={cn("flex items-center gap-2 px-1 py-1", collapsed && "justify-center")}>
            <Avatar className="h-7 w-7 shrink-0">
              <AvatarFallback className="text-[11px] bg-muted text-muted-foreground font-semibold">{initials}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-sidebar-foreground truncate">{user?.name ?? "Admin"}</p>
                <p className="text-xs text-muted-foreground capitalize">{user?.role}</p>
              </div>
            )}
            {!collapsed && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                onClick={() => logout()}
                title="Sign out"
              >
                <LogOut className="h-3.5 w-3.5" />
              </Button>
            )}
          </div>
        </div>
      </aside>

      {/* Main content — plain div, no Radix ScrollArea */}
      <main className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto overflow-x-auto">
          {noPad ? children : <div className="px-8 py-6">{children}</div>}
        </div>
      </main>
    </div>
  );
}
