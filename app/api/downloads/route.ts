import { prisma } from "@/lib/prisma";
import { downloads, mutate, run } from "@/lib/content";

export function GET() {
  return run(()=>prisma.download.findMany({orderBy:{id:"desc"}}));
}

export function POST(req:Request) {
  return mutate(req,downloads,data=>prisma.download.create({data}));
}
