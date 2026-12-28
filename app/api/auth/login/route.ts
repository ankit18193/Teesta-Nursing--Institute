import { readJson } from "@/lib/request";
import { limited } from "@/lib/rateLimit";
import { sessionName, sessionOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import bcrypt from 'bcrypt';
import { generateToken } from "@/lib/jwt";
// POST → Admin login
export async function POST(req: Request) {
  try {
    const body = await readJson(req,4096) ?? {};
    const { email, password } = body;

    if (typeof email !== "string" || !email.trim() || email.length>254 || typeof password !== "string" || !password || Buffer.byteLength(password)>72) {
      return NextResponse.json(
        { success: false, message: "Email and password required" },
        { status: 400 }
      );
    }

    if (limited("login:"+email.trim().toLowerCase(),10,300000)) return NextResponse.json({success:false,message:"Please wait five minutes before retrying."},{status:429});
    const admin = await prisma.admin.findUnique({
      where: { email: email.trim() },
    });

    if (!admin) {
      return NextResponse.json(
        { success: false, message: "Invalid credentials" },
        { status: 401 }
      );
    }

    const isMatch = await bcrypt.compare(password, admin.password);

    if (!isMatch) {
      return NextResponse.json(
        { success: false, message: "Invalid credentials" },
        { status: 401 }
      );
    }

     const token = generateToken({
      id: admin.id,
      version: admin.sessionVersion,
      email: admin.email,
    });

    const response = NextResponse.json({ success: true });
    response.cookies.set(sessionName, token, { ...sessionOptions, maxAge: 8 * 3600 });
    return response;
  } catch {
    console.error("LOGIN ERROR")
    return NextResponse.json(
      { success: false, message: "Something went wrong" },
      { status: 500 }
    );
  }
}