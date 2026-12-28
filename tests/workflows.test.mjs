import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import ts from "typescript";

// Transpile project modules in memory and provide a fake storage boundary.
// No environment files, live database, or uploaded assets are required.
const modules=new Map();
const db={};
let signedIn=false;
const requireModule=createRequire(import.meta.url);
function load(file){
  const path=resolve(file)+".ts";
  if(modules.has(path)) return modules.get(path);
  const exports={};
  modules.set(path,exports);
  const js=ts.transpileModule(readFileSync(path,"utf8"),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  function dependency(name){
    if(!name.startsWith("@/")&&!name.startsWith(".")) return requireModule(name);
    const local=name.startsWith("@/")?resolve(name.slice(2)):resolve(dirname(path),name);
    if(local===resolve("lib/prisma")) return {prisma:db};
    if(local===resolve("lib/admin")) return {checkAuth:async()=>signedIn?{id:1}:null};
    return load(local);
  }
  new Function("require","exports",js)(dependency,exports);
  return exports;
}

const request=body=>new Request("http://localhost/",{method:"POST",body:JSON.stringify(body)});
const context={params:Promise.resolve({id:"12"})};
const input={name:"Example",phone:"0000000000",email:"example@example.invalid",course:"Nursing",message:"Course details"};
test("public enquiry accepts validated fields and only returns its reference", async()=>{
  db.inquiry={create:async ({data,select})=>{assert.deepEqual(data,input);assert.deepEqual(select,{id:true});return {id:12}}};
  const route=load("app/api/inquiry/route");
  assert.equal((await route.POST(request({...input,phone:"bad"}))).status,400);
  assert.deepEqual(await (await route.POST(request(input))).json(),{success:true,data:{id:12}});
});
test("applications require an address and ignore client-supplied status",async()=>{
  const route=load("app/api/applications/route");
  db.application={create:async({data})=>{assert.equal(data.status,undefined);return {id:2}}};
  assert.equal((await route.POST(request(input))).status,400);
  assert.equal((await route.POST(request({...input,address:"Test address",status:"Accepted"}))).status,200);
});
test("private workflows require an authenticated account",async()=>{
  signedIn=false;
  for (const path of ["leads","inquiry","applications"]) {
    assert.equal((await load("app/api/"+path+"/route").GET(request({}))).status,401);
    assert.equal((await load("app/api/"+path+"/[id]/route").DELETE(request({}),context)).status,401);
  }
});
test("a status-only lead update does not modify the course",async()=>{
  signedIn=true;
  db.lead={update:async ({where,data})=>{assert.equal(where.id,12);assert.deepEqual(data,{status:"CONTACTED"});return data}};
  const route=load("app/api/leads/[id]/route");
  assert.equal((await route.PATCH(request({status:"CONTACTED"}),context)).status,200);
  assert.equal((await route.PATCH(request({status:"unknown"}),context)).status,400);
});
test("enquiry edits and conversion preserve the original details",async()=>{
  signedIn=true;
  const route=load("app/api/inquiry/[id]/route");
  db.inquiry={update:async ({where,data})=>{assert.deepEqual(where,{id:12,convertedAt:null});return {...input,...data}}};
  db.lead={create:async ({data})=>{assert.deepEqual(data,input);return data}};
  db.$transaction=async fn=>fn(db);
  assert.equal((await route.PATCH(request(input),context)).status,200);
  assert.equal((await route.POST(request({}),context)).status,200);
});
test("published content requires valid fields and HTTPS links",()=>{
  const {downloads,news,contact,notices}=load("lib/content");
  assert.equal(downloads.safeParse({title:"Guide",url:"https://example.org/guide.pdf"}).success,true);
  assert.equal(downloads.safeParse({title:"Guide",url:"invalid"}).success,false);
  assert.equal(news.safeParse({title:"Event",description:"Details"}).success,true);
  assert.equal(contact.safeParse({address:"Campus",phone:"0000000000",email:"wrong"}).success,false);
  assert.equal(notices.safeParse({title:" ",content:"Details"}).success,false);
});
test("unsupported and oversized images are rejected before upload",()=>{
  const {validImage}=load("lib/cloudinary");
  assert.equal(validImage("data:image/svg+xml;base64,AAAA"),false);
  assert.equal(validImage("data:image/jpeg;base64,AAAA"),false);
  assert.equal(validImage("data:image/png;base64,"+"A".repeat(4200000)),false);
});

test("media replacement and deletion clean up only the managed image",async t=>{
  signedIn=true;
  const sdk=load("lib/cloudinary");
  const {saveMedia,removeMedia}=load("lib/media");
  const destroyed=[];
  t.mock.method(sdk,"uploadImage",async()=>({image:"https://example.invalid/new",imageId:"teesta/new"}));
  t.mock.method(sdk,"deleteImage",async id=>{destroyed.push(id)});
  const image="data:image/png;base64,"+Buffer.from("89504e470d0a1a0a0000000000000001","hex").toString("base64");
  for(const key of ["gallery","testimonials"]){
    let record={id:12,imageId:"teesta/old"};
    db[key==="gallery"?"gallery":"testimonial"]={
      findUniqueOrThrow:async()=>record,
      update:async({data})=>{record={...record,...data};return record},
      delete:async()=>{record=null}
    };
    const updated=await saveMedia(request({image,name:"Example",message:"Test"}),key,12);
    assert.equal(updated.status,200);
    assert.equal(record.imageId,"teesta/new");
    assert.equal(destroyed.pop(),"teesta/old");
    assert.equal((await removeMedia(request({}),key,12)).status,200);
    assert.equal(record,null);
    assert.equal(destroyed.pop(),"teesta/new");
  }
  db.gallery={create:async()=>{throw Error("Simulated persistence failure")}};
  assert.equal((await saveMedia(request({image}),"gallery")).status,500);
  assert.deepEqual(destroyed,["teesta/new"]);
  sdk.uploadImage.mock.mockImplementation(async()=>{throw {http_code:403}});
  const denied=await saveMedia(request({image}),"gallery");
  assert.equal(denied.status,502);
  assert.match((await denied.json()).message,/permissions/);
});
test("bounded JSON reader respects the actual streamed byte count",async()=>{
  const {readJson}=load("lib/request");
  assert.equal(await readJson(request({note:"a".repeat(256)}),100),null);
  assert.deepEqual(await readJson(request({note:"ok"}),100),{note:"ok"});
});
test("per-process limits separate user buckets",()=>{
  const {limited}=load("lib/rateLimit");
  assert.equal(limited("one",1),false);
  assert.equal(limited("one",1),true);
  assert.equal(limited("two",1),false);
});

test("collection-specific paths, no sibling deletion, and legacy compatibility",async t=>{
  const cloud=requireModule("cloudinary").v2;
  const media=load("lib/cloudinary");
  const existing=process.env.MEDIA_TEST_RUN;
  delete process.env.MEDIA_TEST_RUN;
  t.after(()=>{ if(existing===undefined) delete process.env.MEDIA_TEST_RUN; else process.env.MEDIA_TEST_RUN=existing; });
  const requests=[];
  t.mock.method(cloud.uploader,"upload",async(_data,options)=>{
    requests.push(options);
    return {public_id:options.public_id,asset_folder:options.asset_folder,secure_url:"https://example.invalid/image"};
  });
  const destroy=t.mock.method(cloud.uploader,"destroy",async()=>({result:"ok"}));
  for(const key of ["gallery","testimonials"]){
    const result=await media.uploadImage("fixture",key);
    const request=requests.at(-1);
    assert.equal(request.asset_folder,"teesta/"+key);
    assert.equal(request.overwrite,false);
    assert.ok(result.imageId.startsWith("teesta/"+key+"/"));
    assert.ok(media.managedImage("teesta/legacy",key));
    assert.ok(!media.managedImage("teesta/documents/passport",key));
    await assert.rejects(media.deleteImage(result.imageId,key==="gallery"?"testimonials":"gallery"));
    await media.deleteImage(result.imageId,key);
  }
  assert.equal(destroy.mock.calls.length,2);
  process.env.MEDIA_TEST_RUN="a".repeat(24);
  assert.equal(media.managedImage("teesta/legacy","gallery"),false);
  assert.equal(media.managedImage("teesta/gallery/normal","gallery"),false);
  await assert.rejects(media.uploadImage("fixture","news"));
});
