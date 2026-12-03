"use client";

import { useId } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name."),
  email: z.email("Please enter a valid email."),
  subject: z.string().trim().min(3, "What is this about?"),
  message: z.string().trim().min(10, "Please write at least 10 characters."),
});
type Values = z.infer<typeof schema>;

export function ContactForm() {
  const uid = useId();
  const { register, handleSubmit, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", subject: "", message: "" },
  });
  const { errors, isSubmitting } = formState;

  // UI only: connect to your email service or a Server Action.
  const onSubmit = handleSubmit(async () => {
    await new Promise((r) => setTimeout(r, 600));
    reset();
    toast.success("Message sent", { description: "Thank you, we’ll get back to you within one working day." });
  });

  const fields = [
    { name: "name" as const, label: "Name", autoComplete: "name" },
    { name: "email" as const, label: "Email", autoComplete: "email", type: "email" },
  ];

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5 sm:grid-cols-2">
      {fields.map((f) => (
        <div key={f.name}>
          <Label htmlFor={`${uid}-${f.name}`}>{f.label}</Label>
          <Input
            id={`${uid}-${f.name}`}
            type={f.type ?? "text"}
            autoComplete={f.autoComplete}
            aria-invalid={!!errors[f.name]}
            aria-describedby={errors[f.name] ? `${uid}-${f.name}-err` : undefined}
            {...register(f.name)}
            className="mt-2 h-12 rounded-xl bg-background"
          />
          {errors[f.name] && (
            <p id={`${uid}-${f.name}-err`} className="mt-1.5 text-xs text-sale">
              {errors[f.name]?.message}
            </p>
          )}
        </div>
      ))}
      <div className="sm:col-span-2">
        <Label htmlFor={`${uid}-subject`}>Subject</Label>
        <Input
          id={`${uid}-subject`}
          aria-invalid={!!errors.subject}
          aria-describedby={errors.subject ? `${uid}-subject-err` : undefined}
          {...register("subject")}
          className="mt-2 h-12 rounded-xl bg-background"
        />
        {errors.subject && (
          <p id={`${uid}-subject-err`} className="mt-1.5 text-xs text-sale">
            {errors.subject.message}
          </p>
        )}
      </div>
      <div className="sm:col-span-2">
        <Label htmlFor={`${uid}-message`}>Message</Label>
        <Textarea
          id={`${uid}-message`}
          rows={6}
          aria-invalid={!!errors.message}
          aria-describedby={errors.message ? `${uid}-message-err` : undefined}
          {...register("message")}
          className="mt-2 rounded-xl bg-background"
        />
        {errors.message && (
          <p id={`${uid}-message-err`} className="mt-1.5 text-xs text-sale">
            {errors.message.message}
          </p>
        )}
      </div>
      <Button
        type="submit"
        disabled={isSubmitting}
        className={cn("h-12 rounded-full px-9 tracking-[0.18em] uppercase sm:col-span-2 sm:w-fit")}
      >
        {isSubmitting ? "Sending…" : "Send message"}
      </Button>
    </form>
  );
}
