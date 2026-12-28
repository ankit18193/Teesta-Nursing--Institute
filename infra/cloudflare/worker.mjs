import routes from "./.cloudflare/routes.mjs";
import {withDatabase} from "./db.mjs";
import {checkAuth} from "../../lib/admin.ts";
import sitemap from "../../app/sitemap.ts";

function protect(response) {
  const r=new Response(response.body,response);
  r.headers.set("Cache-Control","private, no-store");
  r.headers.set("X-Robots-Tag","noindex, nofollow");
  r.headers.set("X-Content-Type-Options","nosniff");
  r.headers.set("X-Frame-Options","DENY");
  return r;
}

const worker={
  async fetch(request,env,ctx) {
    const url=new URL(request.url);
    const path=url.pathname.replace(/\/$/,"");
    if(path==="/robots.txt")return new Response("User-agent: *\nDisallow: /\n");
    if(path==="/sitemap.xml") {
      const links=sitemap().map(({url})=>"<url><loc>"+url+"</loc></url>").join("");
      return new Response('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+links+'</urlset>',{headers:{"Content-Type":"application/xml"}});
    }
    if(!path.startsWith("/api/") && !/^\/admin(?:[./]|$)/.test(path))return env.ASSETS.fetch(request);
    if(/^\/admin\/login(?:[./]|$)/.test(path))return protect(await env.ASSETS.fetch(request));
    if(!["HEAD","GET","OPTIONS"].includes(request.method) &&
      (["cross-site","same-site"].includes(request.headers.get("sec-fetch-site")) ||
      (request.headers.has("origin")&&request.headers.get("origin")!==url.origin))) {
      return protect(Response.json({success:false,message:"Invalid origin"},{status:403}));
    }
    try {
      return protect(await withDatabase(env,ctx,async()=>{
        if(path.startsWith("/admin")){
          if(!await checkAuth(request))return new Response(null,{status:307,headers:{Location:"/admin/login"}});
          return env.ASSETS.fetch(request);
        }
        const id=path.match(/\/(\d+)$/)?.[1];
        const route=routes[id?path.slice(0,-id.length)+"[id]":path];
        if(!route || path.includes("["))return new Response(null,{status:404});
        const handler=route[request.method];
        if(typeof handler!=="function")return new Response(null,{status:405});
        return handler(request,{params:Promise.resolve({id})});
      }));
    } catch {
      return protect(Response.json({success:false,message:"Service temporarily unavailable."},{status:503}));
    }
  }
};

export default worker;
