"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Store,
  ShoppingCart,
  Users,
  MessageCircle,
  BarChart3,
  Search,
  Settings,
  Menu,
  X,
  Bell,
  LogOut,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/stores/app-store";
import { Button } from "@/components/ui/button";
import { signOut } from "next-auth/react";
import type { UserRole } from "@prisma/client";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "MANAGER", "SALESPERSON", "STOREKEEPER"] },
  { href: "/inventory", label: "Inventory", icon: Package, roles: ["ADMIN", "MANAGER", "STOREKEEPER"] },
  { href: "/shop", label: "Shop", icon: Store, roles: ["ADMIN", "MANAGER", "STOREKEEPER"] },
  { href: "/orders", label: "Orders", icon: ShoppingCart, roles: ["ADMIN", "MANAGER", "SALESPERSON"] },
  { href: "/customers", label: "Customers", icon: Users, roles: ["ADMIN", "MANAGER", "SALESPERSON"] },
  { href: "/whatsapp", label: "WhatsApp", icon: MessageCircle, roles: ["ADMIN", "MANAGER", "SALESPERSON"] },
  { href: "/reports", label: "Reports", icon: BarChart3, roles: ["ADMIN", "MANAGER"] },
  { href: "/users", label: "Users", icon: Shield, roles: ["ADMIN"] },
  { href: "/search", label: "Search", icon: Search, roles: ["ADMIN", "MANAGER", "SALESPERSON", "STOREKEEPER"] },
  { href: "/settings", label: "Settings", icon: Settings, roles: ["ADMIN"] },
];

export function Sidebar({ userRole }: { userRole: UserRole }) {
  const pathname = usePathname();
  const { sidebarOpen, setSidebarOpen } = useUIStore();

  const filteredNav = navItems.filter((item) => item.roles.includes(userRole));

  return (
    <>
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-slate-100 bg-white transition-transform duration-300 lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-100 px-5">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white font-bold text-sm">
              F
            </div>
            <span className="font-semibold text-slate-900">Fashion ERP</span>
          </Link>
          <button className="lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {filteredNav.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors",
                      isActive
                        ? "bg-violet-50 text-violet-700"
                        : "text-slate-600 hover:bg-slate-50"
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </>
  );
}

export function MobileNav({ userRole }: { userRole: UserRole }) {
  const pathname = usePathname();
  const mobileItems = navItems
    .filter((item) => item.roles.includes(userRole))
    .slice(0, 5);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-100 bg-white pb-safe lg:hidden">
      <div className="flex items-center justify-around px-2 py-2">
        {mobileItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium transition-colors min-w-[60px]",
                isActive ? "text-violet-600" : "text-slate-500"
              )}
            >
              <item.icon className={cn("h-5 w-5", isActive && "text-violet-600")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function Header({
  userName,
  userRole,
}: {
  userName: string;
  userRole: UserRole;
}) {
  const { toggleSidebar } = useUIStore();

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-100 bg-white/80 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" className="lg:hidden" onClick={toggleSidebar}>
          <Menu className="h-5 w-5" />
        </Button>
        <div>
          <p className="text-sm font-semibold text-slate-900">{userName}</p>
          <p className="text-xs text-slate-500 capitalize">{userRole.toLowerCase()}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Link href="/notifications">
          <Button variant="ghost" size="icon">
            <Bell className="h-5 w-5" />
          </Button>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          <LogOut className="h-5 w-5" />
        </Button>
      </div>
    </header>
  );
}
