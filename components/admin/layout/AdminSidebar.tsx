"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FileText,
  LayoutDashboard,
  Bell,
  Newspaper,
  Download,
  Image,
  Star,
  Users,
  MessageSquare,
  Phone,
} from "lucide-react";

const navItems = [
  { name: "Account", href: "/admin/account", icon: Users },
  { name: "Courses", href: "/admin/courses", icon: FileText },
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Leads", href: "/admin/leads", icon: Users },
  { name: "Applications", href: "/admin/applications", icon: FileText },
  { name: "Inquiry", href: "/admin/inquiry", icon: MessageSquare },
  { name: "Notices", href: "/admin/notices", icon: Bell },
  { name: "News", href: "/admin/news", icon: Newspaper },
  { name: "Downloads", href: "/admin/downloads", icon: Download },
  { name: "Gallery", href: "/admin/gallery", icon: Image },
  { name: "Testimonials", href: "/admin/testimonials", icon: Star },
  { name: "Contact Us", href: "/admin/contact", icon: Phone },
  
];

export default function AdminSidebar() {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <aside className="w-full lg:w-[240px] lg:min-h-screen shrink-0
                      bg-white/80 backdrop-blur-md
                      border-r border-gray-200
                      shadow-sm flex flex-col">

      {/* 🔷 HEADER */}
      <div className="p-6 border-b border-gray-200">
        <h2 className="text-xl font-bold text-primary tracking-wide">
          Admin Panel
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          Control & manage content
        </p>
      </div>

      {/* 🔗 NAV */}
      <label className="lg:hidden block px-5 pb-4 text-sm font-medium">Admin section
        <select className="w-full mt-1 bg-white rounded-lg border p-2" value={pathname} onChange={e=>router.push(e.target.value)}>
          {navItems.map(item=><option key={item.href} value={item.href}>{item.name}</option>)}
        </select>
      </label>
      <nav className="hidden lg:flex flex-col p-4 gap-1 whitespace-nowrap">

        {navItems.map((item) => {
          const Icon = item.icon;

          // ✅ Better active detection (fixes nested routes issue)
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.name}
              href={item.href}
              className={`group shrink-0 flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium
                          transition-all duration-200
                          ${
                            isActive
                              ? "bg-primary/10 text-primary shadow-sm"
                              : "text-gray-600 hover:bg-gray-100 hover:text-gray-800"
                          }`}
            >
              {/* Icon */}
              <Icon
                size={18}
                className={`transition-transform duration-200
                  ${
                    isActive
                      ? "text-primary"
                      : "text-gray-400 group-hover:text-gray-600"
                  }
                  group-hover:scale-110
                `}
              />

              {/* Text */}
              <span>{item.name}</span>

              {/* Active dot */}
              {isActive && (
                <div className="ml-auto w-2 h-2 rounded-full bg-primary" />
              )}
            </Link>
          );
        })}

      </nav>

    </aside>
  );
}