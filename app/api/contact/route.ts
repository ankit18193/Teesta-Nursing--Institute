import { prisma } from "@/lib/prisma";
import { contact, mutate, run } from "@/lib/content";

export function GET() {
  return run(()=>prisma.contact.findMany({orderBy:{id:"desc"},take:1}));
}

export function POST(req:Request) {
  return mutate(req,contact,data=>prisma.contact.upsert({where:{id:1},create:data,update:data}));
}
