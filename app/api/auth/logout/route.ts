import { checkAuth } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { sessionName, sessionOptions } from "@/lib/auth";

export async function POST(req: Request) {
  const admin = await checkAuth(req);
  if (admin) await prisma.admin.updateMany({ where: { id: admin.id, sessionVersion: admin.sessionVersion }, data: { sessionVersion: { increment: 1 } } });
  const response = NextResponse.json({ success: true });
  response.cookies.set(sessionName, "", { ...sessionOptions, maxAge: 0 });
  return response;
}
