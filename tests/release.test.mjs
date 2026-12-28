import test from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {checkAccess, checkOrigin,validateName,validateProbe,validateVersion,cutover} from "../infra/aws/guards.mjs";
import {configure} from "../docker/lambda/runtime.mjs";

const account="000000000000", env={TEESTA_AWS_ACCOUNT:account};
const role="arn:aws:sts::"+account+":assumed-role/release/session";
test("failed public health check restores the previous revision without removing existing grants", async()=>{
  const calls=[];
  await assert.rejects(cutover({
    previous:{FunctionVersion:"2",RevisionId:"before"},candidate:"3",
    move:async(v,revision)=>{calls.push([v,revision]);return {RevisionId:"after"};},
    smoke:async()=>{throw Error();},revoke:async()=>calls.push("closed")
  }),/Previous alias restored/);
  assert.deepEqual(calls,[["3","before"],["2","after"]]);
});
test("first-open failure attempts both recovery operations even if one fails", async()=>{
  const calls=[];
  await assert.rejects(cutover({
    previous:{FunctionVersion:"1",RevisionId:"before"},candidate:"2",
    move:async v=>{calls.push(v);return {RevisionId:"after"};},
    grant:async()=>{throw Error();},
    revoke:async()=>{calls.push("revoke");throw Error();}
  }),/recovery incomplete/);
  assert.deepEqual(calls,["2","1","revoke"]);
});
test("reject root, missing approval, wrong account or action",()=>{
  assert.throws(()=>checkAccess("arn:aws:iam::"+account+":root",account,env,"check"));
  assert.throws(()=>checkAccess(role,account,{},"stage","--approved-stage"));
  assert.throws(()=>checkAccess(role,account,env,"stage"));
  assert.throws(()=>checkAccess(role,account,env,"open","--approved-stage"));
  assert.throws(()=>checkAccess(role,account,env,"delete","--approved-delete"));
  checkAccess(role,account,env,"stage","--approved-stage");
});
test("release target is isolated from client domains and mutable versions",()=>{
  assert.throws(()=>validateName("client"));
  assert.throws(()=>validateVersion("$LATEST"));
  assert.throws(()=>validateVersion("0"));
  assert.throws(()=>checkOrigin("https://example.org/"));
  assert.throws(()=>checkOrigin("https://abc.lambda-url.ap-south-1.on.aws.other/"));
  checkOrigin("https://abc.lambda-url.ap-south-1.on.aws/");
});
test("private probe verifies HTTP and database status",()=>{
  const response=(statusCode,status)=>Buffer.concat([Buffer.from(JSON.stringify({statusCode})),Buffer.alloc(8),Buffer.from(JSON.stringify({status}))]);
  validateProbe(response(200,"ok"));
  assert.throws(()=>validateProbe(response(503,"unavailable")));
  assert.throws(()=>validateProbe(response(200,"unavailable")));
  assert.throws(()=>validateProbe(Buffer.alloc(0)));
});
test("runtime accepts only narrowly scoped settings and strict pooled TLS",()=>{
  const data={DATABASE_URL:"postgresql://fixture:"+randomUUID()+"@db.example.com/test?sslmode=require&sslaccept=strict&connection_limit=1",
    JWT_SECRET:randomUUID(),CLOUDINARY_CLOUD_NAME:randomUUID(),CLOUDINARY_API_KEY:randomUUID(),CLOUDINARY_API_SECRET:randomUUID(),AWS_PROFILE:"other"};
  assert.equal(configure(data).AWS_PROFILE,undefined);
  for(const invalid of ["localhost","127.0.0.1","host.docker.internal"]) {
    assert.throws(()=>configure({...data,DATABASE_URL:data.DATABASE_URL.replace("db.example.com",invalid)}));
  }
  for(const extra of ["&sslaccept=accept_invalid_certs","&host=localhost","&connection_limit=20","&sslmode=disable"]) {
    assert.throws(()=>configure({...data,DATABASE_URL:data.DATABASE_URL+extra}));
  }
  assert.throws(()=>configure({...data,JWT_SECRET:""}));
});
