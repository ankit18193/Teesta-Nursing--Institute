import { z } from "zod";

export const name = z.string().trim().min(1).max(120);
export const phone = z.string().trim().max(32).regex(/^\+?[0-9 ()-]+$/).refine(s=>/^\d{10,15}$/.test(s.replace(/\D/g,"")));
const email = z.string().trim().email().max(254);
export const application = z.object({name, phone, email, course:name, address:z.string().trim().min(1).max(1000)});
export const inquiry = z.object({
  name,phone,email:email.or(z.literal("")).nullish(),
  course:z.string().trim().max(120).nullish(),
  message:z.string().trim().max(4000).nullish()
});
export const stage = z.object({status:z.enum(["Received","Reviewing","Accepted","Declined"])});
