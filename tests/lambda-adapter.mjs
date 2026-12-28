// Run inside the Lambda image, offline. Exercise the actual extension against a fake Runtime API.
import {createServer} from "node:http";
import {readFileSync} from "node:fs";
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";

const big = "/images/hospitals/facilities/af3.jpg";
const paths = ["/", "/admin", big];
let current, next = 0;
const children = [];
const secretVersion=randomUUID();
let loaded=false;
function finish(code) {
  for (const child of children) child.kill();
  process.exit(code);
}
setTimeout(()=>{console.error("Adapter timed out at request",next); finish(1)},30000);
const api = createServer(async (req,res)=>{
  if(req.headers["x-amz-target"]==="secretsmanager.GetSecretValue") {
    const chunks=[];
    for await (const chunk of req) chunks.push(chunk);
    assert.equal(JSON.parse(Buffer.concat(chunks)).VersionId,secretVersion);
    loaded=true;
    res.setHeader("Content-Type","application/x-amz-json-1.1");
    return res.end(JSON.stringify({SecretString:JSON.stringify({
      DATABASE_URL:"postgresql://app:"+randomUUID()+"@db.example.com/test?sslmode=require&sslaccept=strict&connection_limit=1",
      JWT_SECRET:randomUUID(),CLOUDINARY_CLOUD_NAME:randomUUID(),CLOUDINARY_API_KEY:randomUUID(),CLOUDINARY_API_SECRET:randomUUID()
    })}));
  }
  if(req.url.endsWith("/extension/register")) {
    res.setHeader("Lambda-Extension-Identifier",randomUUID());
    return res.end(JSON.stringify({functionName:"local",functionVersion:"1",handler:"unused"}));
  }
  if(req.url.endsWith("/extension/event/next")) return;
  if(req.url.endsWith("/runtime/invocation/next")) {
    if(next>=paths.length) return;
    const path=paths[next++];
    current=randomUUID();
    res.writeHead(200,{
      "Lambda-Runtime-Aws-Request-Id":current,
      "Lambda-Runtime-Deadline-Ms":String(Date.now()+25000),
      "Lambda-Runtime-Invoked-Function-Arn":"arn:aws:lambda:ap-south-1:000000000000:function:local",
      "Content-Type":"application/json"
    });
    return res.end(JSON.stringify({
      version:"2.0",routeKey:"$default",rawPath:path,rawQueryString:"",
      headers:{host:"local.example","x-forwarded-proto":"https"},isBase64Encoded:false,
      requestContext:{domainName:"local.example",requestId:current,stage:"$default",
        http:{method:"GET",path,sourceIp:"127.0.0.1",protocol:"HTTP/1.1",userAgent:"local"}}
    }));
  }
  if(req.url.endsWith("/"+current+"/response")) {
    assert.equal(req.headers["lambda-runtime-function-response-mode"],"streaming");
    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    const data=Buffer.concat(chunks), split=data.indexOf(Buffer.alloc(8));
    assert.ok(split>=0);
    const meta=JSON.parse(data.subarray(0,split)),body=data.subarray(split+8);
    assert.equal(meta.statusCode,next===2?307:200);
    if(next===1) assert.match(body.toString(),/Teesta/);
    if(next===2) assert.equal(new URL(meta.headers.location,"https://local.example").pathname,"/admin/login");
    if(next===3) assert.ok(body.equals(readFileSync("/app/public"+big)));
    console.log(paths[next-1],meta.statusCode,body.length,"bytes streamed");
    res.writeHead(202); res.end();
    if(next===paths.length) {
      assert.ok(loaded);
      console.log("Simulated Secrets Manager cold start passed");
      finish(0);
    }
    return;
  }
  console.error("Unexpected Runtime API call",req.url);finish(1);
});
api.listen(9001,"127.0.0.1",()=>{
  children.push(spawn("node",["--import","./lambda/bootstrap.mjs","server.js"],{stdio:"inherit",env:{
    ...process.env,AWS_LAMBDA_FUNCTION_NAME:"local",AWS_REGION:"ap-south-1",
    AWS_ACCESS_KEY_ID:randomUUID(),AWS_SECRET_ACCESS_KEY:randomUUID(),
    AWS_ENDPOINT_URL_SECRETS_MANAGER:"http://127.0.0.1:9001",
    TEESTA_SECRET_ARN:"fixture",TEESTA_SECRET_VERSION:secretVersion
  }}));
  children.push(spawn("/opt/extensions/lambda-adapter",[],{stdio:"inherit",env:{
    ...process.env,AWS_LAMBDA_RUNTIME_API:"127.0.0.1:9001",AWS_LAMBDA_FUNCTION_NAME:"local",
    AWS_LAMBDA_FUNCTION_MEMORY_SIZE:"1024",AWS_LAMBDA_FUNCTION_VERSION:"1",AWS_REGION:"ap-south-1"
  }}));
});
