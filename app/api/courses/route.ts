import { prisma } from "@/lib/prisma";
import { courses, mutate, run } from "@/lib/content";

export function GET() {
  return run(()=>prisma.course.findMany({orderBy:{id:"desc"}}));
}

export function POST(req:Request) {
  return mutate(req,courses,data=>prisma.course.create({data}));
}
