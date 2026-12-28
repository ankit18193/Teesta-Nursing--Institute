// Exercise the current route handlers directly, without a running dev server or a stale build.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import ts from "typescript";
import assert from "node:assert/strict";
import { checkMedia } from "./media-checks.mjs";

export async function checkSource({db,cloud,env,login,runId}) {
  // This process only uses a fresh test schema, an ephemeral session and the runtime key.
  process.env.JWT_SECRET=env.JWT_SECRET;
  process.env.MEDIA_TEST_RUN=runId;
  const modules=new Map([[resolve("lib/prisma"),{prisma:db}]]);
  const requireModule=createRequire(import.meta.url);
  function load(file) {
    const path=resolve(file);
    if(modules.has(path)) return modules.get(path);
    const exports={};
    modules.set(path,exports);
    const {outputText}=ts.transpileModule(readFileSync(path+".ts","utf8"),{
      compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}
    });
    function dependency(name) {
      if(name.startsWith("@/")) return load(name.slice(2));
      if(name.startsWith(".")) return load(resolve(dirname(path),name));
      return requireModule(name);
    }
    new Function("require","exports",outputText)(dependency,exports);
    return exports;
  }
  let cookie;
  async function call(path,method="GET",data,auth=true) {
    const [name,id]=path.split("/");
    const handler=load("app/api/"+name+(id?"/[id]":"")+"/route")[method];
    const headers={"content-type":"application/json"};
    if(auth) headers.cookie=cookie;
    const response=await handler(new Request("http://localhost/api/"+path,{
      method,headers,body:data && JSON.stringify(data)
    }),{params:Promise.resolve({id})});
    if (!response.ok) {
      console.error("Media operation failed",method,name,response.status);
      throw Error("Media route failed");
    }
    return (await response.json()).data;
  }
  const session=await load("app/api/auth/login/route").POST(new Request("http://localhost/api/auth/login",{
    method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(login)
  }));
  assert.ok(session.ok);
  cookie=session.headers.get("set-cookie").split(";")[0];
  await checkMedia({cloud,db,call,runId});
}
