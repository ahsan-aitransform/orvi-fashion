"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Loader2, UserMinus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { setUserRole } from "@/server/actions/staff";
import { formatDate } from "@/lib/format";
import type { Role } from "@/lib/auth/roles";

type Member = { id: string; name: string; email: string; role: Role; createdAt: Date };

export function TeamTable({ members, currentUserId }: { members: Member[]; currentUserId: string }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-card shadow-soft ring-1 ring-border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pl-5">Member</TableHead>
            <TableHead>Role</TableHead>
            <TableHead className="hidden md:table-cell">Joined</TableHead>
            <TableHead className="pr-5 text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((m) => (
            <MemberRow key={m.id} member={m} isSelf={m.id === currentUserId} />
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function MemberRow({ member, isSelf }: { member: Member; isSelf: boolean }) {
  const [pending, start] = useTransition();
  const [role, setRole] = useState(member.role);

  function change(next: Role) {
    const previous = role;
    setRole(next);
    start(async () => {
      const res = await setUserRole({ userId: member.id, role: next });
      if (!res.ok) {
        setRole(previous);
        toast.error(res.error);
        return;
      }
      toast.success(
        next === "customer"
          ? `${member.name} was removed from the team`
          : `${member.name} is now ${next === "admin" ? "an admin" : "staff"}`,
        { description: "They’ve been signed out so the change applies now." },
      );
    });
  }

  return (
    <TableRow>
      <TableCell className="pl-5">
        <div className="font-medium">
          {member.name}{" "}
          {isSelf && (
            <Badge variant="secondary" className="ml-1.5">
              You
            </Badge>
          )}
        </div>
        <div className="text-xs text-muted-foreground">{member.email}</div>
      </TableCell>
      <TableCell>
        {isSelf ? (
          <span className="text-sm capitalize">{role}</span>
        ) : (
          <Select value={role} onValueChange={(v) => change(v as Role)} disabled={pending}>
            <SelectTrigger aria-label={`Role for ${member.name}`} className="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="staff">Staff</SelectItem>
              <SelectItem value="admin">Admin</SelectItem>
            </SelectContent>
          </Select>
        )}
      </TableCell>
      <TableCell className="hidden text-sm text-muted-foreground md:table-cell">
        {formatDate(member.createdAt)}
      </TableCell>
      <TableCell className="pr-5 text-right">
        {!isSelf && (
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            className="text-sale hover:bg-sale-soft hover:text-sale"
            onClick={() => {
              if (confirm(`Remove ${member.name} from the team? Their account stays, as a customer.`))
                change("customer");
            }}
          >
            {pending ? <Loader2 className="animate-spin" /> : <UserMinus />} Remove
          </Button>
        )}
      </TableCell>
    </TableRow>
  );
}
