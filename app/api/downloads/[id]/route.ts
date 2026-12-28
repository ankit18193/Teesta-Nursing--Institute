import { prisma } from "@/lib/prisma";
import { downloads, mutate, remove, fail, run, type Context } from "@/lib/content";

export async function GET(_req:Request,context:Context) {
  const id = Number((await context.params).id);
  if (!Number.isSafeInteger(id)||id<1) return fail("Invalid ID");
  return run(()=>prisma.download.findUniqueOrThrow({where:{id}}));
}

export async function PATCH(req:Request,context:Context) {
  const id = Number((await context.params).id);
  if (!Number.isSafeInteger(id)||id<1) return fail("Invalid ID");
  return mutate(req,downloads,data=>prisma.download.update({where:{id},data}));
}

export async function DELETE(req:Request,context:Context) {
  const id = Number((await context.params).id);
  return remove(req,id,()=>prisma.download.delete({where:{id},select:{id:true}}));
}
