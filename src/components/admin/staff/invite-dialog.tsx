"use client";

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/auth/form-field";
import { inviteStaff } from "@/server/actions/staff";
import { CopyLink } from "./copy-link";

const schema = z.object({
  email: z.email("Enter a valid email.").trim().toLowerCase(),
  role: z.enum(["staff", "admin"]),
});
type Values = z.infer<typeof schema>;

export function InviteDialog() {
  const [open, setOpen] = useState(false);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const { register, handleSubmit, control, formState, reset, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", role: "staff" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const res = await inviteStaff(values);
    if (!res.ok) {
      if (res.fieldErrors?.email) setError("email", { message: res.fieldErrors.email[0] });
      toast.error(res.error);
      return;
    }
    if (res.data.kind === "promoted") {
      toast.success(`${res.data.email} now has ${values.role} access`, {
        description: "They’ll need to sign in again.",
      });
      close(false);
    } else {
      setLink({ email: res.data.email, url: res.data.link });
    }
  });

  function close(next: boolean) {
    setOpen(next);
    if (!next) {
      reset();
      setLink(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        <Button className="h-10 rounded-full bg-navy px-5 text-ivory hover:bg-navy-raised">
          <UserPlus /> Invite member
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        {link ? (
          <>
            <DialogHeader>
              <DialogTitle>Invite ready</DialogTitle>
              <DialogDescription>
                Send this link to <strong className="text-foreground">{link.email}</strong> (for example on WhatsApp).
                It works once and expires in 7 days. For security it is only shown now.
              </DialogDescription>
            </DialogHeader>
            <CopyLink url={link.url} />
            <DialogFooter>
              <Button variant="outline" onClick={() => close(false)}>
                Done
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={onSubmit} noValidate className="grid gap-5">
            <DialogHeader>
              <DialogTitle>Invite a team member</DialogTitle>
              <DialogDescription>
                If they already have an Orvi account they get access straight away. Otherwise you’ll get a link to
                share.
              </DialogDescription>
            </DialogHeader>
            <FormField
              label="Email"
              type="email"
              autoComplete="off"
              error={formState.errors.email?.message}
              {...register("email")}
            />
            <div>
              <Label id="invite-role">Role</Label>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger aria-labelledby="invite-role" className="mt-2 h-12 w-full rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="staff">Staff: orders, products, customers</SelectItem>
                      <SelectItem value="admin">Admin: everything, including staff and settings</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={formState.isSubmitting} className="h-10 rounded-full px-5">
                {formState.isSubmitting && <Loader2 className="animate-spin" />} Send invite
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
