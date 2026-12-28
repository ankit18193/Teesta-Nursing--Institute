import { saveMedia } from "@/lib/media";
import { prisma } from "@/lib/prisma";
import { run } from "@/lib/content";

export function GET(){
  return run(()=>prisma.testimonial.findMany({orderBy:{id:"desc"},select:{id:true,image:true,name:true,message:true,course:true}}));
}
export function POST(req:Request){
  return saveMedia(req,"testimonials");
}
