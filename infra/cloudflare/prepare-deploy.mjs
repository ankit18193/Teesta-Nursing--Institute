import assert from "node:assert/strict";
import {readFileSync,writeFileSync,statSync} from "node:fs";

const config=JSON.parse(readFileSync("wrangler.jsonc","utf8"));
assert.equal(config.name,"teesta-institute-preview");
assert.equal(config.workers_dev,true);
assert.equal(config.assets.directory,".cloudflare/assets");
assert.ok(!config.routes&&!config.route&&!config.triggers);
delete config.build;
config.main=".cloudflare/bundle/worker.js";
for(const file of [config.main,".cloudflare/assets/index.html",".cloudflare/assets/_headers"]){
  assert.ok(statSync(file).size>0);
}
writeFileSync("wrangler.release.json",JSON.stringify(config,null,2));
