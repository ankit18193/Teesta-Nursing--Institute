import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { adminApi, grant, names, verifyFolders } from "../scripts/cloudinary-folders.mjs";

const role = "cld::role::folder::manager";
const target = randomUUID();
const root = {name:"teesta",path:"teesta",external_id:"parent-folder"};
const folders = names.map(name => ({name,path:"teesta/"+name,external_id:"child-"+name}));

function fixture(list=folders) {
  const assignments=[{type:"user",id:randomUUID(),roles:[{id:role}]}];
  let writes=0;
  const api=adminApi("fixture",randomUUID(),randomUUID(),async (url,options)=>{
    const path=new URL(url);
    assert.equal(path.origin,"https://api.cloudinary.com");
    assert.equal(options.redirect,"error");
    assert.ok(options.headers.Authorization.startsWith("Basic "));
    if(path.pathname==="/v1_1/fixture/folders") {
      return Response.json(path.searchParams.has("next_cursor")?{folders:[root]}:
        {folders:[{path:"teesta-other",external_id:"wrong"}],next_cursor:"next"});
    }
    if(path.pathname==="/v1_1/fixture/folders/teesta") return Response.json({folders:list});
    assert.equal(path.pathname,"/v1_1/fixture/folder_operations/invite/parent-folder");
    if(options.method==="GET") return Response.json({shared_with:assignments});
    assert.equal(options.method,"POST");
    const payload=JSON.parse(options.body);
    assert.deepEqual(payload,{principal:{type:"apiKey",id:target},operation:"add",roles:[role]});
    assignments.push({...payload.principal,roles:[{id:role,inherited:false}]});
    writes++;
    return new Response(null,{status:204});
  });
  return {api,count:()=>writes};
}

test("exact parent role, paginated lookup, readback, existing grants preserved and no duplicate POST",async()=>{
  const {api,count}=fixture();
  const first=await grant(api,target);
  assert.equal(first.present,false);
  assert.equal(first.expected.length,6);
  await verifyFolders(api,first.expected);
  assert.equal((await grant(api,target)).present,true);
  assert.equal(count(),1);
});

test("incomplete folder trees prevent changes",async()=>{
  const {api,count}=fixture(folders.slice(1));
  await assert.rejects(grant(api,target),/Cannot resolve teesta\/gallery/);
  assert.equal(count(),0);
});

test("runtime verification checks every expected subfolder",async()=>{
  for(const name of names) {
    const {api}=fixture(folders.filter(entry=>entry.name!==name));
    await assert.rejects(verifyFolders(api),/Cannot resolve/);
  }
});

test("errors omit provider response and authorization data",async()=>{
  const api=adminApi("fixture",randomUUID(),randomUUID(),async()=>Response.json({error:{message:target}},{status:403}));
  await assert.rejects(api("folders"),error=>error.message==="GET folders failed (HTTP 403).");
});
