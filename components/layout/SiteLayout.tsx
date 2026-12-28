"use client";
import { usePathname } from "next/navigation";
import { ContactProvider } from "@/components/common/ContactProvider";
import Navbar from "./Navbar";
import TopBar from "./TopBar";
import Footer from "./Footer";
import CTASection from "@/components/sections/CTASection";

export default function SiteLayout({children}:{children:React.ReactNode}){
  const path=usePathname();
  if(path==="/admin"||path.startsWith("/admin/")) return <>{children}</>;
  return <ContactProvider>
    <TopBar/>
    <Navbar/>
    {children}
    <CTASection/>
    <Footer/>
  </ContactProvider>
}
