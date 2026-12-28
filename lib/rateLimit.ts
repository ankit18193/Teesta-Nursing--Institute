// Per-process backstop. Multi-instance deployments also need a shared request limit.
const buckets = new Map<string,{count:number;expires:number}>();

export function limited(key:string, max:number, duration=60000) {
  const now=Date.now();
  let bucket=buckets.get(key);
  if(!bucket || now>=bucket.expires) {
    if(buckets.size>=5000) {
      for(const [id,value] of buckets) if(value.expires<=now) buckets.delete(id);
      if(buckets.size>=5000) return true;
    }
    bucket={count:0,expires:now+duration};
    buckets.set(key,bucket);
  }
  return ++bucket.count>max;
}
