import { readJson } from "@/lib/request";
import { limited } from "./rateLimit";
import { z } from "zod";
import { checkAuth } from "./admin";
import { Prisma } from "@prisma/client";

const title = z.string().trim().min(1).max(180);
const text = z.string().trim().min(1).max(12000);
const url = z.string().trim().url().max(2048).startsWith("https://");
const optionalUrl = z.union([url,z.literal("")]).optional();
export const news = z.object({title, description:text, image:optionalUrl, pdf:optionalUrl});
export const downloads = z.object({title,url});
export const contact = z.object({address:text,phone:z.string().trim().regex(/^[+0-9 ()|-]{7,60}$/),email:z.string().trim().email()});
export const courses = z.object({title,duration:z.string().trim().max(100).optional(),description:z.string().trim().max(12000).optional(),eligibility:z.string().trim().max(5000).optional()});
export const notices = z.object({title,content:text});
export type Context = {params: Promise<{id:string}>};
export function fail(message:string,status=400) {
  return Response.json({success:false,message},{status});
}
export async function run(action:()=>Promise<unknown>) {
  try { return Response.json({success:true,data:await action()}); }
  catch (error) {
    if (error && typeof error==="object" && "http_code" in error) {
      if (error.http_code===403 || error.http_code===401) return fail("Media service denied this operation. Check the Cloudinary key permissions.",502);
      return fail("Media service unavailable. Retry later.",502);
    }
    if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==="P2025") return fail("Record not found.",404);
    return fail("Could not complete this request.",500);
  }
}
export async function mutate<T>(req:Request, schema:z.ZodType<T>, action:(data:T)=>Promise<unknown>, publicForm=false) {
  if (!publicForm && !await checkAuth(req)) return fail("Unauthorized",401);
  const parsed = schema.safeParse(await readJson(req));
  if (!parsed.success) return fail("Check "+(parsed.error.issues[0]?.path.join(".") || "the form")+" and retry.");
  if (publicForm && limited("form:"+String((parsed.data as {phone:string}).phone).replace(/\D/g,""),5,300000)) return fail("Please wait before resubmitting.",429);
  return run(()=>action(parsed.data));
}
export async function remove(req:Request, id:number, action:()=>Promise<unknown>) {
  if(!await checkAuth(req)) return fail("Unauthorized",401);
  if(!Number.isSafeInteger(id)||id<1) return fail("Invalid ID");
  return run(action);
}
