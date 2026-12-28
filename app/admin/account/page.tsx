"use client";

import { useState, type FormEvent } from "react";

export default function Account() {
  const [error,setError] = useState("");
  const [saving,setSaving] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    if (fields.password !== fields.confirm) return setError("Passwords do not match.");
    setSaving(true);
    try {
      const response = await fetch("/api/auth/account",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(fields)});
      if (response.ok) window.location.replace("/admin/login");
      else setError((await response.json()).message);
    } catch { setError("Connection failed. Please retry."); }
    finally { setSaving(false); }
  }
  return <form onSubmit={save} className="max-w-lg grid gap-5 p-6 bg-white rounded-xl shadow-sm">
    <h2 className="font-semibold text-xl">Change admin credentials</h2>
    <p>Enter the email and password to use the next time you sign in. Saving will sign you out.</p>
    {Object.entries({email:"Login email",current:"Current password",password:"New password (12 or more characters)",confirm:"Confirm new password"}).map(([key,label])=>
      <label key={key}>{label}<input className="block border w-full p-3 rounded-lg" required name={key} type={key==="email"?"email":"password"} autoComplete={key==="current"?"current-password":key==="email"?"username":"new-password"} minLength={key==="password"?12:undefined}/></label>)}
    {error && <p role="alert">{error}</p>}
    <button disabled={saving} className="rounded-lg p-3 text-white bg-primary">{saving?"Saving…":"Save and sign out"}</button>
  </form>
}
