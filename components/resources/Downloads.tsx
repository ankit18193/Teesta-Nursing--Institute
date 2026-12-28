"use client";

import { useRecords } from "@/lib/useRecords";

export default function Downloads() {
  const { rows, status } = useRecords<{id:number; title:string; url:string}>("/downloads");
  return <div className="grid gap-3" role="status">{status}
    {rows.map(row=><a className="bg-white text-primary font-medium rounded-lg p-4 hover:underline border" key={row.id} href={row.url} target="_blank" rel="noopener noreferrer">{row.title} ↗</a>)}
  </div>
}
