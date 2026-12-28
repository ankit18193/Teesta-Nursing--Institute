import { readJson } from "@/lib/request";
import { checkAuth } from "./admin";
import { deleteImage, uploadImage, validImage, type MediaCollection as Collection } from "./cloudinary";
import { fail,run } from "./content";
import { prisma } from "./prisma";
import { testimonialSchema } from "./testimonial_validation";


export async function saveMedia(req:Request, collection:Collection, id?:number) {
  if (!await checkAuth(req)) return fail("Unauthorized",401);
  if (id!==undefined && (!Number.isSafeInteger(id)||id<1)) return fail("Invalid ID");
  if (Number(req.headers.get("content-length")) > 4250000) return fail("Image too large.",413);
  const body = await readJson(req,4250000);
  if (!body || typeof body!=="object") return fail("Invalid submission.");
  const parsed = testimonialSchema.safeParse(body);
  if (collection==="testimonials" && !parsed.success) return fail("Check name, course and message.");
  if ((collection==="gallery" || body.image) && !validImage(body.image)) return fail("Choose a JPEG, PNG or WebP image under 3 MB.");
  return run(async()=>{
    const old = !id ? null : collection==="gallery" ?
      await prisma.gallery.findUniqueOrThrow({where:{id}}) :
      await prisma.testimonial.findUniqueOrThrow({where:{id}});
    const asset = body.image ? await uploadImage(body.image, collection) : undefined;
    let saved;
    try {
      if (collection==="gallery" && asset) {
        saved = id ? await prisma.gallery.update({where:{id,imageId:old?.imageId ?? undefined},data:asset}) :
          await prisma.gallery.create({data:asset});
      } else {
        const data = {...testimonialSchema.parse(body),...asset};
        saved = id ? await prisma.testimonial.update({where:{id,imageId:old?.imageId},data}) :
          await prisma.testimonial.create({data});
      }
    } catch (error) {
      if (asset) await deleteImage(asset.imageId, collection);
      throw error;
    }
    if (asset && old?.imageId) {
      try { await deleteImage(old.imageId, collection); }
      catch { console.error("Old media requires cleanup",collection,old.id); }
    }
    return saved;
  });
}

export async function removeMedia(req:Request, collection:Collection, id:number) {
  if (!await checkAuth(req)) return fail("Unauthorized",401);
  if (!Number.isSafeInteger(id)||id<1) return fail("Invalid ID");
  return run(async()=>{
    const item = collection==="gallery" ? await prisma.gallery.findUniqueOrThrow({where:{id}}) : await prisma.testimonial.findUniqueOrThrow({where:{id}});
    if (item.imageId) await deleteImage(item.imageId, collection);
    if (collection==="gallery") await prisma.gallery.delete({where:{id,imageId:item.imageId!}});
    else await prisma.testimonial.delete({where:{id,imageId:item.imageId}});
    return {id};
  });
}
