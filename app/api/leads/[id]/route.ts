import { prisma } from "@/lib/prisma";
import { type Context,fail,mutate,remove } from "@/lib/content";
import { leadSchema } from "@/lib/lead_validation";

export async function PATCH(req:Request,context:Context) {
  const id=Number((await context.params).id);
  if (!Number.isSafeInteger(id)||id<1) return fail("Invalid ID");
  return mutate(req,leadSchema.partial().strict().refine(data=>Object.keys(data).length>0),
    data=>prisma.lead.update({where:{id},data}));
}

export async function DELETE(req:Request,context:Context) {
  const id=Number((await context.params).id);
  return remove(req,id,()=>prisma.lead.delete({where:{id},select:{id:true}}));
}
