"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  type LucideIcon,
  MessageSquareText,
  Package,
  Settings,
  ShoppingCart,
  TicketPercent,
  UserCog,
  Users,
} from "lucide-react";
import { LeafMark } from "@/components/brand/logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { isAdmin, type Role } from "@/lib/auth/roles";

type NavItem = { href: string; label: string; icon: LucideIcon; adminOnly?: boolean; soon?: boolean };

/** `soon` items are built in later steps; they show but can't be opened yet. */
const NAV: { label: string; items: NavItem[] }[] = [
  {
    label: "Overview",
    items: [{ href: "/admin", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Sales",
    items: [
      { href: "/admin/orders", label: "Orders", icon: ShoppingCart, soon: true },
      { href: "/admin/customers", label: "Customers", icon: Users, soon: true },
      { href: "/admin/coupons", label: "Coupons", icon: TicketPercent, soon: true },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { href: "/admin/products", label: "Products", icon: Package, soon: true },
      { href: "/admin/inventory", label: "Inventory", icon: Boxes, soon: true },
      { href: "/admin/categories", label: "Categories", icon: FolderTree, soon: true },
      { href: "/admin/reviews", label: "Reviews", icon: MessageSquareText, soon: true },
    ],
  },
  {
    label: "Store",
    items: [
      { href: "/admin/staff", label: "Staff", icon: UserCog, adminOnly: true },
      { href: "/admin/settings", label: "Settings", icon: Settings, adminOnly: true, soon: true },
    ],
  },
];

export function AdminSidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const active = (href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));

  return (
    <Sidebar collapsible="icon" aria-label="Admin">
      <SidebarHeader className="border-b border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" asChild tooltip="Orvi Admin">
              <Link href="/admin" onNavigate={() => setOpenMobile(false)}>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-midnight ring-1 ring-gold/40">
                  <LeafMark className="h-4 w-5" />
                </span>
                <span className="grid leading-tight">
                  <span className="font-display text-base tracking-[0.12em] text-ivory">ORVI</span>
                  <span className="text-[0.625rem] tracking-[0.3em] text-gold uppercase">Admin</span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {NAV.map((group) => {
          const items = group.items.filter((i) => !i.adminOnly || isAdmin(role));
          if (!items.length) return null;
          return (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel className="tracking-[0.2em] text-sidebar-foreground/50 uppercase">
                {group.label}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      {item.soon ? (
                        <SidebarMenuButton aria-disabled tooltip={`${item.label} (coming soon)`}>
                          <item.icon />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                      ) : (
                        <SidebarMenuButton asChild isActive={active(item.href)} tooltip={item.label}>
                          <Link
                            href={item.href}
                            aria-current={active(item.href) ? "page" : undefined}
                            onNavigate={() => setOpenMobile(false)}
                          >
                            <item.icon />
                            <span>{item.label}</span>
                          </Link>
                        </SidebarMenuButton>
                      )}
                      {item.soon && (
                        <SidebarMenuBadge className="text-[0.625rem] tracking-wider text-gold/70 uppercase">
                          Soon
                        </SidebarMenuBadge>
                      )}
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild tooltip="View store">
              <Link href="/" target="_blank" rel="noopener">
                <ExternalLink />
                <span>View store</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
