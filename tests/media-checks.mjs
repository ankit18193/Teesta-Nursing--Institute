import assert from "node:assert/strict";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { names } from "../scripts/cloudinary-folders.mjs";

const status = e => e?.error?.http_code ?? e?.http_code;
const image = async background => "data:image/png;base64," + (await sharp({
  create:{width:24,height:24,channels:3,background}
}).png().toBuffer()).toString("base64");

export async function checkMedia({cloud,db,call,runId}) {
  assert.match(runId,/^[a-f0-9]{24}$/);
  const prefix = name => "teesta/" + name + "/verify_" + runId + "_";
  const owned = new Set();
  const attempted = new Set();

  function track(name,id) {
    assert.ok(names.includes(name) && id.startsWith(prefix(name)));
    assert.match(id.slice(prefix(name).length),/^[a-f0-9-]{36}$/);
    owned.add(id);
  }
  async function missing(id) {
    assert.ok(owned.has(id));
    for (const delay of [0,500,1500,3000]) {
      if (delay) await sleep(delay);
      try { await cloud.api.resource(id); }
      catch (e) {
        if (status(e)!==404) throw e;
        owned.delete(id);
        return;
      }
    }
    throw Error("Fixture still present");
  }
  async function verify(name,id,url) {
    track(name,id);
    const resource=await cloud.api.resource(id);
    assert.equal(resource.asset_folder,"teesta/"+name);
    assert.equal(resource.public_id,id);
    assert.equal(resource.secure_url,url);
    assert.equal(resource.width,24);
    assert.match(url,/^https:\/\/res\.cloudinary\.com\//);
  }
  async function lifecycle(name) {
    const table=name==="gallery" ? db.gallery : db.testimonial;
    const fields=name==="gallery"?{}:{name:"Fixture",message:"Verification",course:"GNM"};
    const first=await call(name==="gallery"?"upload":name,"POST",{...fields,image:await image("green")});
    const where={id:first.id};
    const path=name+"/"+first.id;
    async function synchronized(saved) {
      await verify(name,saved.imageId,saved.image);
      const row=await table.findUniqueOrThrow({where});
      assert.equal(row.imageId,saved.imageId);
      assert.equal(row.image,saved.image);
      const listed=await call(name,"GET",undefined,false);
      assert.equal(listed.find(item=>item.id===first.id)?.image,saved.image);
    }
    await synchronized(first);
    const next=await call(path,"PATCH",{...fields,image:await image("blue")});
    await synchronized(next);
    assert.notEqual(next.imageId,first.imageId);
    await missing(first.imageId);
    await call(path,"DELETE");
    await missing(next.imageId);
    assert.equal(await table.findUnique({where}),null);
    assert.equal((await call(name,"GET",undefined,false)).some(item=>item.id===first.id),false);
  }
  async function probe(name) {
    const publicId=prefix(name)+randomUUID();
    const saved=await cloud.uploader.upload(await image("blue"),{
      asset_folder:"teesta/"+name, public_id:publicId, resource_type:"image", overwrite:false
    });
    assert.ok(!saved.existing && saved.public_id===publicId);
    await verify(name,publicId,saved.secure_url);
    assert.equal((await cloud.uploader.destroy(publicId)).result,"ok");
    await missing(publicId);
  }
  try {
    for (const name of names) {
      attempted.add(name);
      console.log("Checking teesta/"+name);
      if (name==="gallery" || name==="testimonials") {
        await lifecycle(name);
        console.log("  Upload, replacement, deletion, public listing and PostgreSQL verified.");
      } else {
        await probe(name);
        console.log("  Temporary image creation, read and deletion verified.");
      }
    }
  } finally {
    // Also find interrupted uploads that reached Cloudinary before the app could reply.
    let failed=false;
    for (const name of attempted) {
      try {
        const found=await cloud.api.resources({type:"upload",resource_type:"image",prefix:prefix(name)});
        for (const row of found.resources) track(name,row.public_id);
      } catch {failed=true;}
    }
    for (const id of [...owned]) {
      try {
        const result=await cloud.uploader.destroy(id,{resource_type:"image",invalidate:true});
        assert.ok(["ok","not found"].includes(result.result));
        await missing(id);
      } catch {failed=true;}
    }
    if (failed || owned.size) {
      console.error("Check for remaining test images with basename prefix verify_"+runId+"_");
      throw Error("Cleanup incomplete");
    }
    console.log("Checked temporary media cleanup.");
  }
}
