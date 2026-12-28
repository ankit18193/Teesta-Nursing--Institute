// Count streamed bytes as well as declared length. Never buffer unbounded JSON.
export async function readJson(req:Request, limit=65536) {
  if (!req.body || Number(req.headers.get("content-length"))>limit) return null;
  const stream=req.body.getReader();
  const decoder=new TextDecoder("utf-8",{fatal:true});
  let bytes=0;
  let text="";
  try {
    for (;;) {
      const {done,value}=await stream.read();
      if (done) break;
      bytes+=value.length;
      if (bytes>limit) {
        await stream.cancel();
        return null;
      }
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } catch {return null;}
  finally {stream.releaseLock();}
}
