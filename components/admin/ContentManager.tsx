"use client";

import { useState, useEffect, type FormEvent } from "react";
import api from "@/lib/api";
import { isAxiosError } from "axios";

type RecordItem = { id: number } & Record<string,string | number | null>;
type Props = { title: string; endpoint: string; fields: Record<string,string>; singleton?: boolean };

export default function ContentManager({title, endpoint, fields, singleton}: Props) {
  const [rows,setRows] = useState<RecordItem[]>([]);
  const [editing,setEditing] = useState<RecordItem | null>(null);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("Loading…");
  const [revision,refresh] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.get(endpoint,{signal: controller.signal}).then(({data})=>{
      setRows(data.data);
      if (singleton) setEditing(data.data[0] ?? null);
      setMessage(revision ? "Changes saved." : data.data.length ? "" : "No entries yet.");
    }).catch(()=>{ if (!controller.signal.aborted) setMessage("Unable to load records. Reload to retry."); });
    return () => controller.abort();
  },[endpoint,revision,singleton]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    setBusy(true);
    try {
      if (editing) await api.patch(endpoint+"/"+editing.id,values);
      else await api.post(endpoint,values);
      setEditing(null);
      form.reset();
      refresh(n=>n+1);
      setMessage("Changes saved.");
    } catch (error) {
      setMessage(isAxiosError(error) && error.response?.data.message || "Unable to save. Check the fields and retry.");
    } finally { setBusy(false); }
  }

  async function remove(id: number) {
    if (!confirm("Delete this entry?")) return;
    setBusy(true);
    try {
      await api.delete(endpoint+"/"+id);
      if (editing?.id===id) setEditing(null);
      refresh(n=>n+1);
    } catch { setMessage("Unable to delete. Please retry."); }
    finally { setBusy(false); }
  }

  return <section className="space-y-5">
    <h2 className="text-xl font-semibold">{title}</h2>
    <form key={editing?.id ?? "new"} onSubmit={save} className="bg-white rounded-xl p-5 grid gap-4 shadow-sm">
      {Object.entries(fields).map(([key,label])=>{
        const props = {name:key, defaultValue:editing?.[key] ?? "", required:!label.includes("optional"),
          className:"block w-full mt-1 rounded-lg border px-3 py-2 font-normal"};
        return <label key={key} className="text-sm font-medium">{label}
          {["description","content","address","eligibility"].includes(key) ?
            <textarea rows={4} {...props}/> :
            <input type={key==="email"?"email":["url","image","pdf"].includes(key)?"url":"text"} {...props}/>}
        </label>
      })}
      <div className="flex gap-4">
        <button disabled={busy} className="bg-primary rounded-lg text-white py-2 px-5">{busy?"Saving…":singleton||editing?"Save changes":"Publish"}</button>
        {editing && !singleton && <button type="button" onClick={()=>setEditing(null)}>Cancel edit</button>}
      </div>
    </form>
    <p role="status">{message}</p>
    {!singleton && rows.map(row=><article key={row.id} className="p-5 rounded-xl shadow-sm bg-white space-y-2 break-words">
      <h3 className="font-semibold">{row.title}</h3>
      {Object.keys(fields).filter(k=>k!=="title" && row[k]).map(k=><p key={k} className="whitespace-pre-wrap">{row[k]}</p>)}
      <button disabled={busy} className="text-blue-700 mr-6" onClick={()=>{setEditing(row);window.scrollTo(0,0)}}>Edit</button>
      <button disabled={busy} className="text-red-700" onClick={()=>remove(row.id)}>Delete</button>
    </article>)}
  </section>
}
