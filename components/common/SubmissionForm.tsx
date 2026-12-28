"use client";

import { useState, type FormEvent } from "react";
import CourseOptions from "./CourseOptions";

export default function SubmissionForm({kind,course}:{kind:"contact"|"inquiry"|"application";course?:string}){
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const apply=kind==="application";
  const field="block mt-1 w-full rounded-lg border bg-white p-3 text-gray-800";
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    setBusy(true);
    setMessage("");
    try {
      const response=await fetch(apply?"/api/applications":"/api/inquiry",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      const result=await response.json();
      if(!response.ok) return setMessage(result.message || "Check your details and retry.");
      setMessage(apply?"Application received. Reference #"+result.data.id:"Thank you. Your enquiry was received.");
      form.reset();
    } catch { setMessage("Unable to confirm submission. Please check your connection."); }
    finally {setBusy(false);}
  }
  return <form method="post" onSubmit={submit} className="grid gap-3 text-sm">
    <label>Full name<input className={field} name="name" required maxLength={120} autoComplete="name"/></label>
    <label>Phone number<input className={field} type="tel" name="phone" required minLength={10} maxLength={32} autoComplete="tel"/></label>
    {kind!=="inquiry" && <label>Email address<input className={field} type="email" required name="email" autoComplete="email"/></label>}
    {kind!=="contact" && (course?<input type="hidden" name="course" value={course}/>:<label>Course<select className={field} name="course" required={apply}><option value="">Select course</option><CourseOptions/></select></label>)}
    <label>{apply?"Address":"Message"}<textarea rows={2} className={field} name={apply?"address":"message"} required={kind!=="inquiry"} maxLength={apply?1000:4000}/></label>
    <p>Teesta will use these details to respond to your {apply?"application":"enquiry"}.</p>
    <button disabled={busy} className="rounded-lg bg-primary text-white border py-3 font-semibold">{busy?"Sending…":apply?"Submit application":kind==="contact"?"Send message":"Submit enquiry"}</button>
    <p role="status">{message}</p>
  </form>
}
