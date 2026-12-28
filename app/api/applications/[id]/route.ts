import { stage } from "@/lib/forms";
import { mutate,remove,fail,type Context } from "@/lib/content";
import { prisma } from "@/lib/prisma";

export async function PATCH(req:Request,context:Context){
  const id = Number((await context.params).id);
  if (!Number.isSafeInteger(id)||id<1) return fail("Invalid ID");
  return mutate(req,stage,data=>prisma.application.update({where:{id},data}));
}

export async function DELETE(req:Request,context:Context){
  const id = Number((await context.params).id);
  return remove(req,id,()=>prisma.application.delete({where:{id},select:{id:true}}));
}
