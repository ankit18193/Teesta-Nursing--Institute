import {build} from "esbuild";
import {readdir,mkdir,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {resolve,sep} from "node:path";
const dir=fileURLToPath(new URL(".",import.meta.url));
const root=resolve(dir,"../..");
const output=resolve(dir,".cloudflare");
await mkdir(output,{recursive:true});
const handlers=(await readdir(resolve(root,"app/api"),{recursive:true}))
  .map(f=>f.split(sep).join("/")).filter(f=>f.endsWith("/route.ts")).sort();
const routeMap=handlers.map((f,i)=>JSON.stringify("/api/"+f.slice(0,-9))+":r"+i).join(",\n");
const routes=handlers.map((f,i)=>"import * as r"+i+" from "+JSON.stringify("../../../app/api/"+f)+";").join("\n");
await writeFile(resolve(output,"routes.mjs"),routes+"\nexport default {"+routeMap+"};\n");

// Keep all API validation, transactions, authorization and media lifecycle rules shared.
const ports={"@/lib/convertInquiry":"db","next/server":"http","@prisma/client":"db","bcrypt":"db",cloudinary:"cloudinary","@/lib/prisma":"db","./prisma":"db"};
await build({
  absWorkingDir:dir,entryPoints:["worker.mjs"],outfile:".cloudflare/worker.mjs",format:"esm",
  platform:"node",packages:"external",bundle:true,define:{"process.env.NODE_ENV":'"production"'},
  plugins:[{name:"worker-adapters",setup(b){
    b.onResolve({filter:/.*/},args=>{
      if(Object.hasOwn(ports,args.path)) return {path:resolve(dir,ports[args.path]+".mjs")};
      if(args.path.startsWith("@/")) return {path:resolve(root,args.path.slice(2)+".ts")};
    });
  }}]
});
console.log("Bundled",handlers.length,"API route modules");

await mkdir(resolve(output,"assets"),{recursive:true});
await writeFile(resolve(output,"assets/_headers"),`/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  X-Robots-Tag: noindex, nofollow
`);
