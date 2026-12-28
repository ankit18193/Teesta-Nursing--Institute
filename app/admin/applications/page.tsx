"use client";

import api from "@/lib/api";
import { useRecords } from "@/lib/useRecords";
import { useState } from "react";

type Application = {id:number;name:string;phone:string;email:string;course:string;address:string;status:string;createdAt:string};
export default function Applications(){
  const [page,setPage] = useState(1);
  const [revision,refresh] = useState(0);
  const {rows,status} = useRecords<Application>("/applications?page="+page+"&revision="+revision);
  async function update(id:number,value?:string) {
    try {
      if (value) await api.patch("/applications/"+id,{status:value});
      else if (confirm("Permanently delete this application?")) await api.delete("/applications/"+id);
      refresh(n=>n+1);
    } catch { alert("Update failed. Please try again."); }
  }
  return <section className="grid gap-4">
    <h2 className="text-xl font-semibold">Applications</h2>
    <p role="status">{status}</p>
    {rows.map(row=><article key={row.id} className="bg-white p-5 rounded-lg grid gap-2 break-words">
      <h3 className="font-semibold">#{row.id} · {row.name} · {row.course}</h3>
      <p>{new Date(row.createdAt).toLocaleDateString()} · {row.phone} · {row.email}</p>
      <p>{row.address}</p>
      <div className="flex justify-between">
        <select aria-label="Application status" value={row.status} onChange={e=>update(row.id,e.target.value)}>
          {["Received","Reviewing","Accepted","Declined"].map(label=><option key={label}>{label}</option>)}
        </select>
        <button className="text-red-700" onClick={()=>update(row.id)}>Delete</button>
      </div>
    </article>)}
    <div className="flex justify-between"><button disabled={page===1} onClick={()=>setPage(page-1)}>Previous</button>Page {page}<button disabled={rows.length<20} onClick={()=>setPage(page+1)}>Next</button></div>
  </section>
}
