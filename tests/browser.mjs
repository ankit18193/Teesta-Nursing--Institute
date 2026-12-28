// Self-contained regression test. Launches a new headless Chrome with a throwaway
// profile and a private child-process pipe. Never attaches to an existing browser.
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import assert from "node:assert/strict";

export async function browserTests(base,login,db) {
  assert.equal(base,"http://127.0.0.1:39781");
  assert.equal(login.email,"new@example.invalid");
  const profile=mkdtempSync(join(tmpdir(),"teesta-chrome-"));
  const chrome=spawn(process.env.TEST_CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe",
    ["--headless=new","--disable-background-networking","--disable-sync","--no-first-run","--remote-debugging-pipe","--user-data-dir="+profile,"about:blank"],
    {stdio:["ignore","ignore","ignore","pipe","pipe"],windowsHide:true});
  let seq=0,buffer="",sessionId;
  const pending=new Map(),errors=[],broken=new Set();
  chrome.stdio[4].setEncoding("utf8");
  chrome.stdio[4].on("data",chunk=>{
    const parts=(buffer+chunk).split("\0");buffer=parts.pop();
    for(const part of parts){
      const m=JSON.parse(part);
      if(m.id) pending.get(m.id)?.(m);
      if(m.method==="Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.lineNumber);
      if(m.method==="Network.responseReceived"){
        const {url,status}=m.params.response;
        if(url.startsWith(base+"/")&&status>=400) broken.add(status+" "+new URL(url).pathname);
      }
      if(m.method==="Page.javascriptDialogOpening") send("Page.handleJavaScriptDialog",{accept:true});
    }
  });
  function send(method,params={}){
    return new Promise((ok,no)=>{
      const id=++seq;
      const timer=setTimeout(()=>no(Error("Timeout "+method)),15000);
      pending.set(id,m=>{clearTimeout(timer);pending.delete(id);if(m.error)no(Error(method));else ok(m.result)});
      chrome.stdio[3].write(JSON.stringify({id,sessionId,method,params})+"\0");
    });
  }
  async function evaluate(expression){
    const result=await send("Runtime.evaluate",{expression,returnByValue:true});
    if(result.exceptionDetails) throw Error("Browser assertion failed");
    return result.result.value;
  }
  async function wait(expression){
    for(let i=0;i<100;i++){
      try{if(await evaluate("Boolean("+expression+")"))return}catch{ /* page navigation */ }
      await pause(100);
    }
    throw Error("Page state timeout");
  }
  const text=t=>"document.body.innerText.includes("+JSON.stringify(t)+")";
  async function visit(path){
    assert.ok(path.startsWith("/")&&!path.startsWith("//"));
    await send("Page.navigate",{url:base+path});
    await wait("location.pathname==="+JSON.stringify(path)+" && document.readyState!=='loading' && document.body.innerText.length>10");
    await pause(300);
  }
  async function fill(values){
    await wait('document.readyState==="complete" && (location.pathname.startsWith("/admin") || performance.getEntriesByType("resource").some(r=>r.name.endsWith("/api/contact")))');
    for(const [name,value] of Object.entries(values)){
      const sel=JSON.stringify('[name="'+name+'"]');
      await evaluate('(()=>{const el=document.querySelector('+sel+'); Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),"value").set.call(el,'+JSON.stringify(value)+');el.dispatchEvent(new Event(el.tagName==="SELECT"?"change":"input",{bubbles:true}));})()');
    }
  }
  async function click(selector){await evaluate("document.querySelector("+JSON.stringify(selector)+").click()")}
  async function submit(){await evaluate("document.querySelector('form').requestSubmit()")}
  async function viewport(width){
    await send("Emulation.setDeviceMetricsOverride",{width,height:width===390?844:960,deviceScaleFactor:1,mobile:width<600});
  }
  async function checkDropdowns(){
    console.log("Browser: desktop dropdowns, keyboard and mobile selection");
    await viewport(1440);
    await visit("/contact");
    await wait('performance.getEntriesByType("resource").some(r=>r.name.endsWith("/api/contact"))');
    const mouse=(type,point)=>send("Input.dispatchMouseEvent",{type,...point,...(type==="mouseMoved"?{}:{button:"left",clickCount:1})});
    const center=selector=>evaluate('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()');
    for(const [name,path] of [["about","/about/vision"],["courses","/courses/dpharma"],["resources","/resources/prospectus"],["life","/life/placement"]]){
      const trigger='nav button[aria-controls="nav-'+name+'"]';
      const panel='#nav-'+name;
      const expanded='document.querySelector('+JSON.stringify(trigger)+').getAttribute("aria-expanded")==="true"';
      const visible='document.querySelector("'+panel+'").getClientRects().length>0';
      const at=await center(trigger);
      await mouse("mouseMoved",at);
      await wait(expanded+" && "+visible);
      const first=await center(panel+" a:first-child");
      await mouse("mouseMoved",{x:first.x,y:first.y-21});
      await wait(visible);
      const end=await center(panel+" a:last-child");
      await mouse("mouseMoved",end);
      await wait('document.querySelector("'+panel+' a:last-child:hover") && !document.querySelector("'+panel+' a:last-child").getAnimations().length');
      const edges=await evaluate(`(()=>{
        const link=document.querySelector("${panel} a:last-child"),box=link.parentElement;
        const r=box.getBoundingClientRect(),s=link.getBoundingClientRect(),b=getComputedStyle(box);
        return [s.bottom===r.bottom,s.left===r.left,s.right===r.right,b.overflow==="hidden",
          parseFloat(b.borderBottomLeftRadius)>0,getComputedStyle(link).backgroundColor!=="rgba(0, 0, 0, 0)",
          document.elementFromPoint(s.x+s.width/2,s.bottom-0.5)===link];
      })()`);
      if(!edges.every(Boolean))console.error(name,'menu edges',edges);
      assert.ok(edges.every(Boolean),name+" menu edges "+edges);
      await shot("dropdown-"+name);
      await mouse("mousePressed",end);
      await mouse("mouseReleased",end);
      await wait("location.pathname==="+JSON.stringify(path));
      await pause(250);
      assert.equal(await evaluate(visible+" || "+expanded),false,name+" remained open after selection");
    }
    await mouse("mouseMoved",{x:1,y:1});
    await click('nav button[aria-controls="nav-about"]');
    await wait('!document.querySelector("#nav-about").hidden');
    await evaluate('document.querySelector("#nav-about a").focus()');
    await send("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
    await send("Input.dispatchKeyEvent",{type:"keyUp",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});
    await wait('document.querySelector("#nav-about").hidden && document.activeElement.getAttribute("aria-controls")==="nav-about"');
    await viewport(390);
    await click('nav button[aria-label="Open menu"]');
    await wait('document.querySelector("nav button[aria-expanded]:not([aria-controls])")');
    await click('nav button[aria-expanded]:not([aria-controls])');
    await wait('document.querySelectorAll(\'nav a[href="/about/vision"]\').length===2');
    await evaluate('document.querySelectorAll(\'nav a[href="/about/vision"]\')[1].click()');
    await wait('location.pathname==="/about/vision" && document.querySelector(\'nav button[aria-label="Open menu"]\')');
  }
  async function shot(label){
    if(!process.env.TEST_BUILD_DIR) return;
    const {data}=await send("Page.captureScreenshot",{format:"jpeg",quality:70});
    writeFileSync(join(process.env.TEST_BUILD_DIR,label+".jpg"),Buffer.from(data,"base64"));
  }
  try{
    const {targetId}=await send("Target.createTarget",{url:"about:blank"});
    sessionId=(await send("Target.attachToTarget",{targetId,flatten:true})).sessionId;
    for(const name of ["Page","Network","Runtime"])await send(name+".enable");
    await viewport(390);
    console.log("Browser: mobile navigation, enquiry and application");
    await send("Page.addScriptToEvaluateOnNewDocument",{source:"window.testVitals={lcp:0,cls:0};new PerformanceObserver(list=>{for(const item of list.getEntries())window.testVitals.lcp=Math.round(item.startTime)}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(list=>{for(const item of list.getEntries())if(!item.hadRecentInput)window.testVitals.cls+=item.value}).observe({type:'layout-shift',buffered:true});"});
    await visit("/");
    await wait("document.querySelector('nav button[aria-label]')");
    await pause(800);
    await pause(800);
    console.log("Local initial mobile sample",await evaluate("({...window.testVitals,resourceKiB:Math.round(performance.getEntriesByType('resource').reduce((sum,r)=>sum+r.transferSize,0)/1024)})"));
    await click('button[aria-label="Open menu"]');
    await wait("document.querySelector('button[aria-label=\"Close menu\"]')");
    await click('button[aria-label="Close menu"]');
    await wait("document.querySelector('[role=dialog]')");
    await click('button[aria-label="Close enquiry"]');
    await shot("home-mobile");
    await fill({name:"Browser Applicant",phone:"0000000001",course:"GNM Nursing",message:"Test"});
    await submit();
    await wait(text("Inquiry submitted")+' || '+text("contact you soon"));
    await visit("/contact");
    await fill({name:"Contact Test",phone:"0000000002",email:"contact@example.invalid",message:"Test"});
    await submit();await wait(text("Your enquiry was received"));
    await visit("/resources/application");
    await fill({name:"Application Test",phone:"0000000003",email:"app@example.invalid",course:"GNM Nursing",address:"Test address"});
    await submit();await wait(text("Application received"));
    assert.equal(await db.application.count(),1);
    await checkDropdowns();
    console.log("Browser: admin sign in, publish, synchronize and sign out");
    await visit("/admin/login");
    await fill(login);await submit();
    await wait("location.pathname==='/admin' && "+text("Total Notices"));
    await shot("admin-mobile");
    await visit("/admin/inquiry");await wait(text("Browser Applicant"));
    await evaluate('[...document.querySelectorAll("tbody tr")].find(row=>row.innerText.includes("Browser Applicant")).querySelector("button:last-child").click()');
    await wait("!"+text("Browser Applicant"));
    await visit("/admin/leads");await wait(text("Browser Applicant"));
    await evaluate('const statusField=document.querySelector("tbody select");statusField.value="CONTACTED";statusField.dispatchEvent(new Event("change",{bubbles:true}))');
    await pause(600);
    const lead=await db.lead.findFirst({where:{name:"Browser Applicant"}});
    assert.equal(lead.status,"CONTACTED");
    assert.equal(lead.course,"GNM Nursing");
    await visit("/admin/applications");await wait(text("Application Test"));
    await visit("/admin/notices");await wait(text("No entries yet"));
    await fill({title:"Browser notice",content:"Fixture notice"});await submit();
    await wait(text("Browser notice"));
    await visit("/");await wait(text("Browser notice"));
    const urls=[...((await (await fetch(base+"/sitemap.xml")).text()).matchAll(/<loc>([^<]+)<\/loc>/g))].map(m=>new URL(m[1]).pathname);
    assert.ok(urls.length>=30);
    const admin=["","/account","/applications","/courses","/inquiry","/leads","/contact","/notices","/news","/downloads","/gallery","/testimonials"].map(s=>"/admin"+s);
    const overflows=[];
    for(const width of [390,768,1440]){
      await viewport(width);
      const paths=[...urls,...admin];
      for(const path of paths){
        await visit(path);
        if(await evaluate("document.documentElement.scrollWidth>innerWidth+1 || [...document.querySelectorAll('form, form input, form textarea,form select, h1')].some(el=>{const r=el.getBoundingClientRect();return r.width>0 && (r.left < -2 || r.right>innerWidth+2) && !el.closest('.swiper')})")) overflows.push([width,path]);
        if(path==="/admin"||path==="/resources/application"||path==="/"){
          if(path==="/") console.log("Home repeat view KiB",width,await evaluate("Math.round(performance.getEntriesByType('resource').reduce((total,e)=>total+e.transferSize,0)/1024)"));
          await pause(500);
          await shot((path==="/"?"home":path==="/admin"?"admin":"application")+"-"+width);
        }
      }
      console.log("Browser width",width,"routes",paths.length);
    }
    await evaluate('[...document.querySelectorAll("button")].find(b=>b.innerText.trim()==="Logout").click()');
    await wait("location.pathname==='/admin/login'");
    console.log("Overflow",overflows,"runtime exceptions",errors.length,"failed same-origin responses",[...broken]);
    assert.ok(!overflows.length&&!errors.length&&!broken.size);
  }catch(error){
    console.log("Browser form state",await evaluate('({query:!!location.search,status:document.querySelector("form [role=status]")?.textContent?.slice(0,65)})').catch(()=>null));
    console.log("Browser failure at",await evaluate("location.pathname").catch(()=>"unknown"),error.stack?.split("\n").filter(l=>l.includes("browser.mjs:")).slice(0,3),[...broken],errors.length);
    await shot("failed-browser").catch(()=>{});
    throw error;
  }finally{
    chrome.kill();
  }
}
