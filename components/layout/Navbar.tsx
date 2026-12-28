"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronDown, Menu, X } from "lucide-react";

const navLinks = [
  { name: "Home", href: "/" },
  {
    name: "About Us",
    href: "/about",
    dropdown: [
      { name: "Our Institutions", href: "/about/institutions" },
      { name: "Chairman’s Desk", href: "/about/chairman" },
      { name: "Leadership", href: "/about/leadership" },
      { name: "Administration", href: "/about/administration" },
      { name: "Vision & Mission", href: "/about/vision" },
    ],
  },
  {
    name: "Programmes",
    href: "/courses",
    dropdown: [
      { name: "All courses", href: "/courses" },
      { name: "GNM", href: "/courses/gnm" },
      { name: "B.Sc.", href: "/courses/bsc" },
      { name: "B Pharma", href: "/courses/bpharma" },
      { name: "D Pharma", href: "/courses/dpharma" },
    ],
  },
  {
    name: "Resources",
    href: "/resources",
    dropdown: [
      { name: "News & Events", href: "/resources/news" },
      { name: "Alumni", href: "/resources/alumni" },
      { name: "Application Form", href: "/resources/application" },
      { name: "Prospectus", href: "/resources/prospectus" },
    ],
  },
  {
    name: "Life@Teesta",
    href: "/life",
    dropdown: [
      { name: "Campus Life", href: "/life/campus" },
      { name: "Hostel Life", href: "/life/hostel" },
      { name: "Our Facilities", href: "/life/facility" },
      { name: "Our Gallery", href: "/life/gallery" },
      { name: "Transportation", href: "/life/transport" },
      { name: "Our Placement", href: "/life/placement" },
    ],
  },
  { name: "Hospitals", href: "/hospitals" },
  { name: "Contact Us", href: "/contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [mobileDropdown, setMobileDropdown] = useState<string | null>(null);
  const [desktopDropdown, setDesktopDropdown] = useState<string | null>(null);

  function closeMenus() {
    setDesktopDropdown(null);
    setMobileDropdown(null);
    setOpen(false);
  }

  return (
    <nav className="bg-white shadow-md border-b border-gray-200 sticky top-0 z-50">

      {/* 🔥 FIXED: removed fixed height + responsive padding */}
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-2 md:px-8 md:py-2">

        {/* LEFT → LOGO + NAME */}
        <div className="ml-0 flex min-w-0 items-center gap-2 sm:gap-3 md:gap-5 lg:flex-none">

          {/* 🔥 FIXED: responsive logo */}
          <Link href="/" aria-label="Teesta home" onClick={closeMenus}>
          <Image
            src="/images/navbar/Untitled.png"
            alt="Teesta Group of Institution"
            width={2303}
            height={944}
            priority
            className="object-contain flex-shrink-0

  h-[64px]
  sm:h-[80px]
  md:h-[96px]
  lg:h-[110px]
  xl:h-[135px]

  w-auto"
          />
          </Link>



        </div>

        {/* RIGHT → NAV LINKS (desktop only) */}
        <div className="hidden lg:flex items-center gap-1 ml-auto text-[15px] font-medium pr-4">

          {navLinks.map((link) => (
            <div
              key={link.name}
              className="relative py-2"
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") {
                  setDesktopDropdown(link.dropdown ? link.name : null);
                }
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === "mouse") setDesktopDropdown(null);
              }}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) {
                  setDesktopDropdown(current => current === link.name ? null : current);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape" && desktopDropdown === link.name) {
                  setDesktopDropdown(null);
                  event.currentTarget.querySelector("button")?.focus();
                }
              }}
            >

              {link.dropdown ? (
                <button
                  type="button"
                  aria-expanded={desktopDropdown === link.name}
                  aria-controls={`nav-${link.href.slice(1)}`}
                  onClick={() => setDesktopDropdown(current => current === link.name ? null : link.name)}
                  className="flex items-center gap-1 px-3 py-2 rounded-full text-primary whitespace-nowrap"
                >
                  {link.name}
                  <ChevronDown size={16} />
                </button>
              ) : (
                <Link
                  href={link.href}
                  className="flex items-center gap-1 px-3 py-2 rounded-full text-primary whitespace-nowrap hover:bg-primary hover:text-white transition duration-200"
                >
                  {link.name}
                </Link>
              )}

              {/* DROPDOWN */}
              {link.dropdown && (
                <div
                  id={`nav-${link.href.slice(1)}`}
                  hidden={desktopDropdown !== link.name}
                  className="absolute left-0 top-full z-50 w-56 pt-1"
                >
                  <div className="overflow-hidden rounded-md bg-white shadow-lg">
                    {link.dropdown.map((item) => (
                      <Link
                        key={item.name}
                        href={item.href}
                        onClick={closeMenus}
                        className="block px-4 py-2 text-primary hover:bg-primary/90 hover:text-white focus-visible:bg-primary/90 focus-visible:text-white"
                      >
                        {item.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* 🔥 NEW: MOBILE MENU BUTTON */}
        <div className="ml-3 flex items-center lg:hidden">
          {open ? (
            <button
              type="button"
              aria-label="Close menu"
              onClick={closeMenus}
              className="rounded-md p-1 text-primary transition hover:bg-primary/10"
            >
              <X className="h-6 w-6 cursor-pointer" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setOpen(true)}
              className="rounded-md p-1 text-primary transition hover:bg-primary/10"
            >
              <Menu className="h-6 w-6 cursor-pointer" />
            </button>
          )}
        </div>

      </div>

      {/* 🔥 NEW: MOBILE MENU */}
      {open && (
        <div className="max-h-[65vh] overflow-y-auto border-t bg-white px-4 pb-4 lg:hidden">
          <div className="flex flex-col">
            {navLinks.map((link) => (
              <div key={link.name} className="border-b border-gray-200">
                {link.dropdown ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={mobileDropdown === link.name}
                      onClick={() =>
                        setMobileDropdown((prev) => (prev === link.name ? null : link.name))
                      }
                      className="flex w-full items-center justify-between py-3 text-left text-primary"
                    >
                      <span>{link.name}</span>
                      <ChevronDown
                        size={16}
                        className={`transition-transform duration-200 ${mobileDropdown === link.name ? "rotate-180" : ""
                          }`}
                      />
                    </button>

                    {mobileDropdown === link.name && (
                      <div className="pb-2 pl-3">
                        {link.dropdown.map((item) => (
                          <Link
                            key={item.name}
                            href={item.href}
                            className="block py-2 text-[14px] text-primary/90"
                            onClick={closeMenus}
                          >
                            {item.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <Link
                    href={link.href}
                    className="block py-3 text-primary"
                    onClick={closeMenus}
                  >
                    {link.name}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

    </nav>
  );
}
