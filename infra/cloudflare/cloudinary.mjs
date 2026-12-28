// Cloudinary's Node upload client depends on streams unavailable in the Worker.
async function post(action,params,image) {
  const {CLOUDINARY_CLOUD_NAME:cloud,CLOUDINARY_API_KEY:key,CLOUDINARY_API_SECRET:secret}=process.env;
  if(!cloud||!key||!secret) throw {http_code:503};
  params.timestamp=Math.floor(Date.now()/1000).toString();
  const canonical=Object.keys(params).sort().map(k=>k+"="+params[k]).join("&");
  const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canonical+secret));
  const data=new FormData();
  for(const [k,v] of Object.entries(params))data.set(k,String(v));
  data.set("api_key",key);
  data.set("signature",Buffer.from(digest).toString("hex"));
  if(image) data.set("file",image);
  const result=await fetch("https://api.cloudinary.com/v1_1/"+encodeURIComponent(cloud)+"/image/"+action,
    {method:"POST",body:data,redirect:"manual"});
  if(!result.ok) throw {http_code:result.status};
  return result.json();
}
export const v2={config(){},uploader:{
  upload:(image,opts)=>post("upload",{
    public_id:opts.public_id,asset_folder:opts.asset_folder,overwrite:"false",
    allowed_formats:opts.allowed_formats.join(","),transformation:"c_limit,h_2400,w_2400"
  },image),
  destroy:public_id=>post("destroy",{public_id,invalidate:"true"})
}};
