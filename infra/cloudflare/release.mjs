import postgres from "postgres";
import {spawnSync} from "node:child_process";
import {readFileSync,writeFileSync,unlinkSync,existsSync,mkdirSync} from "node:fs";
import {randomUUID,X509Certificate,createHmac} from "node:crypto";
import {join,resolve} from "node:path";
import {parseEnv} from "node:util";
import {fileURLToPath} from "node:url";

const dir=fileURLToPath(new URL(".",import.meta.url));
const root=resolve(dir,"../..");
const [action,ref,host]=process.argv.slice(2);
const site="https://teesta-institute-preview.ankityadav18193.workers.dev";
const email="admin@teesta.example";
const {TEESTA_WORKER:password,TEESTA_ADMIN:admin,TEESTA_OWNER:owner,TEESTA_JWT:jwt}=process.env;
const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^TEESTA_|^DATABASE_URL$|^CLOUDINARY_|^JWT_SECRET$/i.test(key)));
const url="postgresql://teesta_worker."+ref+":"+password+"@"+host+":6543/postgres";
const gateway=createHmac("sha256",password).update("teesta-https-v1").digest("hex");
const endpoint="https://"+ref+".supabase.co";
const publishable=process.env.TEESTA_PUBLISHABLE;
const caPath=join(dir,".cloudflare","supabase.crt");
const ca=existsSync(caPath)?readFileSync(caPath,"utf8"):await fetch("https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt",{redirect:"error"}).then(r=>r.text());
ensure(new X509Certificate(ca).fingerprint256==="80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA");
if(!existsSync(caPath)){
  mkdirSync(join(dir,".cloudflare"),{recursive:true});
  writeFileSync(caPath,ca,{flag:"wx"});
}
const options={ssl:{ca,rejectUnauthorized:true,servername:host},max:1,prepare:false,connect_timeout:15,fetch_types:false,onnotice:()=>{}};
let stage="parameters";
function ensure(condition){if(!condition)throw Error("Release guard");}
function safeCode(value){return String(value??"").match(/^[A-Z0-9_]{3,45}$/)?.[0]??"check failed";}
async function init(){
  ensure(owner?.length>=15 && admin?.length===64);
  const connection="postgresql://postgres."+ref+":"+encodeURIComponent(owner)+"@"+host+":5432/postgres";
  const db=postgres(connection,options);
  try{
    stage="Supabase session pooler TLS login";
    await db`select 1`;
    stage="guard dedicated schema and role";
    const [state]=await db`select to_regrole('teesta_worker') is null as fresh,
      to_regnamespace('teesta') is null as empty,
      obj_description(to_regnamespace('teesta'),'pg_namespace') as marker`;
    const marker="Teesta Preview "+ref;
    ensure(state.fresh && (state.empty||state.marker===marker));
    if(state.empty)await db.begin(async tx=>{
      await tx`create schema teesta`;
      await tx.unsafe("comment on schema teesta is '"+marker+"'");
      await tx`revoke all on schema teesta from public,anon,authenticated`;
    });
    stage="pgcrypto";
    await db`create extension if not exists pgcrypto with schema extensions`;
    await db`select extensions.gen_salt('bf', 4)`;
    stage="Prisma migrate deploy";
    const migrate=spawnSync(process.execPath,["node_modules/prisma/build/index.js","migrate","deploy"],{
      cwd:root,encoding:"utf8",env:{...env,DATABASE_URL:connection+"?schema=teesta&sslmode=require&sslaccept=strict&sslcert="+encodeURIComponent(caPath)}
    });
    if(migrate.status!==0){
      const log=migrate.stderr+" "+migrate.stdout;
      console.error("Migration status",log.match(/\bP\d{4}\b/)?.[0]??"unknown",/certificate/i.test(log)?"TLS certificate":"");
      throw Error();
    }
    console.log("Prisma migrations applied");
    await db.begin(async tx=>{
      stage="create limited role";
      ensure((await tx`select count(*)::int as n from teesta."Admin"`)[0].n===0);
      await tx.unsafe("create role teesta_worker login noinherit nosuperuser nocreatedb nocreaterole noreplication nobypassrls password '"+password+"'");
      await tx`grant usage on schema teesta,extensions to teesta_worker`;
      await tx`grant select,insert,update,delete on teesta."Application",teesta."Contact",teesta."Course",teesta."Download",
        teesta."Gallery",teesta."Inquiry",teesta."Lead",teesta."News",teesta."Notice",teesta."Testimonial" to teesta_worker`;
      await tx`grant select,update on teesta."Admin" to teesta_worker`;
      await tx`grant usage on all sequences in schema teesta to teesta_worker`;
      stage="preview administrator";
      await tx`insert into teesta."Admin" (email,password) values (${email},extensions.crypt(${admin},extensions.gen_salt('bf',12)))`;
    });
    console.log("Limited role and preview administrator created");
  }finally{await db.end({timeout:2});}
}
async function check(){
  stage="restricted pooler login";
  const db=postgres(url,options);
  try{
    const [row]=await db`select current_user as role, count(*)::int as n from teesta."Contact"`;
    ensure(row.role==="teesta_worker");
    stage="permissions";
    const [p]=await db`select has_schema_privilege('teesta','CREATE') as ddl,
      has_table_privilege('teesta."_prisma_migrations"','UPDATE') as migrations,
      has_table_privilege('teesta."Inquiry"','INSERT') as forms`;
    ensure(!p.ddl&&!p.migrations&&p.forms);
    console.log("Restricted database connection and permissions verified");
  }finally{await db.end({timeout:2});}
}
async function installGateway(){
  stage="gateway owner login";
  const db=postgres("postgresql://postgres."+ref+":"+encodeURIComponent(owner)+"@"+host+":5432/postgres",options);
  try{
    await db.begin(async tx=>{
      stage="dedicated schema check";
      const [row]=await tx`select obj_description(to_regnamespace('teesta'),'pg_namespace') as marker,
        pg_has_role(current_user,'teesta_worker','MEMBER') as member, pg_has_role(current_user,'teesta_worker','SET') as can_set`;
      ensure(row.marker==="Teesta Preview "+ref);
      stage="private credential verifier";
      await tx`create table if not exists teesta.gateway(singleton boolean primary key default true check(singleton), digest bytea not null)`;
      await tx`revoke all on teesta.gateway from public, anon, authenticated`;
      await tx`grant select on teesta.gateway to teesta_worker`;
      await tx`insert into teesta.gateway(digest) values(extensions.digest(${gateway}::text,'sha256'))
        on conflict(singleton) do update set digest=excluded.digest`;
      stage="restricted function owner";
      if(!row.can_set)await tx`grant teesta_worker to postgres with set true`;
      stage="function schema permissions";
      await tx`grant create on schema public to teesta_worker`;
      stage="role selection";
      await tx`set local role teesta_worker`;
      stage="install RPC";
      await tx.unsafe(readFileSync(join(dir,"rpc.sql"),"utf8")).simple();
      stage="restore role";
      await tx`reset role`;
      stage="revoke temporary schema permission";
      await tx`revoke create on schema public from teesta_worker`;
      stage="restore original membership";
      if(!row.member)await tx`revoke teesta_worker from postgres`;
      else if(!row.can_set)await tx`grant teesta_worker to postgres with set false`;
      stage="data isolation";
      const [guard]=await tx`select not has_schema_privilege('anon','teesta','usage') and
        not has_schema_privilege('authenticated','teesta','usage') and
        not has_schema_privilege('teesta_worker','public','create') and
        (select pg_get_userbyid(proowner)='teesta_worker' from pg_proc where oid='public.teesta_op(jsonb)'::regprocedure) as valid`;
      ensure(guard.valid);
      await tx`notify pgrst,'reload schema'`;
    });
    console.log("Gateway installed and private schema permissions verified");
  }finally{await db.end({timeout:1});}
}
async function checkGateway(){
  stage="HTTPS gateway";
  ensure(/^sb_publishable_[\w-]+$/.test(publishable));
  const paths=["/rest/v1/Admin?select=id&limit=1","/rest/v1/rpc/teesta_op","/rest/v1/rpc/teesta_op"];
  for(const [index,path] of paths.entries()){
    const headers={apikey:publishable,"content-type":"application/json"};
    if(index===2)headers["x-teesta-auth"]=gateway;
    const res=await fetch(endpoint+path,{headers,redirect:"error",method:index?"POST":"GET",
      body:index?JSON.stringify({payload:{op:"count",model:"Contact"}}):undefined});
    console.log(["Anonymous table request","Unauthenticated RPC","Worker RPC"][index],res.status);
    ensure(index===2?res.ok&&typeof await res.json()==="number":[401,403,404].includes(res.status));
  }
}
function deploy(){
  stage="deployment settings";
  ensure(jwt?.length===64);
  const settings=parseEnv(readFileSync(join(root,".env"),"utf8"));
  const secrets={TEESTA_ENDPOINT:endpoint,TEESTA_GATEWAY:gateway,TEESTA_PUBLISHABLE:publishable,JWT_SECRET:jwt,SITE_URL:site};
  for(const key of ["CLOUDINARY_CLOUD_NAME","CLOUDINARY_API_KEY","CLOUDINARY_API_SECRET"]){
    ensure(settings[key]);
    secrets[key]=settings[key];
  }
  const tmp=join(env.LOCALAPPDATA,"TeestaPreview",randomUUID()+".json");
  stage="Worker upload";
  writeFileSync(tmp,JSON.stringify(secrets),{flag:"wx",mode:0o600});
  try{
    const result=spawnSync(process.execPath,["node_modules/wrangler/bin/wrangler.js","deploy","--secrets-file",tmp],{
      cwd:dir,encoding:"utf8",maxBuffer:8_000_000,env:{...env,WRANGLER_SEND_METRICS:"false",CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:"false",CI:"1"}
    });
    const log=result.stdout+" "+result.stderr;
    if(result.status!==0){
      const signals=["authentication","permission","token expired","login","scope","not authorized","asset","network","compatibility date","parse","exceeds","module","not found","invalid","quota","limit","unknown argument","requires","API request","binding","free plan","timed out","fetch failed"];
      console.error("Wrangler status",result.status,log.match(/code: \d+/gi),signals.filter(k=>log.toLowerCase().includes(k)));
      throw Error();
    }
    console.log("Cloudflare deployed",log.match(/Current Version ID: [0-9a-f-]{36}/i)?.[0]??"");
    ensure(log.includes(site));
  }finally{unlinkSync(tmp);}
}
async function testForms(headers){
  const db=postgres(url,options);
  const marker="test-"+randomUUID()+"@example.invalid";
  const fixture={name:"Preview test",phone:"0000000000",course:"GNM Nursing",email:marker,address:"Test only",message:"Test only"};
  try{
    for(const [path,table] of [["inquiry","Inquiry"],["applications","Application"]]){
      stage="live "+path;
      const relation=db("teesta."+table);
      try{
        const req=await fetch(site+"/api/"+path,{method:"POST",redirect:"error",headers:{"content-type":"application/json",origin:site},body:JSON.stringify(fixture)});
        const id=(await req.json()).data?.id;
        ensure(req.ok&&Number.isSafeInteger(id));
        ensure((await db`select id from ${relation} where email=${marker} and id=${id}`).length===1);
        const list=await fetch(site+"/api/"+path,{headers,redirect:"error"});
        ensure(list.ok&&(await list.json()).data.some(r=>r.id===id&&r.email===marker));
        console.log("Public submission, database and admin list verified",path);
      }finally{
        await db`delete from ${relation} where email=${marker} and name=${fixture.name} and phone=${fixture.phone}`;
        ensure((await db`select id from ${relation} where email=${marker}`).length===0);
        console.log("Synthetic record cleanup verified",path);
      }
    }
  }finally{await db.end({timeout:2});}
}
async function verify(){
  stage="HTTPS smoke test";
  const paths={"/":200,"/admin":307,"/admin/login":200,"/api/health":200,"/api/contact":200,"/api/courses":200,"/api/dashboard/stats":401};
  for(const [path,expected] of Object.entries(paths)){
    const r=await fetch(site+path,{redirect:"manual"});
    console.log(path,r.status);
    ensure(r.status===expected);
    if(path==="/api/health")ensure((await r.json()).status==="ok");
    else await r.body?.cancel();
  }
  stage="authenticated smoke test";
  const login=await fetch(site+"/api/auth/login",{method:"POST",redirect:"error",headers:{"content-type":"application/json",origin:site},body:JSON.stringify({email,password:admin})});
  console.log("Login",login.status);
  const cookie=login.headers.get("set-cookie");
  ensure(login.ok && /httponly/i.test(cookie) && /secure/i.test(cookie));
  const headers={cookie:cookie.split(";")[0],origin:site};
  const dashboard=await fetch(site+"/api/dashboard/stats",{headers,redirect:"error"});
  console.log("Authenticated dashboard",dashboard.status);
  ensure(dashboard.ok);
  try {await testForms(headers);} finally {
  const logout=await fetch(site+"/api/auth/logout",{headers,method:"POST",redirect:"error"});
  console.log("Logout",logout.status);
  ensure(logout.ok);
  }
}
try{
  ensure(/^[a-z0-9]{20}$/.test(ref)&&/^aws-\d+-ap-south-1\.pooler\.supabase\.com$/.test(host)&&/^[A-F0-9]{64}$/.test(password));
  if(action==="init")await init();
  await check();
  if(action==="gateway")await installGateway();
  if(["deploy","verify","api"].includes(action))await checkGateway();
  if(action==="deploy")deploy();
  if(action==="verify")await verify();
}catch(e){
  console.error(stage,safeCode(e.code??e.cause?.code));
  process.exitCode=1;
}
