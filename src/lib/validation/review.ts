import { z } from "zod";

export const reviewSchema = z.object({
  productId: z.uuid(),
  rating: z.coerce.number().int().min(1, "Choose a star rating.").max(5),
  name: z.string().trim().min(2, "Please enter your name.").max(60),
  title: z.string().trim().max(80).optional(),
  comment: z.string().trim().min(10, "Please write at least a sentence (10+ characters).").max(1500),
});

export type ReviewInput = z.input<typeof reviewSchema>;
