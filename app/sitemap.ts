import type {MetadataRoute} from "next";

export const dynamic="force-dynamic";

export default function sitemap():MetadataRoute.Sitemap {
  const base=process.env.SITE_URL;
  if(!base) return [];
  const pages=[
    "/","/contact","/courses","/courses/gnm","/courses/bsc","/courses/bpharma","/courses/dpharma",
    "/about/administration","/about/chairman","/about/institutions","/about/leadership","/about/vision",
    "/resources/news","/resources/application","/resources/alumni","/resources/prospectus",
    "/life/gallery","/life/facility","/life/hostel","/life/placement","/life/campus","/life/transport",
    ...["astha","hope","kurseong-subdivisional","malbazar","malbazar-general","mitra","siliguri-subdivisional","sun","tufanganj"].map(id=>"/hospitals/"+id)
  ];
  return pages.map(path=>({url:new URL(path,base).href}));
}
