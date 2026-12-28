import { checkAuth } from "@/lib/admin";
import { inquiry } from "@/lib/forms";
import { fail,mutate,remove,run,type Context } from "@/lib/content";
import { prisma } from "@/lib/prisma";

export async function PATCH(req:Request,context:Context){
  const id=Number((await context.params).id);
  if(!Number.isSafeInteger(id)||id<1) return fail("Invalid ID");
  return mutate(req,inquiry,data=>prisma.inquiry.update({where:{id,convertedAt:null},data}));
}

export async function DELETE(req:Request,context:Context){
  const id=Number((await context.params).id);
  return remove(req,id,()=>prisma.inquiry.delete({where:{id},select:{id:true}}));
}

// Claim and convert in a single transaction, preserving the source record.
export async function POST(req:Request,context:Context){
  if(!await checkAuth(req)) return fail("Unauthorized",401);
  const id=Number((await context.params).id);
  if(!Number.isSafeInteger(id)||id<1) return fail("Invalid ID");
  return run(()=>prisma.$transaction(async tx=>{
    const {name,phone,email,message,course}=await tx.inquiry.update({
      where:{id,convertedAt:null},data:{convertedAt:new Date()}
    });
    return tx.lead.create({data:{name,phone,email,message,course}});
  }));
}
