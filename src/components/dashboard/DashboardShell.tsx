"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  ChevronDown,
  ExternalLink,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { ROLE_PORTALS, type PlatformRole } from "@/config/navigation";
import { BrandLogo } from "@/components/brand/BrandLogo";
import {
  Alert,
  Avatar,
  Badge,
  Breadcrumbs,
  DropdownMenu,
  Tooltip,
  useNotifications,
} from "@/components/ui";
import { DashboardIcon } from "./DashboardIcon";
import { logoutAccount } from "@/lib/auth/client-auth";
import { hasPermission } from "@/lib/auth/permissions";
import { ROLE_LABELS } from "@/lib/auth/roles";
import type { UserDocument } from "@/lib/db/models";
import { cn } from "@/lib/cn";

export interface DashboardShellProps {
  role: PlatformRole;
  currentUser: UserDocument;
  children: React.ReactNode;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RM";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function DashboardShell({
  role,
  currentUser,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { notify } = useNotifications();
  const portal = ROLE_PORTALS[role];

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [notifOpen, setNotifOpen] = React.useState(false);
  const notifRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!notifOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNotifOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [notifOpen]);

  const handleLogout = async () => {
    await logoutAccount();
    notify({
      tone: "info",
      title: "Signed out",
      message: "Your session has been securely ended.",
    });
    router.push("/login");
    router.refresh();
  };

  const visibleNavigation = portal.navigation.filter(
    (item) =>
      !item.requiredPermission ||
      hasPermission(currentUser.role, item.requiredPermission)
  );

  const isNavItemActive = (href: string) => {
    if (!pathname) return false;
    if (href === portal.basePath) return pathname === portal.basePath;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const activeNavItem =
    visibleNavigation.find((item) => isNavItemActive(item.href)) ??
    visibleNavigation[0];

  const breadcrumbs = (() => {
    if (!pathname || pathname === portal.basePath) {
      return [{ label: portal.portalLabel }, { label: "Dashboard" }];
    }
    const items: Array<{ label: string; href?: string }> = [
      { label: portal.portalLabel, href: portal.basePath },
    ];
    if (activeNavItem && activeNavItem.href !== portal.basePath) {
      if (pathname === activeNavItem.href) {
        items.push({ label: activeNavItem.label });
      } else {
        items.push({ label: activeNavItem.label, href: activeNavItem.href });
        const tail = pathname.slice(activeNavItem.href.length + 1);
        items.push({
          label:
            tail === "new"
              ? "New"
              : tail.length > 24
              ? `${tail.slice(0, 12)}…`
              : tail,
        });
      }
    } else {
      items.push({ label: "Workspace" });
    }
    return items;
  })();

  const userInitials = getInitials(currentUser.fullName || currentUser.email);
  const roleLabel = ROLE_LABELS[currentUser.role]?.en ?? currentUser.role;

  const groupedNav = React.useMemo(() => {
    const groups: Array<{ name: string | null; items: typeof visibleNavigation }> = [];
    for (const item of visibleNavigation) {
      const groupName = item.group ?? null;
      const last = groups[groups.length - 1];
      if (!last || last.name !== groupName) {
        groups.push({ name: groupName, items: [item] });
      } else {
        last.items.push(item);
      }
    }
    return groups;
  }, [visibleNavigation]);

  const renderSidebarNav = (isCollapsed: boolean) => (
    <nav
      aria-label={`${portal.portalLabel} navigation`}
      className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
    >
      {groupedNav.map((grp, gIdx) => (
        <div key={grp.name ?? `group-${gIdx}`} className="space-y-1">
          {!isCollapsed && grp.name && (
            <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-ivory/45">
              {grp.name}
            </p>
          )}
          {grp.items.map((item) => {
            const isActive = isNavItemActive(item.href);
            const linkEl = (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group flex items-center gap-3 rounded-[2px] px-3 py-2.5 text-sm transition-colors",
                  isActive
                    ? "bg-charcoal text-white font-medium border-l-2 border-gold"
                    : "text-ivory/75 hover:bg-charcoal/60 hover:text-white",
                  isCollapsed && "justify-center px-2"
                )}
              >
                <DashboardIcon
                  name={item.icon}
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive ? "text-gold" : "text-ivory/60 group-hover:text-ivory"
                  )}
                />
                {!isCollapsed && (
                  <span className="truncate flex-1">{item.label}</span>
                )}
              </Link>
            );

            return isCollapsed ? (
              <Tooltip key={item.href} content={item.label} position="bottom">
                {linkEl}
              </Tooltip>
            ) : (
              linkEl
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-ivory text-charcoal">
      {/* Desktop Persistent Sidebar */}
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col lg:shrink-0 border-r border-charcoal bg-deep-black text-ivory transition-all duration-200",
          collapsed ? "w-20" : "w-68"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-charcoal px-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          {collapsed ? (
            <BrandLogo variant="icon" href="/" size="sm" />
          ) : (
            <BrandLogo variant="light" href="/" size="sm" />
          )}
        </div>

        {!collapsed && (
          <div className="border-b border-charcoal px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold truncate">
              {portal.portalLabel}
            </span>
            <Badge variant="dark" className="border-charcoal text-[10px]">
              {currentUser.accountStatus}
            </Badge>
          </div>
        )}

        {renderSidebarNav(collapsed)}

        <div className="border-t border-charcoal p-3">
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-[2px] px-3 py-2 text-xs font-medium text-ivory/70 transition-colors hover:bg-charcoal hover:text-white cursor-pointer",
              collapsed && "justify-center px-2"
            )}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 text-gold" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 text-gold" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Mobile / Tablet Drawer Sidebar */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard mobile navigation"
        >
          <div
            className="fixed inset-0 bg-deep-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-deep-black text-ivory">
            <div className="flex h-16 items-center justify-between border-b border-charcoal px-4">
              <BrandLogo variant="light" href="/" size="sm" />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close sidebar"
                className="p-1.5 text-ivory/75 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="border-b border-charcoal px-4 py-3">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-gold">
                {portal.portalLabel}
              </span>
            </div>
            {renderSidebarNav(false)}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border-gray bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation sidebar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-border-gray text-charcoal lg:hidden cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>

            <Breadcrumbs items={breadcrumbs} className="truncate" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Notifications Menu */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-expanded={notifOpen}
                aria-label="Notifications"
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-border-gray bg-white text-charcoal transition-colors hover:border-gold cursor-pointer"
              >
                <Bell className="h-4 w-4" />
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[min(18rem,calc(100vw-2rem))] rounded-[2px] border border-border-gray bg-white p-4 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-charcoal mb-2">
                    Notifications
                  </p>
                  <p className="text-xs text-neutral-gray">
                    No new notifications yet.
                  </p>
                </div>
              )}
            </div>

            {/* User Profile Menu */}
            <DropdownMenu
              align="right"
              ariaLabel="User profile menu"
              trigger={
                <span className="inline-flex items-center gap-2.5 rounded-[2px] border border-border-gray bg-white px-2 py-1 hover:border-gold transition-colors">
                  <Avatar
                    src={currentUser.photoURL ?? undefined}
                    initials={userInitials}
                    name={currentUser.fullName}
                    size="sm"
                    tone="dark"
                  />
                  <span className="hidden md:flex flex-col text-left leading-tight pr-1">
                    <span className="text-xs font-semibold text-charcoal">
                      {currentUser.fullName}
                    </span>
                    <span className="text-[11px] text-neutral-gray">
                      {roleLabel}
                    </span>
                  </span>
                  <ChevronDown className="hidden md:block h-3.5 w-3.5 text-neutral-gray" />
                </span>
              }
              items={[
                {
                  label: currentUser.fullName,
                  description: currentUser.email,
                  icon: <User className="h-4 w-4" />,
                },
                {
                  label: `Role: ${roleLabel}`,
                  description: `Status: ${currentUser.accountStatus}`,
                  icon: <ShieldCheck className="h-4 w-4" />,
                },
                {
                  label: "Public Website",
                  href: "/",
                  icon: <ExternalLink className="h-4 w-4" />,
                  dividerBefore: true,
                },
                {
                  label: "Sign Out",
                  onClick: handleLogout,
                  icon: <LogOut className="h-4 w-4" />,
                  danger: true,
                },
              ]}
            />
          </div>
        </header>

        <main className="min-w-0 flex-1 p-3.5 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl space-y-6">
            {!currentUser.emailVerified && (
              <Alert variant="warning" title="Email Verification Pending">
                Please verify your email address ({currentUser.email}) using the
                link sent during registration.
              </Alert>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
