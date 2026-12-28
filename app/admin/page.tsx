"use client";

import { useEffect, useState } from "react";
import api from "@/lib/api";
import Link from "next/link";
import {
  FileText,
  Newspaper,
  Download,
  Star,
  Image,
  Bell,
  Users,
  MessageSquare,
} from "lucide-react";


export default function AdminDashboard() {
  const [counts,setCounts] = useState<Record<string,number>>({});
  const [error,setError] = useState(false);
  useEffect(()=>{
    api.get("/dashboard/stats").then(res=>setCounts(res.data.data)).catch(()=>setError(true));
  },[]);
  if(error) return <p role="alert">Cannot load dashboard totals. Refresh to retry.</p>;
  const data = [
    { title:"Applications", icon:FileText, href:"/admin/applications" },
    { title:"Courses", icon:FileText, href:"/admin/courses" },
    { title: "Leads", icon: Users, href: "/admin/leads" },
    { title: "Enquiry", icon: MessageSquare, href: "/admin/inquiry" },
    { title: "Total Notices", icon: Bell, href: "/admin/notices" },
    { title: "News Posts", icon: Newspaper, href: "/admin/news" },
    { title: "Downloads", icon: Download, href: "/admin/downloads" },
    { title: "Gallery", icon: Image, href: "/admin/gallery" },
    { title: "Testimonials", icon: Star, href: "/admin/testimonials" },
  ];

  return (
    <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">

      {data.map((item, i) => {
        const Icon = item.icon;

        return (
          <Link key={i} href={item.href}>

            <div
              className="group bg-white rounded-2xl p-6 shadow-sm border border-gray-200
                         hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer"
            >

              {/* Top Section */}
              <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-gray-500 font-medium">
                  {item.title}
                </p>

                <div className="p-2 rounded-lg bg-primary/10 text-primary group-hover:scale-110 transition">
                  <Icon size={18} />
                </div>
              </div>

              {/* Value */}
              <h2 className="text-3xl font-bold text-gray-800">
                {counts[item.href.split("/")[2]] ?? "…"}
              </h2>

              {/* Bottom line */}
              <div className="mt-4 h-1 w-10 bg-primary rounded-full group-hover:w-16 transition-all duration-300" />

            </div>

          </Link>
        );
      })}

    </div>
  );
}