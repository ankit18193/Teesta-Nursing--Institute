// Run against an isolated production build, never an existing application server.
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
import cloudinary from "cloudinary";
import { checkMedia } from "./media-checks.mjs";

const source=process.argv.includes("--source-media");
const lambda=process.argv.includes("--lambda");
const cf=process.argv.includes("--cf");
const docker=lambda || process.argv.includes("--docker");
const cwd=resolve(source || docker || cf ? "." : process.env.TEST_BUILD_DIR || ".");
if (!source && !docker && !cf) assert.ok(existsSync(resolve(cwd,".next/BUILD_ID")), "Build the test copy first");
const url=new URL(process.env.DATABASE_URL);
assert.ok(["localhost","127.0.0.1"].includes(url.hostname) && !url.searchParams.has("host"));
const id=randomBytes(12).toString("hex");
const schema=cf?"teesta":"teesta_test_"+id;
const live=source || process.argv.includes("--live-media");
assert.ok(!((docker || cf) && live), "Docker tests use synthetic data only");
const container="teesta-test-"+id;
const port=39781;
const base="http://127.0.0.1:"+port;
url.searchParams.set("schema",schema);
const env={...process.env,DATABASE_URL:url.href,JWT_SECRET:randomBytes(48).toString("hex"),MEDIA_TEST_RUN:id,SITE_URL:base,NEXT_TELEMETRY_DISABLED:"1"};
const db=new PrismaClient({datasourceUrl:url.href});
const cloud=cloudinary.v2;
if(live) cloud.config({hide_sensitive:true,cloud_name:env.CLOUDINARY_CLOUD_NAME,api_key:env.CLOUDINARY_API_KEY,api_secret:env.CLOUDINARY_API_SECRET});
else for(const key of Object.keys(env)) if(key.startsWith("CLOUDINARY_")) delete env[key];

let app,worker,created=false,cookie="",step="",calls=0;
function mark(name){step=name; console.log(name)}
async function call(path,method="GET",data,auth=true,expected=200){
  const headers={"content-type":"application/json"};
  if(auth && cookie) headers.cookie=cookie;
  const response=await fetch(base+"/api/"+path,{method,headers,body:data && JSON.stringify(data),redirect:"manual",signal:AbortSignal.timeout(45000)});
  if(response.status!==expected) throw new Error(method+" "+path+" HTTP "+response.status+" expected "+expected);
  if(path==="auth/login" && expected===200){
    const value=response.headers.get("set-cookie");
    assert.ok(value?.includes("HttpOnly") && value.includes("Secure") && /SameSite=strict/i.test(value));
    cookie=value.split(";")[0];
  }
  const json=await response.json();
  if(expected<300) assert.ok(json.success);
  calls++;
  return json.data;
}
const fixture={name:"Test Applicant",email:"fixture@example.invalid",phone:"0000000000",course:"GNM Nursing",message:"Test message"};
try{
  mark("Fresh PostgreSQL schema and migrations");
  await db.$executeRawUnsafe('CREATE SCHEMA "'+schema+'"');
  created=true;
  const migrate=docker
    ? spawnSync("docker",["run","--rm","--pull=never","-e","USE_HOST_DATABASE=1","-e","DATABASE_URL","teesta-nursing-migrate","deploy"],{env,stdio:"pipe"})
    : spawnSync(process.execPath,["node_modules/prisma/build/index.js","migrate","deploy"],{cwd,env,stdio:"pipe"});
  assert.equal(migrate.status,0);
  assert.equal((await db.$queryRawUnsafe("SELECT current_schema() AS name"))[0].name,schema);
  const login={email:"admin@example.invalid",password:randomBytes(20).toString("hex")};
  await db.admin.create({data:{email:login.email,password:await bcrypt.hash(login.password,12)}});
  if (source) {
    mark("Media verification using runtime credentials and isolated PostgreSQL");
    const {checkSource}=await import("./media-source.mjs");
    await checkSource({db,cloud,env,login,runId:id});
  } else {
  if(cf){
    const {start}=await import("../infra/cloudflare/local.mjs");
    worker=await start(env,port);
    assert.equal((await fetch(base+"/api/health")).status,200);
  }else{
  const options={cwd,env,windowsHide:true,stdio:["ignore","pipe","ignore"]};
  app=docker
    ? spawn("docker",["run","--rm","--init","--pull=never","--name",container,"-p","127.0.0.1:"+port+":3000",
        "-e","USE_HOST_DATABASE=1","-e","DATABASE_URL","-e","JWT_SECRET","-e","SITE_URL",
        ...(lambda ? ["--read-only","--tmpfs","/tmp:rw,size=512m","teesta-lambda:local"] : ["teesta-nursing-web"])],options)
    : spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],options);
  await new Promise((ok,fail)=>{
    const timer=setTimeout(()=>fail(Error("server timeout")),20000);
    app.stdout.on("data",d=>{if(d.toString().includes("Ready")){clearTimeout(timer);ok()}});
    app.once("exit",()=>{clearTimeout(timer);fail(Error("server exited"))});
  });
  }
  mark("Login, private pages and dashboard");
  if(docker) {
    assert.equal((await fetch(base+"/api/health")).status,200);
    const image=await fetch(base+"/_next/image?url=%2Fimages%2Fhospitals%2Fmh.jpg&w=128&q=75");
    assert.ok(image.ok && image.headers.get("content-type")?.startsWith("image/"));
    assert.ok((await (await fetch(base+"/robots.txt")).text()).includes(base+"/sitemap.xml"));
  }
  const redirect=await fetch(base+"/admin",{redirect:"manual"});
  assert.equal(redirect.status,307);
  assert.equal(new URL(redirect.headers.get("location"),base).href,base+"/admin/login");
  await call("auth/login","POST",login,false);
  assert.equal((await call("dashboard/stats")).leads,0);
  mark("Enquiry submission, edit, conversion, status and deletion");
  const q=await call("inquiry","POST",fixture,false);
  assert.deepEqual(Object.keys(q),["id"]);
  await call("inquiry/"+q.id,"PATCH",{...fixture,name:"Updated"});
  assert.equal((await call("inquiry?search=Updated")).length,1);
  const lead=await call("inquiry/"+q.id,"POST");
  assert.equal(lead.email,fixture.email);
  assert.equal((await call("inquiry")).length,0);
  await call("inquiry/"+q.id,"POST",undefined,true,404);
  assert.equal(await db.lead.count(),1);
  assert.equal((await call("leads/"+lead.id,"PATCH",{status:"CONTACTED"})).course,fixture.course);
  assert.equal((await call("leads?status=CONTACTED")).length,1);
  await call("leads/"+lead.id,"DELETE");
  const manual=await call("leads","POST",fixture,true,201);
  await call("leads/"+manual.id,"DELETE");
  const q2=await call("inquiry","POST",fixture,false);
  await call("inquiry/"+q2.id,"DELETE");
  mark("Admissions and review");
  const entry=await call("applications","POST",{...fixture,address:"Testing only"},false);
  await call("applications/"+entry.id,"PATCH",{status:"Reviewing"});
  assert.equal((await call("applications"))[0].status,"Reviewing");
  await call("applications/"+entry.id,"DELETE");
  for(const [key,fields] of Object.entries({news:{title:"Event",description:"Story"},notices:{title:"Exam",content:"Date"},downloads:{title:"Guide",url:"https://example.org/guide.pdf"},courses:{title:"Test",duration:"3 years",description:"Course"},contact:{email:fixture.email,address:"Campus",phone:fixture.phone}})){
    mark(key+" create, update, public read, delete");
    const record=await call(key,"POST",fields);
    const path=key+"/"+record.id;
    const field=key==="contact"?"address":"title";
    await call(path,"PATCH",{...fields,[field]:"Changed"});
    assert.equal((await call(path,"GET",undefined,false))[field],"Changed");
    assert.equal((await call(key,"GET",undefined,false))[0][field],"Changed");
    await call(path,"DELETE");
    assert.equal((await call(key)).length,0);
  }
  if(live) await checkMedia({cloud,db,call,runId:id});
  mark("Change synthetic credentials, reauthenticate and sign out");
  const updated={email:"new@example.invalid",password:randomBytes(20).toString("hex")};
  await call("auth/account","PATCH",{...updated,current:login.password});
  await call("dashboard/stats","GET",undefined,true,401);
  await call("auth/login","POST",updated,false);
  await call("auth/logout","POST");
  await call("dashboard/stats","GET",undefined,true,401);
  console.log("Passed API requests",calls);
  if(process.argv.includes("--browser")){
    mark("Browser tests");
    const {browserTests}=await import("./browser.mjs");
    await browserTests(base,updated,db);
  }
  }
}catch(error){
  if(cf) console.error(error.name,error.code,error.message?.match(/HTTP \d+ expected \d+|\d+ !== \d+/)?.[0],error.stack?.split("\n").find(l=>l.includes("integration.mjs:")));
  const code=error?.error?.http_code ?? error?.http_code;
  console.error("FAILED",step,Number.isInteger(code) ? "HTTP "+code : "");
  process.exitCode=1;
}finally{
  if(worker) await worker.stop();
  if(docker && app) spawnSync("docker",["stop","--timeout","5",container],{stdio:"ignore"});
  if(app && app.exitCode===null){app.kill();await Promise.race([once(app,"exit"),sleep(1000)])}
  if(created && /^teesta_test_[a-f0-9]{24}$/.test(schema)){
    await db.$executeRawUnsafe('DROP SCHEMA "'+schema+'" CASCADE');
    console.log("Removed temporary test schema");
  }
  await db.$disconnect();
}
