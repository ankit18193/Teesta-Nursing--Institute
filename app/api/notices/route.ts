import { prisma } from "@/lib/prisma";
import { notices, mutate, run } from "@/lib/content";

export function GET() {
  return run(()=>prisma.notice.findMany({orderBy:{id:"desc"}}));
}

export function POST(req:Request) {
  return mutate(req,notices,data=>prisma.notice.create({data}));
}
