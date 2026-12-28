import {unstable_dev} from "wrangler";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import {readFileSync} from "node:fs";
import {createServer} from "node:http";
import {randomBytes} from "node:crypto";
import {once} from "node:events";
import postgres from "postgres";

// Exercise the real SQL function in disposable PostgreSQL without network access.
export async function start(env,port) {
  const cwd=process.cwd();
  const url=new URL(env.DATABASE_URL);
  if(url.hostname!=="127.0.0.1")throw Error("Local database required");
  url.search="";
  const sql=postgres(url.href,{onnotice:()=>{}});
  const secret=randomBytes(32).toString("hex");
  const server=createServer(async(req,res)=>{
    try {
      let body="";
      for await(const chunk of req)body+=chunk;
      const {payload}=JSON.parse(body);
      const [row]=await sql.begin(async tx=>{
        await tx`select set_config('request.headers',${JSON.stringify({"x-teesta-auth":req.headers["x-teesta-auth"]})},true)`;
        await tx`set local role anon`;
        return tx`select public.teesta_op(${tx.json(payload)}) as val`;
      });
      res.end(JSON.stringify(row.val));
    }catch(e){console.error("Local RPC",e.code);res.writeHead(500).end();}
  });
  const cleanup=async()=>{server.close();await sql.end();};
  process.chdir(fileURLToPath(new URL(".",import.meta.url)));
  try {
    await sql.unsafe("create role anon;create role authenticated;create role service_role;create table teesta.gateway(digest bytea not null)");
    await sql`insert into teesta.gateway values(extensions.digest(${secret}::text,'sha256'))`;
    await sql.unsafe(readFileSync("rpc.sql","utf8"));
    server.listen(0,"127.0.0.1");
    await once(server,"listening");
    await import("./build.mjs");
    const worker=await unstable_dev(resolve(".cloudflare/worker.mjs"),{
      config:resolve("wrangler.jsonc"),ip:"127.0.0.1",port,local:true,persist:false,logLevel:"error",
      vars:{LOCAL_TEST:"1",TEESTA_ENDPOINT:"http://127.0.0.1:"+server.address().port,TEESTA_GATEWAY:secret,
        TEESTA_PUBLISHABLE:"local",JWT_SECRET:env.JWT_SECRET,SITE_URL:env.SITE_URL},
      experimental:{disableExperimentalWarning:true}
    });
    return {async stop(){try{await worker.stop();}finally{await cleanup();}}};
  }catch(e){await cleanup();throw e;}finally{process.chdir(cwd);}
}
