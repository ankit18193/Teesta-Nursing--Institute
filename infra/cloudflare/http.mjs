import {parse,serialize} from "cookie";
export class NextRequest {
  constructor(url,init) {
    const cookies=parse(init.headers.get("cookie") || "");
    this.cookies={get:name=>cookies[name]?{value:cookies[name]}:undefined};
  }
}
export const NextResponse={
  json(body,options) {
    const response=Response.json(body,options);
    response.cookies={set:(key,value,opts)=>response.headers.append("Set-Cookie",serialize(key,value,opts))};
    return response;
  }
};
