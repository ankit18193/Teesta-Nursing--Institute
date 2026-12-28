import { z } from "zod";
export const testimonialSchema=z.object({
  name:z.string().trim().min(1).max(120),
  course:z.string().trim().max(150).optional(),
  message:z.string().trim().min(1).max(4000)
});
