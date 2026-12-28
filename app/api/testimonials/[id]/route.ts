import { saveMedia, removeMedia } from "@/lib/media";
import type { Context } from "@/lib/content";

export async function PATCH(req:Request,context:Context){
  return saveMedia(req,"testimonials",Number((await context.params).id));
}
export async function DELETE(req:Request,context:Context){
  return removeMedia(req,"testimonials",Number((await context.params).id));
}
