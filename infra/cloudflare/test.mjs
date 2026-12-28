import {spawnSync,spawn} from "node:child_process";
import {randomUUID} from "node:crypto";
import {once} from "node:events";
import {setTimeout as wait} from "node:timers/promises";
import assert from "node:assert/strict";

const name="teesta-cf-test-"+randomUUID();
const password=randomUUID();
function docker(...args) {
  const r=spawnSync("docker",args,{encoding:"utf8",env:{...process.env,POSTGRES_PASSWORD:password}});
  assert.equal(r.status,0,"Test PostgreSQL operation failed");
  return r.stdout.trim();
}
docker("run","--rm","--pull=never","--name",name,"--tmpfs","/var/lib/postgresql/data","-d",
  "-e","POSTGRES_PASSWORD","-p","127.0.0.1::5432","postgres:16-alpine");
try {
  const port=docker("port",name,"5432/tcp").split(":").at(-1);
  for(let i=0;i<40;i++) {
    if(!spawnSync("docker",["exec",name,"pg_isready","-h","127.0.0.1","-U","postgres"]).status)break;
    await wait(500);
  }
  docker("exec",name,"psql","-v","ON_ERROR_STOP=1","-U","postgres","-c",
    "CREATE SCHEMA extensions; CREATE EXTENSION pgcrypto WITH SCHEMA extensions;");
  const child=spawn(process.execPath,["tests/integration.mjs","--cf",...process.argv.slice(2)],{
    stdio:"inherit",env:{...process.env,WRANGLER_SEND_METRICS:"false",DATABASE_URL:"postgresql://postgres:"+password+"@127.0.0.1:"+port+"/postgres"}
  });
  process.exitCode=(await once(child,"exit"))[0]??1;
} finally {
  docker("stop","--timeout","2",name);
}
