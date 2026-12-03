"use client";

import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { hardNavigate } from "@/lib/hard-navigate";
import { signUp } from "@/lib/auth/client";
import { safeNextPath } from "@/lib/auth/roles";
import { normalizePkPhone } from "@/lib/phone";
import { FormField, goldButton } from "./form-field";
import { authErrorMessage } from "./login-form";

const schema = z
  .object({
    name: z.string().trim().min(2, "Please enter your name.").max(80),
    email: z.email("Please enter a valid email.").trim().toLowerCase(),
    phone: z
      .string()
      .trim()
      .refine((v) => v === "" || normalizePkPhone(v) !== null, "Enter a Pakistani mobile number, e.g. 0300 1234567."),
    password: z.string().min(8, "Use at least 8 characters.").max(128),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords don’t match." });
type Values = z.infer<typeof schema>;

export function RegisterForm() {
  const params = useSearchParams();
  const { register, handleSubmit, formState, setError } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", phone: "", password: "", confirm: "" },
  });
  const { errors, isSubmitting } = formState;

  const onSubmit = handleSubmit(async ({ name, email, phone, password }) => {
    const { error } = await signUp.email({
      name,
      email,
      password,
      phone: phone ? (normalizePkPhone(phone) ?? undefined) : undefined,
    });
    if (error) {
      const message = authErrorMessage(error);
      setError("root", { message });
      toast.error(message);
      return;
    }
    toast.success("Welcome to Orvi Fashion", { description: "Your account is ready." });
    hardNavigate(safeNextPath(params.get("next"), "/account"));
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5 sm:grid-cols-2">
      <FormField
        label="Full name"
        autoComplete="name"
        error={errors.name?.message}
        className="sm:col-span-2"
        {...register("name")}
      />
      <FormField
        label="Email"
        type="email"
        autoComplete="email"
        inputMode="email"
        error={errors.email?.message}
        {...register("email")}
      />
      <FormField
        label="Mobile (optional)"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        placeholder="0300 1234567"
        error={errors.phone?.message}
        hint="Links your orders to your account."
        {...register("phone")}
      />
      <FormField
        label="Password"
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        hint="At least 8 characters."
        {...register("password")}
      />
      <FormField
        label="Confirm password"
        type="password"
        autoComplete="new-password"
        error={errors.confirm?.message}
        {...register("confirm")}
      />
      {errors.root && (
        <p role="alert" className="rounded-xl bg-sale-soft px-4 py-3 text-sm text-sale sm:col-span-2">
          {errors.root.message}
        </p>
      )}
      <button type="submit" disabled={isSubmitting} className={`${goldButton} sm:col-span-2`}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
        Create account
      </button>
    </form>
  );
}
