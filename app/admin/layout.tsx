"use client";

import AdminProtected from "@/components/AdminProtected";
import AdminSidebar from "@/components/admin/layout/AdminSidebar";
import AdminHeader from "@/components/admin/layout/AdminHeader";
import { usePathname } from "next/navigation";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname=usePathname();

    if (pathname.startsWith("/admin/login")) {
    return <>{children}</>;
  }

  return (
    <AdminProtected>
    <div className="flex flex-col lg:flex-row min-h-screen bg-gray-100">
      <AdminSidebar />
      <div className="min-w-0 flex-1 flex flex-col">
        <AdminHeader />
        <main className="p-3 md:p-6 overflow-x-auto">{children}</main>
      </div>
    </div>
    </AdminProtected>
  );
}