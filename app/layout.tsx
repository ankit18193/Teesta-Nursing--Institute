import "./globals.css";

import { Montserrat, Inter } from "next/font/google";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-montserrat",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-inter",
});

import SiteLayout from "@/components/layout/SiteLayout";

const title = "Teesta Nursing Institute";
const description = "Explore nursing and pharmacy courses, clinical training, campus facilities and admissions at Teesta Nursing Institute in Siliguri.";
export const metadata = { title, description, openGraph: {title, description, type:"website"} };

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${montserrat.variable} ${inter.variable} w-full overflow-x-clip`}>

        <SiteLayout>{children}</SiteLayout>
      </body>
    </html>
  );
}