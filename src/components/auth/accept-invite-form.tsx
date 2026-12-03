"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { hardNavigate } from "@/lib/hard-navigate";
import { acceptInvite } from "@/server/actions/staff";
import { FormField, goldButton } from "./form-field";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(80),
  password: z.string().min(8, "Use at least 8 characters.").max(128),
});

export function AcceptInviteForm({
  token,
  email,
  needsAccount,
}: {
  token: string;
  email: string;
  needsAccount: boolean;
}) {
  const { register, handleSubmit, formState, setError } = useForm<z.infer<typeof schema>>({
    // Existing accounts only confirm, so the name/password rules apply to new accounts only.
    resolver: needsAccount ? zodResolver(schema) : undefined,
    defaultValues: { name: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    const res = await acceptInvite(needsAccount ? { token, ...values } : { token });
    if (!res.ok) {
      setError("root", { message: res.error });
      toast.error(res.error);
      return;
    }
    if (res.data.signInAgain) {
      toast.success("Access granted", { description: "Please sign in again to open the admin." });
      hardNavigate("/login?next=/admin");
    } else {
      toast.success("Welcome to the team!");
      hardNavigate("/admin");
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <FormField label="Email" value={email} readOnly disabled />
      {needsAccount && (
        <>
          <FormField
            label="Full name"
            autoComplete="name"
            error={formState.errors.name?.message}
            {...register("name")}
          />
          <FormField
            label="Choose a password"
            type="password"
            autoComplete="new-password"
            hint="At least 8 characters."
            error={formState.errors.password?.message}
            {...register("password")}
          />
        </>
      )}
      {formState.errors.root && (
        <p role="alert" className="rounded-xl bg-sale-soft px-4 py-3 text-sm text-sale">
          {formState.errors.root.message}
        </p>
      )}
      <button type="submit" disabled={formState.isSubmitting} className={goldButton}>
        {formState.isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {needsAccount ? "Create account & join" : "Accept invite"}
      </button>
    </form>
  );
}
