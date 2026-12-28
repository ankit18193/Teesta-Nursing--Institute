import { checkAuth } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

import { inquiry } from "@/lib/forms";
import { mutate } from "@/lib/content";
import type { Prisma } from "@prisma/client";

export function POST(req:Request){
  return mutate(req,inquiry,data=>prisma.inquiry.create({data,select:{id:true}}),true);
}

// GET ALL INQUIRIES (WITH SEARCH + PAGINATION)
export async function GET(req: Request) {
  try {
    if (!await checkAuth(req)) return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    const { searchParams } = new URL(req.url);

    const search = searchParams.get("search")?.trim().slice(0,150);
    const page = Number(searchParams.get("page")) || 1;
    const limit = Number(searchParams.get("limit")) || 10;

    if (!Number.isInteger(page)||page<1||page>100000||!Number.isInteger(limit)||limit<1||limit>100) return NextResponse.json({success:false,message:"Invalid pagination"},{status:400});
    const skip = (page - 1) * limit;

    // 🔍 FILTER
    const where: Prisma.InquiryWhereInput = {convertedAt:null};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
        { email: { contains: search, mode: "insensitive" } },
      ];
    }

    // 📦 DATA
    const inquiries = await prisma.inquiry.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ createdAt: "desc" },{id:"desc"}],
    });

    // 📊 TOTAL COUNT
    const total = await prisma.inquiry.count({ where });

    return NextResponse.json({
      success: true,
      data: inquiries,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch {
    console.error("GET INQUIRY ERROR:");
    return NextResponse.json(
      { success: false, message: "Something went wrong" },
      { status: 500 }
    );
  }
}