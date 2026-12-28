import {AsyncLocalStorage} from "node:async_hooks";
const scope=new AsyncLocalStorage();
export function withDatabase(env,ctx,work) {
  const endpoint=env.TEESTA_ENDPOINT;
  if(!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(endpoint) &&
     !(env.LOCAL_TEST==="1" && /^http:\/\/127\.0\.0\.1:\d+$/.test(endpoint))) throw Error("Invalid endpoint");
  return scope.run(async payload=>{
    const response=await fetch(endpoint+"/rest/v1/rpc/teesta_op",{
      method:"POST",redirect:"manual",signal:AbortSignal.timeout(15000),
      headers:{"content-type":"application/json",apikey:env.TEESTA_PUBLISHABLE,"x-teesta-auth":env.TEESTA_GATEWAY},
      body:JSON.stringify({payload})
    });
    if(!response.ok)throw Error("Database operation failed");
    return response.json();
  },work);
}
class Missing extends Error { code="P2025"; }
export const Prisma={PrismaClientKnownRequestError:Missing};
export const LeadStatus={NEW:"NEW",CONTACTED:"CONTACTED",CONVERTED:"CONVERTED"};
function required(row){if(!row)throw new Missing();return row;}
function select(row,fields) {
  if(!row||!fields)return row;
  return Object.fromEntries(Object.entries(row).filter(([k])=>fields[k]));
}
function adapter(model) {
  const call=(op,{where,data,take,skip,orderBy}={})=>scope.getStore()({
    model,op,where,data,take,skip,byDate:Array.isArray(orderBy)
  });
  const findMany=async(args={})=>(await call("list",args)).map(row=>select(row,args.select));
  const first=async args=>(await findMany({...args,take:1}))[0]??null;
  const change=async(op,args)=>select(required(await call(op,args)),args.select);
  return {
    findMany,findFirst:first,findUnique:first,findUniqueOrThrow:async args=>required(await first(args)),
    count:args=>call("count",args),
    create:args=>change("insert",args),
    update:args=>change("update",args),
    updateMany:async args=>({count:(await call("update",args))?1:0}),
    delete:args=>change("delete",args),
    upsert:args=>change("upsert",{data:args.create})
  };
}
const tables=["Admin","Application","Contact","Course","Download","Gallery","Inquiry","Lead","News","Notice","Testimonial"];
export const prisma=Object.fromEntries(tables.map(t=>[t[0].toLowerCase()+t.slice(1),adapter(t)]));
export async function convertInquiry(id) {
  return required(await scope.getStore()({op:"convert",where:{id}}));
}
const bcrypt={
  async compare(password,hash) {
    if(password.includes("\0")||Buffer.byteLength(password)>72)return false;
    return scope.getStore()({op:"compare",password,hash:hash.replace(/^\$2b\$/,"$2a$")});
  },
  async hash(password,rounds) {
    if(password.includes("\0")||Buffer.byteLength(password)>72||rounds!==12)throw Error("Invalid password");
    return scope.getStore()({op:"hash",password});
  }
};
export default bcrypt;
