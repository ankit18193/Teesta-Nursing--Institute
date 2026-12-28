import { prisma } from "@/lib/prisma";
import { news, mutate, run } from "@/lib/content";

export function GET() {
  return run(()=>prisma.news.findMany({orderBy:{id:"desc"}}));
}

export function POST(req:Request) {
  return mutate(req,news,data=>prisma.news.create({data}));
}
