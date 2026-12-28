import { prisma } from "@/lib/prisma";

export function convertInquiry(id:number) {
  return prisma.$transaction(async tx=>{
    const {name,phone,email,message,course}=await tx.inquiry.update({
      where:{id,convertedAt:null},data:{convertedAt:new Date()}
    });
    return tx.lead.create({data:{name,phone,email,message,course}});
  });
}
