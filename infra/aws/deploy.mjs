import {STS} from "@aws-sdk/client-sts";
import {IAM} from "@aws-sdk/client-iam";
import {ECR} from "@aws-sdk/client-ecr";
import {CloudWatchLogs} from "@aws-sdk/client-cloudwatch-logs";
import {SecretsManager} from "@aws-sdk/client-secrets-manager";
import {Lambda,waitUntilFunctionActiveV2,waitUntilFunctionUpdatedV2,waitUntilPublishedVersionActive} from "@aws-sdk/client-lambda";
import {spawnSync} from "node:child_process";
import {mkdtempSync,writeFileSync,unlinkSync,rmdirSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {randomBytes} from "node:crypto";
import {actions,checkAccess,validateName,validateProbe,validateVersion,checkOrigin,guard,region,cutover,ReleaseError} from "./guards.mjs";
import {setTimeout as pause} from "node:timers/promises";

const [action="plan", approval, version] = process.argv.slice(2);
const alias="live", marker="teesta-lambda-release-v1";
const tags={Application:marker};
const statements=["PublicFunctionUrl","OnlyViaFunctionUrl"];

function docker(args) {
  const p=spawnSync("docker",args,{encoding:"utf8",windowsHide:true,timeout:900000});
  guard(p.status===0,"Local Docker operation failed. Check Desktop and ECR access.");
  return p.stdout.trim();
}

async function push(ecr,repo,account) {
  const image="teesta-lambda:local";
  guard(docker(["image","inspect","--format","{{.Os}}/{{.Architecture}}",image])==="linux/amd64","Test the linux/amd64 image first.");
  const registry=account+".dkr.ecr."+region+".amazonaws.com";
  guard(repo.repositoryUri===registry+"/"+repo.repositoryName,"Unexpected registry.");
  const {authorizationData:[auth]}=await ecr.getAuthorizationToken({});
  guard(auth.proxyEndpoint==="https://"+registry,"Unexpected ECR endpoint.");
  const imageTag="release-"+randomBytes(8).toString("hex");
  const target=repo.repositoryUri+":"+imageTag;
  docker(["tag",image,target]);
  // Scope the short-lived ECR authorization to this push. Never use the user's Docker credential store.
  const dir=mkdtempSync(join(tmpdir(),"teesta-ecr-"));
  const file=join(dir,"config.json");
  try {
    writeFileSync(file,JSON.stringify({auths:{[registry]:{auth:auth.authorizationToken}}}),{mode:0o600});
    docker(["--config",dir,"push",target]);
  } finally {
    unlinkSync(file);
    rmdirSync(dir);
  }
  const {imageDetails:[detail]}=await ecr.describeImages({repositoryName:repo.repositoryName,imageIds:[{imageTag}]});
  guard(["application/vnd.docker.distribution.manifest.v2+json","application/vnd.oci.image.manifest.v1+json"].includes(detail.imageManifestMediaType),"Expected single image manifest.");
  return repo.repositoryUri+"@"+detail.imageDigest;
}

async function main() {
  if(action==="plan") {
    console.log("Offline plan. Mumbai, dedicated ECR, IAM role, 14-day logs, one existing runtime secret, 1 GiB Lambda, 30s timeout, 10 reserved slots, versioned live alias and a streaming HTTPS URL. No DNS changes.");
    return;
  }
  guard(action==="check"||actions.includes(action),"Unknown command.");
  const resolver=new STS({region,ignoreConfiguredEndpointUrls:true});
  const credentials=await resolver.config.credentials();
  const config={region,credentials,ignoreConfiguredEndpointUrls:true};
  const {Arn,Account}=await new STS(config).getCallerIdentity({});
  checkAccess(Arn,Account,process.env,action,approval);
  if(action==="check") return console.log("Verified a non-root principal. No account details displayed.");
  const name=validateName(process.env.TEESTA_ID);
  const fn={FunctionName:name}, live={...fn,Qualifier:alias};
  const logGroupName="/aws/lambda/"+name;
  const iam=new IAM(config),logs=new CloudWatchLogs(config),lambda=new Lambda(config),ecr=new ECR(config);
  const roleName=name+"-runtime";
  const arn="arn:aws:lambda:"+region+":"+Account+":function:"+name;
  const sm=new SecretsManager(config);
  const secretInfo=async()=>{
    const s=await sm.describeSecret({SecretId:name+"/runtime"});
    const current=Object.entries(s.VersionIdsToStages||{}).find(([,labels])=>labels.includes("AWSCURRENT"));
    guard(current,"Set the production secret in Secrets Manager first.");
    return {TEESTA_SECRET_ARN:s.ARN,TEESTA_SECRET_VERSION:current[0]};
  };
  if(action==="init") {
    const secret=await secretInfo();
    // Create-only calls. Stop on a name collision, never adopt an existing resource.
    await ecr.createRepository({repositoryName:name,imageTagMutability:"IMMUTABLE",imageScanningConfiguration:{scanOnPush:true},
      tags:[{Key:"Application",Value:marker}]});
    await logs.createLogGroup({logGroupName,tags});
    await logs.putRetentionPolicy({logGroupName,retentionInDays:14});
    const RoleName=roleName;
    await iam.createRole({RoleName,Tags:[{Key:"Application",Value:marker}],AssumeRolePolicyDocument:JSON.stringify({
      Version:"2012-10-17",Statement:[{Effect:"Allow",Principal:{Service:"lambda.amazonaws.com"},Action:"sts:AssumeRole"}]
    })});
    await iam.putRolePolicy({RoleName,PolicyName:"RuntimeOnly",PolicyDocument:JSON.stringify({
      Version:"2012-10-17",Statement:[
        {Effect:"Allow",Action:["logs:CreateLogStream","logs:PutLogEvents"],Resource:"arn:aws:logs:"+region+":"+Account+":log-group:"+logGroupName+":*"},
        {Effect:"Allow",Action:"secretsmanager:GetSecretValue",Resource:secret.TEESTA_SECRET_ARN}
      ]
    })});
    return console.log("Dedicated release resources created. No function or public access yet.");
  }
  let existing;
  try {
    existing=await lambda.getFunction(fn);
    guard(existing.Configuration.FunctionArn===arn && existing.Tags?.Application===marker,"Resource ownership check failed.");
  } catch(e) {
    if(e.name!=="ResourceNotFoundException"||action!=="stage") throw e;
  }
  const url=async()=>{
    const u=await lambda.getFunctionUrlConfig(live);
    guard(u.FunctionArn===arn+":"+alias && u.InvokeMode==="RESPONSE_STREAM" && u.AuthType==="NONE","Unexpected URL configuration.");
    return checkOrigin(u.FunctionUrl);
  };
  const probe=async (v,origin)=>{
    const path="/api/health",host=new URL(origin).host;
    const event={version:"2.0",routeKey:"$default",rawPath:path,rawQueryString:"",headers:{host,"x-forwarded-proto":"https"},
      requestContext:{domainName:host,stage:"$default",requestId:"preflight",http:{method:"GET",path,sourceIp:"127.0.0.1",protocol:"HTTP/1.1",userAgent:"preflight"}},isBase64Encoded:false};
    const result=await lambda.invokeWithResponseStream({...fn,Qualifier:v,Payload:Buffer.from(JSON.stringify(event))});
    const chunks=[];
    for await(const part of result.EventStream) {
      guard(!part.InvokeComplete?.ErrorCode,"Lambda invocation failed.");
      if(part.PayloadChunk) chunks.push(part.PayloadChunk.Payload);
    }
    validateProbe(Buffer.concat(chunks));
  };
  const wait={client:lambda,maxWaitTime:300,minDelay:2,maxDelay:10};
  if(action==="stage") {
    const {repositories:[repo]}=await ecr.describeRepositories({repositoryNames:[name]});
    const {tags:owned}=await ecr.listTagsForResource({resourceArn:repo.repositoryArn});
    const {Role}=await iam.getRole({RoleName:roleName});
    guard([owned,Role.Tags].every(list=>list?.some(t=>t.Key==="Application"&&t.Value===marker)),"Unexpected release resources.");
    const vars=await secretInfo();
    const ImageUri=await push(ecr,repo,Account);
    if(!existing) {
      await lambda.createFunction({...fn,Role:Role.Arn,PackageType:"Image",Code:{ImageUri},Architectures:["x86_64"],
        MemorySize:1024,Timeout:30,Environment:{Variables:vars},Tags:tags});
      await waitUntilFunctionActiveV2(wait,fn);
      await lambda.putFunctionConcurrency({...fn,ReservedConcurrentExecutions:10});
      const initial=await lambda.publishVersion(fn);
      await waitUntilPublishedVersionActive(wait,{...fn,Qualifier:initial.Version});
      await lambda.createAlias({...fn,Name:alias,FunctionVersion:initial.Version});
      // The API does not grant public invocation. Both permissions are separately gated by open.
      await lambda.createFunctionUrlConfig({...live,AuthType:"NONE",InvokeMode:"RESPONSE_STREAM"});
    } else {
      await url();
      await lambda.updateFunctionCode({...fn,ImageUri,RevisionId:existing.Configuration.RevisionId});
      await waitUntilFunctionUpdatedV2(wait,fn);
    }
    const origin=await url();
    const config=await lambda.getFunctionConfiguration(fn);
    await lambda.updateFunctionConfiguration({...fn,RevisionId:config.RevisionId,Environment:{Variables:{...vars,SITE_URL:origin}}});
    await waitUntilFunctionUpdatedV2(wait,fn);
    const ready=await lambda.getFunction(fn);
    guard(ready.Code.ResolvedImageUri===ImageUri,"Image digest mismatch.");
    const candidate=await lambda.publishVersion({...fn,RevisionId:ready.Configuration.RevisionId,CodeSha256:ready.Configuration.CodeSha256});
    await waitUntilPublishedVersionActive(wait,{...fn,Qualifier:candidate.Version});
    console.log("Staged version",candidate.Version);
    await probe(candidate.Version,origin);
    return console.log("Private health passed. No traffic changed.");
  }
  async function close() {
    for(const StatementId of statements) {
      try { await lambda.removePermission({...live,StatementId}); }
      catch(e) { if(e.name!=="ResourceNotFoundException") throw e; }
    }
  }
  if(action==="close") {
    await close();
    return console.log("Removed both public access grants.");
  }
  const origin=await url(), candidate=validateVersion(version);
  const prev=await lambda.getAlias({...fn,Name:alias});
  const cfg=await lambda.getFunctionConfiguration({...fn,Qualifier:candidate});
  guard(cfg.Environment?.Variables?.SITE_URL===origin,"Wrong origin or bootstrap version.");
  let grants=[];
  try {grants=JSON.parse((await lambda.getPolicy(live)).Policy).Statement;}
  catch(e) {if(e.name!=="ResourceNotFoundException") throw e;}
  guard(action==="open" ? !grants.length : grants.length===2 && statements.every(s=>grants.some(g=>g.Sid===s)),"Unexpected public access state.");
  await probe(candidate,origin);
  const move=(FunctionVersion,RevisionId)=>lambda.updateAlias({...fn,Name:alias,FunctionVersion,RevisionId});
  console.log("Previous version",prev.FunctionVersion,"candidate",candidate);
  await cutover({
    previous:prev,candidate,move,revoke:close,
    grant:action!=="open" ? undefined : async()=>{
      await lambda.addPermission({...live,StatementId:statements[0],Action:"lambda:InvokeFunctionUrl",Principal:"*",FunctionUrlAuthType:"NONE"});
      await lambda.addPermission({...live,StatementId:statements[1],Action:"lambda:InvokeFunction",Principal:"*",InvokedViaFunctionUrl:true});
    },
    smoke:async()=>{
      for(const path of ["api/health","","admin/login","sitemap.xml"]) {
        const get=()=>fetch(origin+path,{redirect:"error",signal:AbortSignal.timeout(30000)});
        let r=await get();
        for(let retry=1;action==="open" && r.status===403 && retry<=4;retry++) {
          await r.body.cancel();
          await pause(retry*1000);
          r=await get();
        }
        guard(r.status===200,"Live smoke check failed.");
        if(path==="api/health") guard((await r.json()).status==="ok","Public health failed.");
        else await r.body.cancel();
      }
    }
  });
  console.log("Verified",origin);
}
main().catch(e=>{
  // Never serialize SDK responses, credentials, connection URLs, or application data.
  const code=String(e.name||"Error").replace(/[^a-zA-Z0-9_]/g,"");
  console.error("Release stopped.",code,e instanceof ReleaseError ? e.message : e.name==="InvalidClientTokenId"?"AWS rejected the configured session.":"Review the failed step and resource state before retrying.");
  process.exitCode=1;
});
