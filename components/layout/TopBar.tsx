"use client";
import { useContact } from "@/components/common/ContactProvider";

import { Phone, Mail } from "lucide-react";
import SocialLinks from "./SocialLinks";
import Link from "next/link";

export default function TopBar() {
  const contact = useContact();
  return (
    <div className="w-full bg-primary text-white text-[13px]">
      <div className="w-full border-b border-white/10 px-4 py-5 sm:px-6 sm:py-6 md:mx-auto md:flex md:min-h-11 md:flex-wrap md:gap-x-3 md:gap-y-2 md:max-w-7xl md:items-center md:justify-between md:px-8 md:py-0">

        {/* LEFT */}
        <div className="flex flex-col items-center gap-3 text-center sm:gap-4 md:flex-row md:items-center md:gap-6 md:text-left">
          <div className="flex items-center gap-2 leading-none">
            <Phone size={14} />
            <span>{contact.phone}</span>
          </div>

          <div className="flex items-center gap-2 leading-none">
            <Mail size={14} />
            <span>{contact.email}</span>
          </div>
        </div>

        {/* RIGHT */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-3 md:mt-0 lg:gap-5">
          <SocialLinks compact />
          <Link
            href="/resources/application"
            className="rounded-md bg-[#2EA9DF] px-5 py-2 font-semibold text-white shadow-sm transition duration-200 hover:scale-105 hover:bg-[#4FC3F7] hover:shadow-md md:bg-white md:px-4 md:py-1.5 md:text-primary"
          >
            Apply Now
          </Link>
        </div>

      </div>
    </div>
  );
}