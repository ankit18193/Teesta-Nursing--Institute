import { checkAuth } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function GET(req:Request) {
  try {
    const user=await checkAuth(req);

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }
        
    const [leads, inquiry, notices, news, downloads, gallery, testimonials, courses, applications, newLeads, contactedLeads] =
      await Promise.all([
        prisma.lead.count(), prisma.inquiry.count({where:{convertedAt:null}}),
        prisma.notice.count(), prisma.news.count(), prisma.download.count(),
        prisma.gallery.count(), prisma.testimonial.count(), prisma.course.count(),
        prisma.application.count(), prisma.lead.count({where:{status:"NEW"}}),
        prisma.lead.count({where:{status:"CONTACTED"}})
      ]);
    return NextResponse.json({success:true,data:{leads,inquiry,notices,news,downloads,gallery,testimonials,courses,applications,totalLeads:leads,newLeads,contactedLeads}});
  } catch {
    console.error("GET STATS ERROR")
    return NextResponse.json(
      { success: false, message: "Something went wrong" },
      { status: 500 }
    );
  }
}