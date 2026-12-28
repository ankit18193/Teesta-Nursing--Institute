import { readJson } from "@/lib/request";
import type { Prisma } from "@prisma/client";
import { checkAuth } from "@/lib/admin";
import { leadSchema } from "@/lib/lead_validation";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { LeadStatus } from "@prisma/client";


// POST → Create Lead
export async function POST(req: Request) {
  try {
    if (!await checkAuth(req)) return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    const body = await readJson(req);

    const parsed = leadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid input",
          error:parsed.error.issues[0]?.message
        },
        { status: 400 }
      );
    }
    const { name, phone,email,course, message, status } = parsed.data;

    if (!name || !phone) {
      return NextResponse.json(
        { success: false, message: "Name and phone are required" },
        { status: 400 }
      );
    }

    const lead = await prisma.lead.create({
      data: {
        name:name.trim(),
        email,
        phone:phone.trim(),
        course:course?.trim() || null,
        message:message?.trim() || null,
        status: status ?? LeadStatus.NEW,
      },
    });

    return NextResponse.json({
      success: true,
      data:{
          id: lead.id,
          name: lead.name,  
          phone: lead.phone,
          course: lead.course,
          message: lead.message,
          status: lead.status,
          createdAt: lead.createdAt,
      },
      message: "Lead created",
    },
    {status:201}
  );
  } catch {
    console.error("CREATE LEAD ERROR:");
    return NextResponse.json(
      { success: false, message: "Something went wrong" },
      { status: 500 }
    );
  }
}

// GET → Get all leads
export async function GET(req: Request) {
  try {
    const user=await checkAuth(req);

    if(!user){
      return NextResponse.json(
        {success:false, message:"Unauthorized"},
        {status: 401}
      )
    }

    const { searchParams } = new URL(req.url);

    const status = searchParams.get("status");
    const search = searchParams.get("search")?.trim().slice(0,150);
    const page = Number(searchParams.get("page")) || 1;
    const limit = Number(searchParams.get("limit")) || 10;

    if (!Number.isInteger(page)||page<1||page>100000||!Number.isInteger(limit)||limit<1||limit>100) return NextResponse.json({success:false,message:"Invalid pagination"},{status:400});
    const skip = (page - 1) * limit;

    // Build filter
    const where: Prisma.LeadWhereInput = {};

    if (status) {
      if (!Object.values(LeadStatus).includes(status as LeadStatus)) return NextResponse.json({success:false,message:"Invalid status"},{status:400});
      where.status = status as LeadStatus;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
        { course: { contains: search, mode: "insensitive" } },
      ];
    }

    const leads = await prisma.lead.findMany({
      where,
      orderBy: [{ createdAt: "desc" },{id:"desc"}],
      skip,
      take: limit,
    });

    const total = await prisma.lead.count({ where });

    return NextResponse.json({
      success: true,
      data: leads,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch {
    console.error("GET LEADS ERROR:");
    return NextResponse.json(
      { success: false, message: "Something went wrong" },
      { status: 500 }
    );
  }
}