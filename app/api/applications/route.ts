import { application } from "@/lib/forms";
import { checkAuth } from "@/lib/admin";
import { mutate,run,fail } from "@/lib/content";
import { prisma } from "@/lib/prisma";

export function POST(req:Request){
  return mutate(req,application,data=>prisma.application.create({data,select:{id:true}}),true);
}

export async function GET(req:Request){
  if(!await checkAuth(req)) return fail("Unauthorized",401);
  const page = Number(new URL(req.url).searchParams.get("page") || 1);
  if (!Number.isInteger(page)||page<1||page>100000) return fail("Invalid page");
  return run(()=>prisma.application.findMany({orderBy:{id:"desc"},take:20,skip:(page-1)*20}));
}
