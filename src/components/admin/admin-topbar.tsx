"use client";

import Link from "next/link";
import { ChevronDown, LogOut, Store, UserRound } from "lucide-react";
import { hardNavigate } from "@/lib/hard-navigate";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { signOut } from "@/lib/auth/client";
import { ROLE_LABEL, type Role } from "@/lib/auth/roles";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

export function AdminTopbar({ user }: { user: { name: string; email: string; role: Role } }) {
  async function onSignOut() {
    await signOut();
    toast.success("Signed out");
    hardNavigate("/login");
  }

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6">
      <SidebarTrigger className="-ml-1" aria-label="Toggle sidebar" />
      <span aria-hidden className="h-5 w-px bg-border" />
      <p className="font-display text-sm tracking-[0.2em] text-muted-foreground uppercase">Orvi Fashion</p>

      <div className="ml-auto flex items-center gap-2">
        <ThemeToggle />
        <DropdownMenu>
          <DropdownMenuTrigger className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <Avatar className="size-8">
              <AvatarFallback className="bg-navy text-xs font-semibold text-gold">{initials(user.name)}</AvatarFallback>
            </Avatar>
            <span className="hidden text-left leading-tight sm:grid">
              <span className="text-sm font-medium">{user.name}</span>
              <span className="text-[0.6875rem] tracking-wider text-muted-foreground uppercase">
                {ROLE_LABEL[user.role]}
              </span>
            </span>
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="grid">
              <span>{user.name}</span>
              <span className="truncate text-xs font-normal text-muted-foreground">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/account">
                <UserRound /> My account
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/">
                <Store /> Storefront
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={onSignOut}>
              <LogOut /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
