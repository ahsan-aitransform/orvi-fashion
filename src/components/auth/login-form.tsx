"use client";

import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { hardNavigate } from "@/lib/hard-navigate";
import { signIn } from "@/lib/auth/client";
import { isStaff, safeNextPath } from "@/lib/auth/roles";
import { FormField, goldButton } from "./form-field";

const schema = z.object({
  email: z.email("Please enter a valid email.").trim().toLowerCase(),
  password: z.string().min(1, "Please enter your password."),
});
type Values = z.infer<typeof schema>;

export function authErrorMessage(error: { status?: number; code?: string; message?: string }) {
  if (error.status === 429) return "Too many attempts. Please wait a minute and try again.";
  if (error.code === "INVALID_EMAIL_OR_PASSWORD") return "That email and password don’t match.";
  if (error.code?.includes("ALREADY_EXISTS")) return "An account with this email already exists. Try signing in.";
  if (error.code === "PASSWORD_TOO_SHORT") return "Please use at least 8 characters.";
  return error.message || "Something went wrong. Please try again.";
}

export function LoginForm() {
  const params = useSearchParams();
  const { register, handleSubmit, formState, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { email: "", password: "" },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async (values) => {
    const { data, error } = await signIn.email({ ...values, rememberMe: true });
    if (error) {
      const message = authErrorMessage(error);
      setError("root", { message });
      toast.error(message);
      return;
    }
    const staff = isStaff(data?.user.role);
    toast.success(`Welcome back, ${data?.user.name.split(" ")[0] ?? ""}`);
    hardNavigate(safeNextPath(params.get("next"), staff ? "/admin" : "/account"));
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5">
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <FormField
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      {errors.root && (
        <p role="alert" className="rounded-xl bg-sale-soft px-4 py-3 text-sm text-sale">
          {errors.root.message}
        </p>
      )}
      <button type="submit" disabled={isSubmitting} className={goldButton}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Sign in
      </button>
    </form>
  );
}
