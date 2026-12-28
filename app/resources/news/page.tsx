"use client";

import ResponsiveImage from "@/components/common/ResponsiveImage";
import ResourcesLayout from "@/components/resources/ResourcesLayout";
import NewsPreviewModal from "@/components/resources/NewsPreviewModal";
import { useState } from "react";

interface NewsItem {
  title: string;
  description: string;
  date: string;
  image?: string;
  pdf?: string;
}

import { useRecords } from "@/lib/useRecords";

export default function NewsPage() {
  const {rows,status} = useRecords<NewsItem & {createdAt:string}>("/news");
  const sortedNews = rows.map(row=>({...row,date:row.createdAt,image:row.image||"/images/resources/Nhead.jpg"}));
  const [selectedNews, setSelectedNews] = useState<NewsItem | null>(null);

  const featured = sortedNews[0];
  const restNews = sortedNews.slice(1);

  return (
    <ResourcesLayout title="News & Events">

      <div className="space-y-16">
        <p role="status">{status}</p>

        {/* 🔥 HERO */}
        <section className="relative rounded-3xl overflow-hidden">

          <div className="absolute inset-0">
            <ResponsiveImage sizes="100vw" alt=""
              src="/images/resources/Nhead.jpg"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/60 to-black/20"></div>
          </div>

          <div className="relative p-10 md:p-16 text-white max-w-3xl space-y-3">
            <h1 className="text-3xl md:text-4xl font-bold">
              News & Events
            </h1>

            <p className="text-sm md:text-base opacity-90">
              Stay updated with the latest happenings, announcements,
              and activities across our institution.
            </p>
          </div>

        </section>

        {/* 🔥 FEATURED NEWS */}
        {featured && (
          <section
            onClick={() => setSelectedNews(featured)}
            className="grid md:grid-cols-2 gap-8 items-center cursor-pointer group"
          >

            <div className="rounded-2xl overflow-hidden shadow-md">
              <ResponsiveImage alt={featured.title}
                src={featured.image}
                className="w-full h-[300px] object-cover group-hover:scale-105 transition duration-500"
              />
            </div>

            <div className="space-y-3">
              <span className="text-xs text-primary font-medium">
                FEATURED
              </span>

              <h2 className="text-2xl font-semibold text-gray-800 group-hover:text-primary transition">
                {featured.title}
              </h2>

              <p className="text-gray-600 text-sm leading-relaxed">
                {featured.description}
              </p>

              <span className="text-xs text-gray-400">
                {new Date(featured.date).toDateString()}
              </span>
            </div>

          </section>
        )}

        {/* 🔥 GRID NEWS */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-7">

          {restNews.map((item, index) => (
            <div
              key={index}
              onClick={() => setSelectedNews(item)}
              className="group cursor-pointer bg-white border rounded-2xl overflow-hidden shadow-sm hover:shadow-2xl hover:-translate-y-2 transition-all duration-300"
            >

              {/* IMAGE */}
              <div className="relative aspect-[4/3] overflow-hidden">

                <ResponsiveImage sizes="100vw"
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-110 transition duration-500"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent opacity-0 group-hover:opacity-100 transition"></div>

              </div>

              {/* CONTENT */}
              <div className="p-5 space-y-2">

                <h3 className="text-base font-semibold text-gray-800 group-hover:text-primary transition line-clamp-2">
                  {item.title}
                </h3>

                <p className="text-sm text-gray-500 line-clamp-3">
                  {item.description}
                </p>

                <div className="flex justify-between items-center pt-2">

                  <span className="text-xs text-gray-400">
                    {new Date(item.date).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>

                  {item.pdf && (
                    <span className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full">
                      PDF
                    </span>
                  )}

                </div>

              </div>

            </div>
          ))}

        </div>

      </div>

      {/* MODAL */}
      <NewsPreviewModal
        news={selectedNews}
        onClose={() => setSelectedNews(null)}
      />

    </ResourcesLayout>
  );
}