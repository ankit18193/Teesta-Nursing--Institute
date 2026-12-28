import { limited } from "@/lib/rateLimit";
import { readJson } from "@/lib/request";
import { checkAuth } from "@/lib/admin";
import { sessionName, sessionOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import { z } from "zod";

const credentials = z.object({
  email: z.string().trim().email().max(254),
  current: z.string().min(1).max(72),
  password: z.string().min(12).refine(value => Buffer.byteLength(value) <= 72)
});

export async function PATCH(req: Request) {
  const user = await checkAuth(req);
  if (!user) return NextResponse.json({message:"Sign in first."},{status:401});
  if (limited("change:"+user.id,8,300000)) return NextResponse.json({message:"Please wait before retrying."},{status:429});
  const result = credentials.safeParse(await readJson(req,4096));
  if (!result.success) return NextResponse.json({message:"Use a valid email and at least 12 characters, up to 72 bytes."},{status:400});
  const {email,current,password} = result.data;
  const admin = await prisma.admin.findUnique({where:{id:user.id}});
  if (!admin || !(await bcrypt.compare(current,admin.password))) {
    return NextResponse.json({message:"Check your current password."},{status:403});
  }
  try {
    await prisma.admin.update({where:{id:admin.id,password:admin.password}, data:{email,sessionVersion:{increment:1},password:await bcrypt.hash(password,12)}});
    const response = NextResponse.json({success:true});
    response.cookies.set(sessionName,"",{...sessionOptions,maxAge:0});
    return response;
  } catch {
    return NextResponse.json({message:"Could not update this account. Check the email and retry."},{status:409});
  }
}
