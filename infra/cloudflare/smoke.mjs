import assert from "node:assert/strict";
import {setTimeout as wait} from "node:timers/promises";

const site="https://teesta-institute-preview.ankityadav18193.workers.dev";
const paths={"/":200,"/about/vision":200,"/courses/dpharma":200,"/resources/prospectus":200,
  "/life/placement":200,"/api/health":200,"/api/dashboard/stats":401,"/admin":307};
async function check(){
  for(const [path,expected] of Object.entries(paths)){
    const response=await fetch(site+path,{redirect:"manual",signal:AbortSignal.timeout(15000)});
    assert.equal(response.status,expected,path);
    if(path==="/api/health")assert.equal((await response.json()).status,"ok");
    else if(path==="/admin")assert.equal(new URL(response.headers.get("location"),site).pathname,"/admin/login");
    else if(expected===200)assert.match(await response.text(),/aria-controls="nav-about"/);
    else await response.body?.cancel();
  }
}
for(let attempt=1;attempt<=5;attempt++){
  try{await check();console.log("Teesta preview checks passed");break;}
  catch(error){
    console.warn("Preview check failed",attempt,error.name);
    if(attempt===5)throw Error("Check the preview deployment and roll back if necessary.");
    await wait(8000);
  }
}
